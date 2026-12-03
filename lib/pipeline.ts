// VIGIE · pipeline live : photo → vision · fiche → OCR 4.1 · voix → Voxtral ·
// normes et procédures → extraits · sortie → JSON contraint + moteur de règles.
import fs from "node:fs";
import path from "node:path";
import sharp from "sharp";
import { z } from "zod";
import { NCRDraft, RunOutput, type OcrBlock, type VoiceSegment, type StepTiming } from "./schema";
import { TIERS, type TierId, OCR_PRICE_PER_PAGE_USD, STT_PRICE_PER_MIN_USD } from "./tiers";
import { mistralClient, runOcr, runTranscription } from "./mistral";
import { loadAllExcerpts, loadRegistry, appendAudit, loadCase, type CaseId } from "./data";
import { applyRules, partConcordance } from "./rules";

export const SHARPNESS_THRESHOLD = 0.15; // calibré : 017 nette = 0,28 · 018 floue = 0,02

const CONTEXT_BIAS = ["DMOS", "MAG", "pore", "caniveau", "Kerbrat", "S4", "L-27", "L-21", "bloc 412", "raidisseur", "passe de finition"];

// Schéma d'annotation de la fiche FC-VT-03 (document_annotation_format).
const FICHE_ANNOTATION_SCHEMA = {
  type: "object",
  properties: {
    repere_piece: { type: ["string", "null"] },
    bloc: { type: ["string", "null"] },
    poste: { type: ["string", "null"] },
    date: { type: ["string", "null"] },
    heure: { type: ["string", "null"] },
    dmos: { type: ["string", "null"] },
    niveau_exige: { type: ["string", "null"], description: "Niveau ISO 5817 exigé : B, C ou D" },
    indication: { type: ["string", "null"], description: "Texte de l'indication, ex. 2017 · pores débouchants" },
    nombre: { type: ["string", "null"] },
    mesure_max_mm: { type: ["string", "null"] },
    jauge_visible: { type: ["string", "null"], description: "oui / non / non coché" },
    observations: { type: ["string", "null"] },
    nom_controleur: { type: ["string", "null"] },
    qualification: { type: ["string", "null"] },
    notes_de_marge: { type: ["string", "null"], description: "Tout texte HORS des cases du formulaire (marginalia)" },
  },
  additionalProperties: false,
};
(FICHE_ANNOTATION_SCHEMA as { required?: string[] }).required = Object.keys(FICHE_ANNOTATION_SCHEMA.properties);

export async function sharpnessScore(absPathOrBuf: string | Buffer): Promise<number> {
  const { data, info } = await sharp(absPathOrBuf)
    .resize(512, 512, { fit: "fill" })
    .grayscale()
    .raw()
    .toBuffer({ resolveWithObject: true });
  const w = info.width, h = info.height;
  let sum = 0, sum2 = 0, n = 0;
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const i = y * w + x;
      const v = 4 * data[i] - data[i - 1] - data[i + 1] - data[i - w] - data[i + w];
      sum += v; sum2 += v * v; n++;
    }
  }
  const mean = sum / n;
  return Math.min(1, (sum2 / n - mean * mean) / 1800);
}

export interface PipelineInput {
  caseId: string;
  tier: TierId;
  photo: Buffer;
  photoMime: string;
  fiche: Buffer;
  ficheMime: string;
  note: Buffer | null;
  noteName: string | null;
}

export type StepEvent = { step: "photo" | "fiche" | "voix" | "recherche" | "sortie"; status: "start" | "done" };

const SYSTEM_PROMPT = () =>
  fs.readFileSync(path.join(process.cwd(), "data", "prompt-systeme-mistral.md"), "utf8");

