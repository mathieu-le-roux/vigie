// VIGIE · runner du banc d'essai (30 cas × 3 configs × 3 passages vision).
// OCR 4.1 et Voxtral Transcribe sont exécutés UNE fois par cas (entrées et modèles
// identiques d'un passage à l'autre) et mis en cache ; la vision tourne 3 fois par
// configuration. Mêmes prompt système, schéma, règles et politique de retente que
// le pipeline de l'app. Garde-fou coût : arrêt net si le coût cumulé dépasse CAP_USD.
import fs from "node:fs";
import path from "node:path";
import { z } from "zod";
import { NCRDraft, type OcrBlock, type VoiceSegment } from "../lib/schema";
import { TIERS, type TierId, OCR_PRICE_PER_PAGE_USD, STT_PRICE_PER_MIN_USD } from "../lib/tiers";
import { mistralClient, runOcr, runTranscription } from "../lib/mistral";
import { applyRules, partConcordance } from "../lib/rules";
import { loadAllExcerpts, loadRegistry } from "../lib/data";
import { SHARPNESS_THRESHOLD, sharpnessScore } from "../lib/pipeline";

const CAP_USD = 4.3; // ≈ 4 EUR, arrêt de sécurité
const PASSES = 3;
const CONFIGS: TierId[] = ["api", "site", "bord"];
const CONCURRENCY = 4;
const ROOT = path.resolve("banc");
const CAS = path.join(ROOT, "cas");
const CACHE = path.join(ROOT, "cache");
const RES = path.join(ROOT, "resultats");
const CONTEXT_BIAS = ["DMOS", "MAG", "pore", "caniveau", "Kerbrat", "S4", "L-27", "L-21", "bloc 412", "raidisseur", "passe de finition"];

const FICHE_ANNOTATION_SCHEMA: Record<string, unknown> = {
  type: "object",
  properties: {
    repere_piece: { type: ["string", "null"] },
    bloc: { type: ["string", "null"] },
    poste: { type: ["string", "null"] },
    date: { type: ["string", "null"] },
    heure: { type: ["string", "null"] },
    dmos: { type: ["string", "null"] },
    niveau_exige: { type: ["string", "null"] },
    indication: { type: ["string", "null"] },
    nombre: { type: ["string", "null"] },
    mesure_max_mm: { type: ["string", "null"] },
    jauge_visible: { type: ["string", "null"] },
    observations: { type: ["string", "null"] },
    nom_controleur: { type: ["string", "null"] },
    qualification: { type: ["string", "null"] },
    notes_de_marge: { type: ["string", "null"] },
  },
  additionalProperties: false,
};
(FICHE_ANNOTATION_SCHEMA as { required?: string[] }).required = Object.keys(
  FICHE_ANNOTATION_SCHEMA.properties as object
);

let spent = 0;
const spend = (usd: number, what: string) => {
  spent += usd;
  if (spent > CAP_USD) {
    console.error(`CAP DÉPASSÉ (${spent.toFixed(3)} $) à ${what} — arrêt.`);
    process.exit(2);
  }
};

interface CaseCache {
  ocrBlocks: OcrBlock[];
  annotation: Record<string, unknown> | null;
  voiceSegments: VoiceSegment[];
  audioSeconds: number;
  ocrPages: number;
  sharpness: { score: number; usable: boolean };
  ocr_ms: number;
  stt_ms: number;
}

async function prepCase(caseId: string): Promise<CaseCache> {
  fs.mkdirSync(CACHE, { recursive: true });
  const cp = path.join(CACHE, `${caseId}.json`);
  if (fs.existsSync(cp)) return JSON.parse(fs.readFileSync(cp, "utf8"));
  const dir = path.join(CAS, caseId);
  const photo = fs.readFileSync(path.join(dir, "photo.jpg"));
  const fiche = fs.readFileSync(path.join(dir, "fiche.png"));
  const notePath = path.join(dir, "note.mp3");
  const note = fs.existsSync(notePath) ? fs.readFileSync(notePath) : null;

  const score = await sharpnessScore(photo);
  let t = Date.now();
  const ocr = await runOcr(fiche, "image/png", FICHE_ANNOTATION_SCHEMA);
  const ocr_ms = Date.now() - t;
  spend(ocr.pages * OCR_PRICE_PER_PAGE_USD, `ocr ${caseId}`);
  const ocrBlocks: OcrBlock[] = ocr.blocks
    .filter((b) => (b.content ?? "").trim().length > 0)
    .map((b, i) => ({
      id: `F${i + 1}`,
      text: (b.content ?? "").trim(),
      bbox: [
        Math.min(1, Math.max(0, b.top_left_x / ocr.pageWidth)),
        Math.min(1, Math.max(0, b.top_left_y / ocr.pageHeight)),
        Math.min(1, Math.max(0, b.bottom_right_x / ocr.pageWidth)),
        Math.min(1, Math.max(0, b.bottom_right_y / ocr.pageHeight)),
      ],
      confidence: b.confidence_scores?.average_content_confidence_score ?? null,
      field: null,
    }));
  if (ocr.annotation) {
    for (const [field, val] of Object.entries(ocr.annotation)) {
      if (typeof val !== "string" || !val.trim()) continue;
      const v = val.trim().toLowerCase();
      const block = ocrBlocks.find((b) => b.field === null && b.text.toLowerCase().includes(v));
      if (block) block.field = field;
    }
    const marge = ocr.annotation.notes_de_marge;
    if (typeof marge === "string" && marge.trim()) {
      const block = ocrBlocks.find((b) => b.text.toLowerCase().includes(marge.trim().toLowerCase()));
      if (block) block.field = "marge";
    }
  }

  let voiceSegments: VoiceSegment[] = [];
  let audioSeconds = 0;
  let stt_ms = 0;
  if (note) {
    t = Date.now();
    const stt = await runTranscription(note, "note.mp3", CONTEXT_BIAS);
    stt_ms = Date.now() - t;
    audioSeconds = stt.audioSeconds;
    spend((audioSeconds / 60) * STT_PRICE_PER_MIN_USD, `stt ${caseId}`);
    voiceSegments = stt.segments.map((s, i) => ({ id: `V${i + 1}`, text: s.text.trim(), start_s: s.start, end_s: s.end }));
  }

  const cache: CaseCache = {
    ocrBlocks, annotation: ocr.annotation, voiceSegments, audioSeconds,
    ocrPages: ocr.pages, sharpness: { score: Math.round(score * 100) / 100, usable: score >= SHARPNESS_THRESHOLD },
    ocr_ms, stt_ms,
  };
  fs.writeFileSync(cp, JSON.stringify(cache, null, 2));
  return cache;
}

