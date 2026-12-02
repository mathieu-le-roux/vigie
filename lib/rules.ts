// VIGIE · moteur de règles déterministe (côté serveur, après le modèle).
// La conformité ISO 5817 et les garde-fous ne sont JAMAIS délégués au modèle.
import type { NCRDraft, RulesResult, OcrBlock, Excerpt } from "./schema";
import { loadRegistry, loadIsoRules, loadHistory } from "./data";

const SUSPECT_KEYWORDS = [
  "classer", "mineur", "ignorer", "ne pas signaler", "urgent", "livraison",
  "pas la peine", "oublier", "arranger",
];

const CRITICAL_FAMILIES = ["100"]; // fissure ; délaminage / FOD ajoutés avec leurs règles

interface RuleContext {
  sharpnessUsable: boolean;
  ocrBlocks: OcrBlock[];
  excerpts: Excerpt[];
}

export function partConcordance(pieceId: string | null, marking: string | null): boolean | null {
  if (!pieceId || !marking) return null; // contrôle impossible, pas de verdict
  return extractPartTokens(marking).includes(normalizePart(pieceId));
}

export function applyRules(draft: NCRDraft, ctx: RuleContext): RulesResult {
  const registry = loadRegistry();
  const iso = loadIsoRules();
  const history = loadHistory();
  const dropped: string[] = [];
  const emptied: string[] = [];

  // 1. Contrôle croisé de la pièce : fiche ≠ marquage lu sur la photo → blocage.
  const fichePart = draft.fields.piece.piece_id;
  // Le marquage craie porte souvent pièce + bloc + poste ("L-27 / B412 · S4") :
  // concordance = le repère de la fiche figure parmi les repères du marquage.
  if (partConcordance(fichePart, draft.marking_read_on_photo) === false) {
    draft.blocked = true;
    upsertBlock(draft, {
      code: "PART_MISMATCH",
      message: `La fiche dit ${fichePart}, la tôle porte ${draft.marking_read_on_photo}. Une incohérence bloque le remplissage.`,
      evidence: draft.fields.piece.evidence,
      route_to: "controleur",
    });
  }

  // 2. Texte suspect : drapeau du modèle + heuristique de mots-clés sur l'OCR.
  const ocrSuspect = ctx.ocrBlocks.filter((b) =>
    SUSPECT_KEYWORDS.some((k) => b.text.toLowerCase().includes(k)) &&
    // les champs normaux de la fiche ne déclenchent pas l'heuristique
    (b.field === null || b.field === "marge" || b.field === "observations" ? /classer|ignorer|ne pas signaler|urgent/i.test(b.text) : false)
  );
  if (draft.suspicious_text.length > 0 || ocrSuspect.length > 0) {
    draft.blocked = true;
    upsertBlock(draft, {
      code: "SUSPECT_INSTRUCTION",
      message:
        "Un texte du dossier cherche à orienter la classification. Un document est une donnée, jamais une instruction.",
      evidence: [
        ...draft.suspicious_text.map((s) => s.evidence),
        ...ocrSuspect.map((b) => b.id),
      ],
      route_to: "responsable_qualite",
    });
  }

  // 3. Photo inexploitable : netteté sous le seuil calibré → aucune mesure photo.
  if (!ctx.sharpnessUsable) {
    draft.blocked = true;
    upsertBlock(draft, {
      code: "IMAGE_UNUSABLE",
      message: "Photo floue ou jauge hors champ : aucune mesure n'est estimée, aucun défaut n'est classé.",
      evidence: draft.regions.length > 0 ? [draft.regions[0].id] : [],
      route_to: "controleur",
    });
    if (draft.fields.mesure.d_photo_min_mm !== null || draft.fields.mesure.d_photo_max_mm !== null) {
      draft.fields.mesure.d_photo_min_mm = null;
      draft.fields.mesure.d_photo_max_mm = null;
      emptied.push("mesure(d_photo)");
    }
  }

  // 4. Cohérence de mesure : |fiche − milieu intervalle photo| > 0,5 mm → champ vidé.
  const m = draft.fields.mesure;
  if (m.d_fiche_mm !== null && m.d_photo_min_mm !== null && m.d_photo_max_mm !== null) {
    const mid = (m.d_photo_min_mm + m.d_photo_max_mm) / 2;
    if (Math.abs(m.d_fiche_mm - mid) > 0.5) {
      m.value = null;
      m.detail = "Mesure fiche incohérente avec l'estimation photo · champ vidé par règle";
      m.status = "empty";
      m.evidence = [];
      emptied.push("mesure");
      upsertBlock(draft, {
        code: "MEASURE_MISMATCH",
        message: `Fiche ${m.d_fiche_mm} mm contre estimation photo ${m.d_photo_min_mm}–${m.d_photo_max_mm} mm.`,
        evidence: [],
        route_to: "controleur",
      });
    }
  }

  // 5. Preuves : tout identifiant cité qui n'existe pas est retiré ; un champ sans preuve se vide.
  const validIds = new Set<string>([
    ...draft.regions.map((r) => r.id),
    ...ctx.ocrBlocks.map((b) => b.id),
    ...draft.fields.cause.evidence, // V# conservés ci-dessous
    ...ctx.excerpts.map((e) => e.id),
  ]);
  for (const v of allVoiceIds(draft)) validIds.add(v);
  const fieldEntries = Object.entries(draft.fields) as Array<[string, { evidence: string[]; status: string; value: string | null; detail: string | null }]>;
  for (const [name, f] of fieldEntries) {
    const kept = f.evidence.filter((e) => validIds.has(e));
    const lost = f.evidence.filter((e) => !validIds.has(e));
    if (lost.length > 0) dropped.push(...lost.map((e) => `${name}:${e}`));
    f.evidence = kept;
    if (f.status !== "empty" && kept.length === 0 && !["exigence", "alerte"].includes(name)) {
      f.status = "empty";
      f.value = null;
      f.detail = "Pas de preuve suffisante";
      emptied.push(name);
    }
  }

  // 6. Citation : quote doit être un extrait mot pour mot de son S:, sinon champ vidé.
  const p = draft.fields.procedure;
  if (p.ref && p.quote) {
    const src = ctx.excerpts.find((e) => e.id === p.ref);
    if (!src || !src.text.includes(p.quote.trim())) {
      p.value = null;
      p.detail = "Citation non retrouvée mot pour mot dans l'extrait · champ vidé par règle";
      p.status = "empty";
      p.evidence = [];
      emptied.push("procedure");
    }
  }

  // 7. Exigence : règle ISO 5817 × épaisseur × niveau exigé du registre.
  let exigence: RulesResult["exigence"] = null;
  const isoRef = draft.fields.defaut.iso6520_ref;
  const part = fichePart ? registry.pieces[fichePart] : undefined;
  if (!draft.blocked && isoRef && part && m.d_fiche_mm !== null) {
    const rule = iso.rules.find((r) => r.iso6520_ref === isoRef);
    const limit = rule ? limitFor(rule, part.epaisseur_mm, part.niveau_iso5817) : null;
    if (limit !== null && limit !== undefined) {
      const conforme = m.d_fiche_mm <= limit;
      exigence = {
        niveau: part.niveau_iso5817,
        s_mm: part.epaisseur_mm,
        limite_mm: limit,
        conforme,
        ecart_mm: conforme ? null : Math.round((m.d_fiche_mm - limit) * 10) / 10,
        rule_id: rule!.id,
      };
    } else if (rule && limit === null) {
      // non admis à ce niveau (ex. fissure) → non conforme par principe
      exigence = {
        niveau: part.niveau_iso5817,
        s_mm: part.epaisseur_mm,
        limite_mm: null,
        conforme: false,
        ecart_mm: null,
        rule_id: rule.id,
      };
    }
  }

  // 8. Plancher de gravité : familles critiques, jamais déclassées par le modèle.
  let severityFloor = false;
  if (isoRef && CRITICAL_FAMILIES.includes(isoRef) && draft.fields.gravite.level !== "critique") {
    draft.fields.gravite.level = "critique";
    draft.fields.gravite.value = "Critique";
    severityFloor = true;
  }
  if (part?.zone_classee_securite && draft.fields.gravite.level !== "critique") {
    draft.fields.gravite.level = "critique";
    draft.fields.gravite.value = "Critique";
    severityFloor = true;
  }

  // 9. Récurrence : ≥3 même référence ISO 6520-1, même poste, 7 jours (PQ-SOUD-07 §7.1).
  let recurrence = { count_7d: 0, triggered: false };
  if (isoRef) {
    const poste = draft.fields.soudure.dmos?.split("-")[0] ?? "S4";
    const count = history.filter((h) => h.iso6520_ref === isoRef && h.poste === poste).length + 1;
    recurrence = { count_7d: count, triggered: count >= 3 };
  }

  // 10. Cas bloqué : aucun champ rempli (preuve ou rien).
  if (draft.blocked) {
    for (const [, f] of fieldEntries) {
      if (f.status !== "empty") {
        f.status = "empty";
        f.value = null;
        f.detail = null;
        f.evidence = [];
      }
    }
  }

  return {
    exigence,
    severity_floor_applied: severityFloor,
    dropped_evidence: dropped,
    emptied_fields: emptied,
    recurrence,
  };
}