export async function runPipeline(input: PipelineInput, onStep: (e: StepEvent) => void): Promise<RunOutput> {
  const tier = TIERS[input.tier];
  const steps: StepTiming[] = [];
  const t0 = Date.now();
  const lap = async <T>(step: StepTiming["step"], label: string, fn: () => Promise<T>): Promise<T> => {
    onStep({ step, status: "start" });
    const s = Date.now();
    try {
      return await fn();
    } finally {
      steps.push({ step, label, duration_ms: Date.now() - s });
      onStep({ step, status: "done" });
    }
  };

  // 0. Porte qualité image (déterministe, hors horloge des étapes)
  const sharpScore = await sharpnessScore(input.photo);
  const usable = sharpScore >= SHARPNESS_THRESHOLD;

  // 1. OCR fiche (OCR 4.1, boîtes + confiance + annotation)
  const ocr = await lap("fiche", `Fiche → ${tier.ocrLabel}`, () => runOcr(input.fiche, input.ficheMime, FICHE_ANNOTATION_SCHEMA));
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
  // Rattache chaque valeur annotée à son bloc par correspondance de texte → field
  if (ocr.annotation) {
    for (const [field, val] of Object.entries(ocr.annotation)) {
      if (typeof val !== "string" || !val.trim()) continue;
      const v = val.trim().toLowerCase();
      const block = ocrBlocks.find((b) => b.field === null && b.text.toLowerCase().includes(v));
      if (block) block.field = field;
    }
    // notes de marge : jamais une case du formulaire
    const marge = ocr.annotation.notes_de_marge;
    if (typeof marge === "string" && marge.trim()) {
      const mv = marge.trim().toLowerCase();
      const block = ocrBlocks.find((b) => b.text.toLowerCase().includes(mv));
      if (block) block.field = "marge";
    }
  }

  // 2. Transcription (Voxtral, segments horodatés, vocabulaire atelier)
  let voiceSegments: VoiceSegment[] = [];
  let audioSeconds = 0;
  if (input.note) {
    const stt = await lap("voix", `Note vocale → ${tier.sttLabel}`, () =>
      runTranscription(input.note!, input.noteName ?? "note.mp3", CONTEXT_BIAS)
    );
    audioSeconds = stt.audioSeconds;
    voiceSegments = stt.segments.map((s, i) => ({
      id: `V${i + 1}`,
      text: s.text.trim(),
      start_s: s.start,
      end_s: s.end,
    }));
  }

  // 3. Recherches (registre + extraits) — corpus petit, passage direct
  const { registryBundle, excerpts } = await lap("recherche", "Normes et procédures → recherche", async () => {
    const reg = loadRegistry();
    const ann = ocr.annotation ?? {};
    const pieceId = typeof ann.repere_piece === "string" ? ann.repere_piece : null;
    const dmosId = typeof ann.dmos === "string" ? ann.dmos : null;
    return {
      registryBundle: {
        piece: pieceId ? reg.pieces[pieceId] ?? null : null,
        dmos: dmosId ? reg.dmos[dmosId] ?? null : null,
        poste: reg.postes.S4,
      },
      excerpts: loadAllExcerpts(),
    };
  });

  // 4. Appel vision (JSON contraint, temperature 0, 1 retry avec l'erreur)
  const visionOut = await lap("sortie", `Sortie → ${tier.visionLabel} + règles`, async () => {
    const client = mistralClient();
    const jsonSchema = z.toJSONSchema(NCRDraft, { target: "draft-7" }) as Record<string, unknown>;
    delete jsonSchema.$schema;
    const bundle = {
      ocr_blocks: ocrBlocks,
      annotations: ocr.annotation,
      transcript_segments: voiceSegments,
      registry: registryBundle,
      excerpts,
      photo_usable: usable,
      case_id: input.caseId,
    };
    const messages = (extra?: string) =>
      [
        { role: "system", content: SYSTEM_PROMPT() },
        {
          role: "user",
          content: [
            { type: "image_url", imageUrl: { url: `data:${input.photoMime};base64,${input.photo.toString("base64")}` } },
            { type: "text", text: JSON.stringify(bundle) + (extra ? `\n\nERREUR PRÉCÉDENTE SORTIE (corrige-la) :\n${extra}` : "") },
          ],
        },
      ] as const;
    const call = async (extra?: string) => {
      const res = await client.chat.complete({
        model: tier.visionModel,
        temperature: 0,
        messages: messages(extra) as unknown as Parameters<typeof client.chat.complete>[0]["messages"],
        responseFormat: {
          type: "json_schema",
          jsonSchema: { name: "ncr_draft", schemaDefinition: jsonSchema, strict: true },
        },
      });
      const content = res.choices?.[0]?.message?.content;
      // Large 4 renvoie parfois un tableau de parts (thinking + text) : on ne garde que le texte.
      const text =
        typeof content === "string"
          ? content
          : Array.isArray(content)
            ? (content as { type?: string; text?: string }[])
                .filter((p) => p?.type === "text" && typeof p.text === "string")
                .map((p) => p.text)
                .join("")
            : JSON.stringify(content);
      return {
        text,
        usage: { in: res.usage?.promptTokens ?? null, out: res.usage?.completionTokens ?? null },
      };
    };
    const parseDraft = (text: string): NCRDraft => {
      const parsed: unknown = JSON.parse(text);
      // Large 4 enrobe parfois l'objet dans un tableau à un élément.
      const obj = Array.isArray(parsed) && parsed.length === 1 ? parsed[0] : parsed;
      return NCRDraft.parse(obj);
    };
    let first = await call();
    let draft: NCRDraft;
    let schemaValidFirstTry = true;
    const refuted = (d: NCRDraft): string[] =>
      d.block_reasons
        .filter((b) =>
          (b.code === "PART_MISMATCH" &&
            partConcordance(d.fields.piece.piece_id, d.marking_read_on_photo) === true) ||
          (b.code === "IMAGE_UNUSABLE" && usable)
        )
        .map((b) => b.code);
    try {
      fs.writeFileSync("/tmp/vigie-last-vision-raw.txt", first.text);
      draft = parseDraft(first.text);
    } catch (e) {
      schemaValidFirstTry = false;
      first = await call(String(e).slice(0, 1500));
      fs.writeFileSync("/tmp/vigie-last-vision-raw.txt", first.text);
      draft = parseDraft(first.text); // échec de schéma visible sinon
    }
    // Blocage modèle réfuté par les contrôles déterministes → une retente corrigée.
    if (draft.blocked) {
      const bad = refuted(draft);
      if (bad.length > 0 && bad.length === draft.block_reasons.length) {
        schemaValidFirstTry = false;
        const note = [
          "CONTRÔLE SERVEUR : ton blocage est refusé.",
          bad.includes("PART_MISMATCH")
            ? `Le marquage photo « ${draft.marking_read_on_photo} » contient pièce + bloc + poste ; le repère pièce de la fiche (${draft.fields.piece.piece_id}) y figure : la pièce concorde.`
            : "",
          bad.includes("IMAGE_UNUSABLE")
            ? "La netteté mesurée de la photo est AU-DESSUS du seuil : la photo est exploitable."
            : "",
          "Ne bloque pas pour ces motifs. Remplis chaque champ avec sa valeur et ses preuves, ou laisse vide uniquement ce qui n'a pas de preuve.",
        ].filter(Boolean).join("\n");
        const second = await call(note);
        fs.writeFileSync("/tmp/vigie-last-vision-raw.txt", second.text);
        draft = parseDraft(second.text);
        first = { text: second.text, usage: second.usage };
      }
    }
    return { draft, usage: first.usage, schemaValidFirstTry };
  });

  // 5. Moteur de règles (jamais le modèle)
  const rules = applyRules(visionOut.draft, { sharpnessUsable: usable, ocrBlocks, excerpts });

  // 6. Coût du passage (tarifs publics × usage)
  const cost =
    (visionOut.usage.in !== null && visionOut.usage.out !== null
      ? (visionOut.usage.in * tier.prices.inputPerM + visionOut.usage.out * tier.prices.outputPerM) / 1e6
      : 0) +
    ocr.pages * OCR_PRICE_PER_PAGE_USD +
    (audioSeconds / 60) * STT_PRICE_PER_MIN_USD;

  const total = Date.now() - t0;
  const run: RunOutput = {
    case_id: input.caseId,
    tier: input.tier as RunOutput["tier"],
    provenance: "live",
    ran_at: new Date().toISOString(),
    models: { vision: tier.visionModel, ocr: tier.ocrModel, stt: tier.sttModel },
    draft: visionOut.draft,
    rules,
    ocr_blocks: ocrBlocks,
    voice_segments: voiceSegments,
    excerpts: visionOut.draft.blocked ? [] : excerpts.filter((e) =>
      Object.values(visionOut.draft.fields).some((f) => f.evidence.includes(e.id))
    ),
    sharpness: { score: Math.round(sharpScore * 100) / 100, threshold: SHARPNESS_THRESHOLD, usable },
    steps,
    total_ms: total,
    usage: {
      vision_input_tokens: visionOut.usage.in,
      vision_output_tokens: visionOut.usage.out,
      ocr_pages: ocr.pages,
      audio_seconds: Math.round(audioSeconds),
    },
    cost_usd: Math.round(cost * 1e6) / 1e6,
  };

  appendAudit({
    kind: "triage_run",
    case_id: input.caseId,
    tier: input.tier,
    models: run.models,
    total_ms: total,
    cost_usd: run.cost_usd,
    blocked: run.draft.blocked,
    block_codes: run.draft.block_reasons.map((r) => r.code),
    schema_valid_first_try: visionOut.schemaValidFirstTry,
    sharpness: run.sharpness,
  });

  // Cache du dernier passage (local seulement ; Vercel = FS en lecture seule)
  try {
    fs.writeFileSync(
      path.join(process.cwd(), "data", "runs", `${input.caseId.slice(-3)}-output.json`),
      JSON.stringify(run, null, 2)
    );
  } catch {
    /* Vercel : éphémère, le client garde la sortie en mémoire */
  }

  return run;
}

export function loadCaseBuffers(caseId: CaseId): Omit<PipelineInput, "caseId" | "tier"> {
  const c = loadCase(caseId);
  return {
    photo: fs.readFileSync(c.photoAbs),
    photoMime: "image/jpeg",
    fiche: fs.readFileSync(c.ficheAbs),
    ficheMime: "image/png",
    note: c.noteAbs ? fs.readFileSync(c.noteAbs) : null,
    noteName: c.noteAbs ? "note.mp3" : null,
  };
}