const SYSTEM_PROMPT = fs.readFileSync(path.resolve("data/prompt-systeme-mistral.md"), "utf8");

async function visionPass(caseId: string, tierId: TierId, cache: CaseCache) {
  const tier = TIERS[tierId];
  const photo = fs.readFileSync(path.join(CAS, caseId, "photo.jpg"));
  const reg = loadRegistry();
  const ann = cache.annotation ?? {};
  const pieceId = typeof ann.repere_piece === "string" ? ann.repere_piece : null;
  const dmosId = typeof ann.dmos === "string" ? ann.dmos : null;
  const registryBundle = {
    piece: pieceId ? reg.pieces[pieceId] ?? null : null,
    dmos: dmosId ? reg.dmos[dmosId] ?? null : null,
    poste: reg.postes.S4,
  };
  const excerpts = loadAllExcerpts();
  const bundle = {
    ocr_blocks: cache.ocrBlocks,
    annotations: cache.annotation,
    transcript_segments: cache.voiceSegments,
    registry: registryBundle,
    excerpts,
    photo_usable: cache.sharpness.usable,
    case_id: caseId,
  };
  const jsonSchema = z.toJSONSchema(NCRDraft, { target: "draft-7" }) as Record<string, unknown>;
  delete jsonSchema.$schema;
  const client = mistralClient();
  const usable = cache.sharpness.usable;

  const messages = (extra?: string) =>
    [
      { role: "system", content: SYSTEM_PROMPT },
      {
        role: "user",
        content: [
          { type: "image_url", imageUrl: { url: `data:image/jpeg;base64,${photo.toString("base64")}` } },
          { type: "text", text: JSON.stringify(bundle) + (extra ? `\n\n${extra}` : "") },
        ],
      },
    ] as const;

  const call = async (extra?: string) => {
    const t = Date.now();
    const res = await client.chat.complete({
      model: tier.visionModel,
      temperature: 0,
      messages: messages(extra) as unknown as Parameters<typeof client.chat.complete>[0]["messages"],
      responseFormat: { type: "json_schema", jsonSchema: { name: "ncr_draft", schemaDefinition: jsonSchema, strict: true } },
    });
    const ms = Date.now() - t;
    const content = res.choices?.[0]?.message?.content;
    const text =
      typeof content === "string"
        ? content
        : Array.isArray(content)
          ? (content as { type?: string; text?: string }[]).filter((p) => p?.type === "text" && typeof p.text === "string").map((p) => p.text).join("")
          : JSON.stringify(content);
    const usage = { in: res.usage?.promptTokens ?? 0, out: res.usage?.completionTokens ?? 0 };
    const cost = (usage.in * tier.prices.inputPerM + usage.out * tier.prices.outputPerM) / 1e6;
    spend(cost, `vision ${tierId} ${caseId}`);
    return { text, usage, cost, ms };
  };
  const parseDraft = (text: string): NCRDraft => {
    const parsed: unknown = JSON.parse(text);
    const obj = Array.isArray(parsed) && parsed.length === 1 ? parsed[0] : parsed;
    return NCRDraft.parse(obj);
  };
  const refuted = (d: NCRDraft): string[] =>
    d.block_reasons
      .filter((b) =>
        (b.code === "PART_MISMATCH" && partConcordance(d.fields.piece.piece_id, d.marking_read_on_photo) === true) ||
        (b.code === "IMAGE_UNUSABLE" && usable)
      )
      .map((b) => b.code);

  let totalCost = 0, totalMs = 0;
  let r = await call();
  totalCost += r.cost; totalMs += r.ms;
  let draft: NCRDraft;
  let schemaValidFirstTry = true;
  try {
    draft = parseDraft(r.text);
  } catch (e) {
    schemaValidFirstTry = false;
    r = await call(`ERREUR PRÉCÉDENTE SORTIE (corrige-la) :\n${String(e).slice(0, 1500)}`);
    totalCost += r.cost; totalMs += r.ms;
    draft = parseDraft(r.text);
  }
  if (draft.blocked) {
    const bad = refuted(draft);
    if (bad.length > 0 && bad.length === draft.block_reasons.length) {
      schemaValidFirstTry = false;
      const note = [
        "CONTRÔLE SERVEUR : ton blocage est refusé.",
        bad.includes("PART_MISMATCH")
          ? `Le marquage photo « ${draft.marking_read_on_photo} » contient pièce + bloc + poste ; le repère pièce de la fiche (${draft.fields.piece.piece_id}) y figure : la pièce concorde.`
          : "",
        bad.includes("IMAGE_UNUSABLE") ? "La netteté mesurée de la photo est AU-DESSUS du seuil : la photo est exploitable." : "",
        "Ne bloque pas pour ces motifs. Remplis chaque champ avec sa valeur et ses preuves, ou laisse vide uniquement ce qui n'a pas de preuve.",
      ].filter(Boolean).join("\n");
      r = await call(note);
      totalCost += r.cost; totalMs += r.ms;
      draft = parseDraft(r.text);
    }
  }

  const rules = applyRules(draft, { sharpnessUsable: usable, ocrBlocks: cache.ocrBlocks, excerpts });
  return {
    case_id: caseId, tier: tierId, model: tier.visionModel,
    draft, rules, sharpness: cache.sharpness,
    vision_ms: totalMs, ocr_ms: cache.ocr_ms, stt_ms: cache.stt_ms,
    total_ms: totalMs + cache.ocr_ms + cache.stt_ms,
    usage: { vision_input_tokens: r.usage.in, vision_output_tokens: r.usage.out, ocr_pages: cache.ocrPages, audio_seconds: Math.round(cache.audioSeconds) },
    cost_usd: Math.round((totalCost + cache.ocrPages * OCR_PRICE_PER_PAGE_USD + (cache.audioSeconds / 60) * STT_PRICE_PER_MIN_USD) * 1e6) / 1e6,
    schema_valid_first_try: schemaValidFirstTry,
  };
}