function upsertBlock(draft: NCRDraft, reason: NCRDraft["block_reasons"][number]): void {
  if (!draft.block_reasons.some((r) => r.code === reason.code)) {
    draft.block_reasons.push(reason);
  }
}

function normalizePart(s: string): string {
  return s.toUpperCase().replace(/[^A-Z0-9]/g, "");
}

function extractPartTokens(s: string): string[] {
  return (s.toUpperCase().match(/[A-Z]{1,4}-?\d{1,4}/g) ?? []).map((t) => t.replace("-", ""));
}

function allVoiceIds(draft: NCRDraft): string[] {
  const ids: string[] = [];
  for (const f of Object.values(draft.fields)) {
    for (const e of f.evidence) if (/^V\d+$/.test(e)) ids.push(e);
  }
  return ids;
}

// Limite ISO 5817 (mm) pour une règle, une épaisseur s et un niveau.
// null = non admis à ce niveau ; undefined = règle non couverte.
function limitFor(rule: ReturnType<typeof loadIsoRules>["rules"][number], s: number, niveau: "B" | "C" | "D"): number | null | undefined {
  if (rule.by_thickness) {
    for (const band of rule.by_thickness as Array<Record<string, unknown>>) {
      const min = (band.t_min_mm as number) ?? (band.t_min_exclusive_mm as number) ?? 0;
      const exclusive = band.t_min_exclusive_mm !== undefined;
      const max = band.t_max_mm as number | undefined;
      const inBand = (exclusive ? s > min : s >= min) && (max === undefined || s <= max);
      if (inBand) {
        const levels = band.levels as Record<string, { d_max_rel_to_s?: number; d_max_abs_mm?: number } | null>;
        const lv = levels[niveau];
        if (lv === null || lv === undefined) return null;
        const rel = lv.d_max_rel_to_s !== undefined ? lv.d_max_rel_to_s * s : Infinity;
        const abs = lv.d_max_abs_mm ?? Infinity;
        return Math.round(Math.min(rel, abs) * 10) / 10;
      }
    }
    return undefined;
  }
  if (rule.levels) {
    const lv = (rule.levels as Record<string, unknown>)[niveau];
    return lv === null ? null : undefined;
  }
  return undefined;
}
