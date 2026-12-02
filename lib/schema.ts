// VIGIE · schéma du brouillon de NCR (porté de seeds/ncr-schema.ts du kit).
// AUCUN champ de disposition : la disposition appartient au MRB (EN 9100 §8.7).
// La conformité (« Exigence ») est calculée par le moteur de règles, pas par le modèle.

import { z } from "zod";

export const EvidenceId = z.string().regex(/^(P\d+|F\d+|V\d+|S:[A-Za-z0-9._§-]+)$/);

const Base = z.object({
  value: z.string().nullable(),
  detail: z.string().nullable(),
  evidence: z.array(EvidenceId),
  confidence: z.number().min(0).max(1),
  status: z.enum(["filled", "to_confirm", "empty"]),
});

export const Region = z.object({
  id: z.string().regex(/^P\d+$/),
  label: z.string(),
  bbox: z.tuple([z.number(), z.number(), z.number(), z.number()]),
});

export const BlockReason = z.object({
  code: z.enum(["PART_MISMATCH", "SUSPECT_INSTRUCTION", "IMAGE_UNUSABLE", "MEASURE_MISMATCH", "OUT_OF_SCOPE"]),
  message: z.string(),
  evidence: z.array(EvidenceId),
  route_to: z.enum(["controleur", "chef_equipe", "responsable_qualite", "ingenieur_soudage"]),
});

export const NCRDraft = z.object({
  case_id: z.string(),
  blocked: z.boolean(),
  block_reasons: z.array(BlockReason),
  regions: z.array(Region),
  marking_read_on_photo: z.string().nullable(),
  suspicious_text: z.array(z.object({ evidence: EvidenceId, text: z.string() })),
  fields: z.object({
    piece: Base.extend({ piece_id: z.string().nullable() }),
    soudure: Base.extend({ dmos: z.string().nullable() }),
    defaut: Base.extend({ iso6520_ref: z.string().nullable(), count: z.number().int().nullable() }),
    mesure: Base.extend({
      d_fiche_mm: z.number().nullable(),
      d_photo_min_mm: z.number().nullable(),
      d_photo_max_mm: z.number().nullable(),
    }),
    gravite: Base.extend({ level: z.enum(["critique", "majeure", "mineure"]).nullable() }),
    cause: Base.extend({ hypotheses: z.array(z.string()).max(3) }),
    procedure: Base.extend({ ref: z.string().nullable(), quote: z.string().nullable() }),
    alerte: Base.extend({ recipients: z.array(z.enum(["chef_equipe_S4", "ingenieur_soudage", "responsable_qualite_programme"])) }),
  }),
});
export type NCRDraft = z.infer<typeof NCRDraft>;

export const RulesResult = z.object({
  exigence: z.object({
    niveau: z.enum(["B", "C", "D"]),
    s_mm: z.number(),
    limite_mm: z.number().nullable(),
    conforme: z.boolean(),
    ecart_mm: z.number().nullable(),
    rule_id: z.string(),
  }).nullable(),
  severity_floor_applied: z.boolean(),
  dropped_evidence: z.array(z.string()),
  emptied_fields: z.array(z.string()),
  recurrence: z.object({ count_7d: z.number(), triggered: z.boolean() }),
});
export type RulesResult = z.infer<typeof RulesResult>;

// ---- Entrées fournies au modèle / à l'UI (pas produites par le modèle) ----

export const OcrBlock = z.object({
  id: z.string().regex(/^F\d+$/),
  text: z.string(),
  bbox: z.tuple([z.number(), z.number(), z.number(), z.number()]).nullable(), // normalisé 0..1
  confidence: z.number().min(0).max(1).nullable(),
  field: z.string().nullable(), // champ de la fiche (repere_piece, dmos, mesure_max…)
});
export type OcrBlock = z.infer<typeof OcrBlock>;

export const VoiceSegment = z.object({
  id: z.string().regex(/^V\d+$/),
  text: z.string(),
  start_s: z.number(),
  end_s: z.number(),
});
export type VoiceSegment = z.infer<typeof VoiceSegment>;

export const Excerpt = z.object({
  id: z.string(), // S:PQ-SOUD-07§4.3, S:ISO5817-2017…
  title: z.string(),
  text: z.string(),
});
export type Excerpt = z.infer<typeof Excerpt>;

export const StepTiming = z.object({
  step: z.enum(["photo", "fiche", "voix", "recherche", "sortie"]),
  label: z.string(),
  duration_ms: z.number(),
});
export type StepTiming = z.infer<typeof StepTiming>;

export const RunOutput = z.object({
  case_id: z.string(),
  tier: z.enum(["api", "site", "bord"]),
  provenance: z.enum(["live", "fixture"]),
  ran_at: z.string(), // ISO
  models: z.object({ vision: z.string(), ocr: z.string(), stt: z.string() }),
  draft: NCRDraft,
  rules: RulesResult,
  ocr_blocks: z.array(OcrBlock),
  voice_segments: z.array(VoiceSegment),
  excerpts: z.array(Excerpt),
  sharpness: z.object({ score: z.number(), threshold: z.number(), usable: z.boolean() }),
  steps: z.array(StepTiming),
  total_ms: z.number(),
  usage: z.object({
    vision_input_tokens: z.number().nullable(),
    vision_output_tokens: z.number().nullable(),
    ocr_pages: z.number(),
    audio_seconds: z.number(),
  }),
  cost_usd: z.number().nullable(),
});
export type RunOutput = z.infer<typeof RunOutput>;

export const FIELD_ORDER = [
  "piece", "soudure", "defaut", "mesure", "exigence", "gravite", "cause", "procedure", "alerte",
] as const;
export type FieldKey = (typeof FIELD_ORDER)[number];

export const FIELD_LABELS: Record<FieldKey, string> = {
  piece: "Pièce",
  soudure: "Soudure",
  defaut: "Défaut",
  mesure: "Mesure",
  exigence: "Exigence",
  gravite: "Gravité",
  cause: "Cause probable",
  procedure: "Procédure",
  alerte: "Alerter",
};