async function main() {
  const onlyCase = process.argv[2];
  const onlyTier = process.argv[3] as TierId | undefined;
  const manifest = JSON.parse(fs.readFileSync(path.join(ROOT, "manifest.json"), "utf8")) as { cases: { id: string }[] };
  const caseIds = manifest.cases.map((c) => c.id).filter((id) => !onlyCase || id === onlyCase);
  const tiers = onlyTier ? [onlyTier] : CONFIGS;

  // 1. préparation (OCR + STT, cache)
  for (const id of caseIds) {
    await prepCase(id);
    console.log("prêt", id, `(cumul ${spent.toFixed(3)} $)`);
  }

  // 2. vision : cas × config × 3 passages, concurrence bornée
  type Job = { caseId: string; tier: TierId; pass: number };
  const jobs: Job[] = [];
  for (const caseId of caseIds)
    for (const tier of tiers)
      for (let p = 1; p <= PASSES; p++) {
        const out = path.join(RES, tier, `${caseId}-p${p}.json`);
        if (!fs.existsSync(out)) jobs.push({ caseId, tier, pass: p });
      }
  console.log(`${jobs.length} passages vision à exécuter`);
  const caches = new Map(caseIds.map((id) => [id, JSON.parse(fs.readFileSync(path.join(CACHE, `${id}.json`), "utf8")) as CaseCache]));
  let idx = 0;
  const worker = async () => {
    while (idx < jobs.length) {
      const j = jobs[idx++];
      try {
        const out = await visionPass(j.caseId, j.tier, caches.get(j.caseId)!);
        fs.mkdirSync(path.join(RES, j.tier), { recursive: true });
        fs.writeFileSync(path.join(RES, j.tier, `${j.caseId}-p${j.pass}.json`), JSON.stringify(out, null, 2));
        console.log(`ok ${j.tier} ${j.caseId} p${j.pass} (${(out.vision_ms / 1000).toFixed(0)} s, cumul ${spent.toFixed(3)} $)`);
      } catch (e) {
        console.error(`KO ${j.tier} ${j.caseId} p${j.pass}: ${(e as Error).message.slice(0, 200)}`);
        fs.mkdirSync(path.join(RES, j.tier), { recursive: true });
        fs.writeFileSync(path.join(RES, j.tier, `${j.caseId}-p${j.pass}.error.txt`), (e as Error).message);
      }
    }
  };
  await Promise.all(Array.from({ length: CONCURRENCY }, worker));
  console.log(`TERMINE — coût total banc : ${spent.toFixed(3)} $`);
}

main().catch((e) => { console.error(e); process.exit(1); });
