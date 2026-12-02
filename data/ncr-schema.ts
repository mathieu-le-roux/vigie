// VIGIE · schéma du brouillon de NCR produit par le modèle.
// Volontairement : AUCUN champ de disposition (réparer / accepter en l'état / rebuter).
// La disposition appartient au MRB (EN 9100 §8.7) et n'existe pas dans le contrat de sortie.
// La conformité (« Exigence ») n'est PAS demandée au modèle : le moteur de règles la calcule.

import { z } from "zod";

// P# = zone de la photo définie par le modèle dans `regions`
// F# = bloc OCR fourni en entrée (OCR 4.1, avec boîte et confiance)
// V# = segment de transcription fourni en entrée (Voxtral, avec horodatage)
// S:<id> = extrait de procédure ou de norme fourni en entrée (ex. S:PQ-SOUD-07§4.3)
export const EvidenceId = z.string().regex(/^(P\d+|F\d+|V\d+|S:[A-Za-z0-9._§-]+)$/);

const Base = z.object({
  value: z.string().nullable(),          // texte principal affiché
  detail: z.string().nullable(),         // ligne secondaire affichée
  evidence: z.array(EvidenceId),         // au moins 1 si status !== "empty"
  confidence: z.number().min(0).max(1),
  status: z.enum(["filled", "to_confirm", "empty"]),
});

export const Region = z.object({
  id: z.string().regex(/^P\d+$/),
  label: z.string(),                     // ex. "pore", "jauge", "marquage pièce"
  bbox: z.tuple([z.number(), z.number(), z.number(), z.number()]), // x0,y0,x1,y1 normalisés 0..1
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
  marking_read_on_photo: z.string().nullable(),   // repère de pièce lu sur la tôle, pour le contrôle croisé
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
    procedure: Base.extend({ ref: z.string().nullable(), quote: z.string().nullable() }), // quote = copie exacte de l'extrait
    alerte: Base.extend({ recipients: z.array(z.enum(["chef_equipe_S4", "ingenieur_soudage", "responsable_qualite_programme"])) }),
  }),
});
export type NCRDraft = z.infer<typeof NCRDraft>;

// Calculé par le serveur après l'appel au modèle (jamais par le modèle)
export const RulesResult = z.object({
  exigence: z.object({
    niveau: z.enum(["B", "C", "D"]),
    s_mm: z.number(),
    limite_mm: z.number().nullable(),    // null = non admis
    conforme: z.boolean(),
    ecart_mm: z.number().nullable(),
    rule_id: z.string(),                 // ex. S:ISO5817-2017
  }).nullable(),
  severity_floor_applied: z.boolean(),   // une famille critique a forcé "critique"
  dropped_evidence: z.array(z.string()), // identifiants cités qui n'existaient pas
  emptied_fields: z.array(z.string()),   // champs vidés par un garde-fou
  recurrence: z.object({ count_7d: z.number(), triggered: z.boolean() }),
});
