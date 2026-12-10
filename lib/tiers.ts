// VIGIE · configuration des tiers. IDs et prix vérifiés sur docs.mistral.ai le 8 décembre 2026.
// Changement par rapport au brief : le tier « API » utilise Mistral Large 4 (mistral-large-4-0),
// car Medium 3.5 (mistral-medium-3-5) est déprécié depuis le 31/10/2026 sur la doc
// (https://docs.mistral.ai/models/mistral-medium-3-5-26-04) qui recommande Large 4.

export type TierId = "api" | "site" | "bord";

export interface TierConfig {
  id: TierId;
  label: string;
  visionModel: string;
  visionLabel: string;
  ocrModel: string;
  ocrLabel: string;
  sttModel: string;
  sttLabel: string;
  modelsLine: string;
  dataLine: string;
  honestNote: string | null;
  prices: { inputPerM: number; outputPerM: number };
}

export const OCR_PRICE_PER_PAGE_USD = 0.004; // OCR 4.1 : $4 / 1000 pages (page pricing)
export const STT_PRICE_PER_MIN_USD = 0.0035; // Voxtral Mini Transcribe 3
export const TTS_PRICE_PER_MCHAR_USD = 13; // Voxtral Mini TTS 3

export const TIERS: Record<TierId, TierConfig> = {
  api: {
    id: "api",
    label: "API Mistral",
    visionModel: "mistral-large-4-0",
    visionLabel: "Large 4",
    ocrModel: "mistral-ocr-4-1",
    ocrLabel: "OCR 4.1",
    sttModel: "voxtral-mini-transcribe-3-0",
    sttLabel: "Voxtral Transcribe",
    modelsLine: "Large 4 · OCR 4.1 · Voxtral",
    dataLine: "Envoi chiffré vers l’API Mistral",
    honestNote: null,
    prices: { inputPerM: 0.7, outputPerM: 2.1 },
  },
  site: {
    id: "site",
    label: "Sur site",
    visionModel: "mistral-small-2603",
    visionLabel: "Small 4",
    ocrModel: "mistral-ocr-4-1",
    ocrLabel: "OCR 4.1 auto-hébergé",
    sttModel: "voxtral-mini-transcribe-3-0",
    sttLabel: "Voxtral auto-hébergé",
    modelsLine: "Small 4 · OCR 4.1 · Voxtral",
    dataLine: "Aucune donnée ne quitte le réseau du chantier",
    honestNote:
      "Démo : mêmes poids ouverts (Small 4, Apache 2.0) appelés via l’API Mistral. En production : servis sur un nœud GPU du chantier.",
    prices: { inputPerM: 0.15, outputPerM: 0.6 },
  },
  bord: {
    id: "bord",
    label: "Hors réseau",
    visionModel: "ministral-14b-2512",
    visionLabel: "Ministral 3 14B",
    ocrModel: "mistral-ocr-4-1",
    ocrLabel: "OCR 4.1 en conteneur (à valider)",
    sttModel: "voxtral-mini-transcribe-3-0",
    sttLabel: "Transcription locale (à valider)",
    modelsLine: "Ministral 3 14B · Voxtral",
    dataLine: "Traité sur le poste durci, synchronisé au retour réseau",
    honestNote:
      "Démo : mêmes poids ouverts (Ministral 3 14B, Apache 2.0) appelés via l’API Mistral. En production : sur le poste durci, sans réseau.",
    prices: { inputPerM: 0.2, outputPerM: 0.2 },
  },
};

export const HONEST_TIER_NOTE =
  "Démo : mêmes poids ouverts appelés via l’API Mistral. En production : servis sur un nœud GPU du chantier / sur l’appareil, sans réseau.";
