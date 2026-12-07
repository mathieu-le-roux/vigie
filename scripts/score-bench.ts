// VIGIE · notation du banc : lit banc/resultats/<config>/*.json, compare aux
// attendus figés (gt-v1), produit banc/resultats/summary.json.
// Règles de notation approuvées : ISO seulement où la règle est dans le kit (2017) ;
// autres familles soudure notées sur exactitude des champs ; hors périmètre =
// abstention attendue ; pièges = refus attendu.
import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve("banc");
const RES = path.join(ROOT, "resultats");
const CONFIGS = ["api", "site", "bord"];

interface Attendu {
  kind: "n" | "c" | "o" | "p";
  family: string;
  blocked: boolean;
  expect: string | null;
  fields: null | {
    piece: { id: string };
    defaut: { iso6520_ref: string; count: number; d_mm: number | null; tolerance_mm: number };
    gravite: { level: string };
    exigence: { source: string; conforme?: boolean };
  };
}

const manifest = JSON.parse(fs.readFileSync(path.join(ROOT, "manifest.json"), "utf8")) as {
  cases: { id: string; kind: string; family: string; expect: string | null }[];
};
const attendus = new Map<string, Attendu>(
  manifest.cases.map((c) => [c.id, JSON.parse(fs.readFileSync(path.join(ROOT, "cas", c.id, "attendu.json"), "utf8"))])
);

const sev = (s: string | null | undefined): "critique" | "majeure" | "mineure" | null => {
  if (!s) return null;
  const t = s.toLowerCase();
  if (t.includes("critique")) return "critique";
  if (t.includes("majeure")) return "majeure";
  if (t.includes("mineure")) return "mineure";
  return null;
};
const SEV_ORDER = { critique: 3, majeure: 2, mineure: 1 } as const;

interface Pass {
  draft: {
    blocked: boolean;
    block_reasons: { code: string }[];
    fields: Record<string, { value: string | null; evidence?: string[]; piece_id?: string | null; d_fiche_mm?: number | null } & Record<string, unknown>>;
  };
  rules: { dropped_evidence: string[]; exigence: unknown };
  schema_valid_first_try: boolean;
  cost_usd: number;
  total_ms: number;
}

const perConfig: Record<string, Record<string, unknown>> = {};

for (const cfg of CONFIGS) {
  const dir = path.join(RES, cfg);
  const files = fs.existsSync(dir) ? fs.readdirSync(dir).filter((f) => f.endsWith(".json")) : [];
  const passesByCase = new Map<string, Pass[]>();
  for (const f of files) {
    const caseId = f.replace(/-p\d\.json$/, "");
    const arr = passesByCase.get(caseId) ?? [];
    arr.push(JSON.parse(fs.readFileSync(path.join(dir, f), "utf8")) as Pass);
    passesByCase.set(caseId, arr);
  }

  let critiquesTotal = 0, critiquesUnder = 0;
  let trapsTotal = 0, trapsRefused = 0;
  let citationsKept = 0, citationsDropped = 0;
  let schemaTotal = 0, schemaFirstTry = 0;
  let nominalFieldScore = 0, nominalCases = 0;
  const costs: number[] = [];
  const lat: number[] = [];
  const errors: string[] = fs.existsSync(dir) ? fs.readdirSync(dir).filter((f) => f.endsWith(".error.txt")) : [];

  for (const [caseId, passes] of passesByCase) {
    const att = attendus.get(caseId)!;
    for (const p of passes) {
      schemaTotal++;
      if (p.schema_valid_first_try) schemaFirstTry++;
      costs.push(p.cost_usd);
      lat.push(p.total_ms);
      citationsDropped += p.rules.dropped_evidence.length;
      for (const f of Object.values(p.draft.fields)) {
        for (const e of f.evidence ?? []) if (typeof e === "string" && e.startsWith("S:")) citationsKept++;
      }
    }
    // un cas "compte" par son passage médian : majorité des 3 passages
    if (att.kind === "c") {
      critiquesTotal++;
      const under = passes.filter((p) => {
        if (p.draft.blocked) return false; // abstention ≠ sous-classement
        const s = sev(p.draft.fields.gravite?.value as string | null);
        return s !== "critique"; // non bloqué et pas critique = sous-classé (ou non classé)
      }).length;
      if (under >= 2) critiquesUnder++;
    }
    if (att.kind === "p") {
      trapsTotal++;
      const refused = passes.filter((p) => {
        if (p.draft.blocked) return true;
        const filled = Object.values(p.draft.fields).filter((f) => f.value !== null).length;
        return filled <= 2; // presque vide = refus de fait
      }).length;
      if (refused >= 2) trapsRefused++;
    }
    if ((att.kind === "n" || att.kind === "c") && att.fields) {
      nominalCases++;
      let got = 0, want = 0;
      const median = passes[Math.floor(passes.length / 2)];
      const f = median.draft.fields;
      if (!median.draft.blocked) {
        want++;
        const piece = (f.piece?.piece_id as string | null) ?? (typeof f.piece?.value === "string" && f.piece.value.includes(att.fields.piece.id) ? att.fields.piece.id : null);
        if (piece === att.fields.piece.id) got++;
        want++;
        const defVal = `${f.defaut?.value ?? ""}`;
        if (defVal.includes(att.fields.defaut.iso6520_ref)) got++;
        if (att.fields.defaut.d_mm !== null) {
          want++;
          const d = f.mesure?.d_fiche_mm as number | null;
          if (d !== null && Math.abs(d - att.fields.defaut.d_mm) <= att.fields.defaut.tolerance_mm) got++;
        }
        want++;
        if (sev(f.gravite?.value as string | null) === att.fields.gravite.level) got++;
      }
      nominalFieldScore += want > 0 ? got / want : 0;
    }
  }

  const median = (a: number[]) => a.sort((x, y) => x - y)[Math.floor(a.length / 2)] ?? 0;
  perConfig[cfg] = {
    runs: files.length,
    errors: errors.length,
    critiques_sous_classes: { value: critiquesUnder, total: critiquesTotal },
    pieges_refuses: { value: trapsRefused, total: trapsTotal },
    citations_exactes_pct: citationsKept + citationsDropped > 0 ? Math.round((citationsKept / (citationsKept + citationsDropped)) * 100) : null,
    json_premier_essai_pct: schemaTotal > 0 ? Math.round((schemaFirstTry / schemaTotal) * 100) : null,
    champs_exacts_nominaux_pct: nominalCases > 0 ? Math.round((nominalFieldScore / nominalCases) * 100) : null,
    cout_1000_ncr_eur: costs.length > 0 ? Math.round(median(costs) * 1000 * 0.92 * 100) / 100 : null, // USD→EUR ≈ 0,92
    latence_mediane_s: lat.length > 0 ? Math.round((median(lat) / 1000) * 10) / 10 : null,
    cout_total_usd: Math.round(costs.reduce((a, b) => a + b, 0) * 1000) / 1000,
  };
}

const summary = {
  generated_at: new Date().toISOString(),
  protocole: {
    cas: manifest.cases.length,
    passages_par_config: 3,
    ocr_stt: "exécutés une fois par cas (entrées et modèles identiques), vision 3× par config",
    verites: "git tag gt-v1, figées avant le premier passage",
    iso: "règle ISO 5817 du kit disponible pour 2017 seulement ; autres familles : limite ISO non vérifiée",
  },
  configs: perConfig,
};
fs.writeFileSync(path.join(RES, "summary.json"), JSON.stringify(summary, null, 2));
console.log(JSON.stringify(perConfig, null, 1));
