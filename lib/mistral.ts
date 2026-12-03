// VIGIE · appels Mistral. SDK officiel pour le chat (sortie structurée),
// REST documenté pour l'OCR et la transcription (paramètres récents non encore typés dans le SDK).
// Clé côté serveur uniquement (MISTRAL_API_KEY), jamais dans le client.
import { Mistral } from "@mistralai/mistralai";

export function mistralClient(): Mistral {
  const apiKey = process.env.MISTRAL_API_KEY;
  if (!apiKey) throw new Error("MISTRAL_API_KEY absente");
  return new Mistral({ apiKey });
}

const API = "https://api.mistral.ai/v1";

function auth(): Record<string, string> {
  const apiKey = process.env.MISTRAL_API_KEY;
  if (!apiKey) throw new Error("MISTRAL_API_KEY absente");
  return { Authorization: `Bearer ${apiKey}` };
}

// ---------- OCR 4.1 : include_blocks + confiance par bloc + annotation structurée ----------

export interface OcrRawBlock {
  type: string;
  content?: string;
  top_left_x: number;
  top_left_y: number;
  bottom_right_x: number;
  bottom_right_y: number;
  confidence_scores?: { average_content_confidence_score?: number | null } | null;
}

export interface OcrResult {
  blocks: OcrRawBlock[];
  pageWidth: number;
  pageHeight: number;
  annotation: Record<string, unknown> | null;
  pages: number;
}

export async function runOcr(
  imageBytes: Buffer,
  mime: string,
  annotationSchema: Record<string, unknown>
): Promise<OcrResult> {
  const dataUrl = `data:${mime};base64,${imageBytes.toString("base64")}`;
  const res = await fetch(`${API}/ocr`, {
    method: "POST",
    headers: { ...auth(), "Content-Type": "application/json" },
    body: JSON.stringify({
      model: "mistral-ocr-4-1",
      document: { type: "image_url", image_url: dataUrl },
      include_blocks: true,
      confidence_scores_granularity: "block",
      document_annotation_format: {
        type: "json_schema",
        json_schema: { name: "fiche_fc_vt_03", schema: annotationSchema, strict: true },
      },
    }),
  });
  if (!res.ok) throw new Error(`OCR HTTP ${res.status}: ${(await res.text()).slice(0, 300)}`);
  const json = await res.json();
  const page = json.pages?.[0] ?? {};
  const dims = page.dimensions ?? {};
  return {
    blocks: (page.blocks ?? []) as OcrRawBlock[],
    pageWidth: dims.width ?? 1240,
    pageHeight: dims.height ?? 1754,
    annotation: json.document_annotation ? JSON.parse(json.document_annotation) : null,
    pages: json.pages?.length ?? 1,
  };
}

// ---------- Voxtral Mini Transcribe 3 : segments + context bias ----------

export interface SttSegment {
  start: number;
  end: number;
  text: string;
  score?: number;
}

export async function runTranscription(
  audioBytes: Buffer,
  fileName: string,
  contextBias: string[]
): Promise<{ segments: SttSegment[]; text: string; audioSeconds: number }> {
  const fd = new FormData();
  fd.set("model", "voxtral-mini-transcribe-3-0");
  fd.set("language", "fr");
  fd.set("timestamp_granularities[]", "segment");
  for (const b of contextBias) fd.append("context_bias[]", b);
  fd.set("file", new Blob([new Uint8Array(audioBytes)]), fileName);
  const res = await fetch(`${API}/audio/transcriptions`, { method: "POST", headers: auth(), body: fd });
  if (!res.ok) throw new Error(`STT HTTP ${res.status}: ${(await res.text()).slice(0, 300)}`);
  const json = await res.json();
  return {
    segments: (json.segments ?? []) as SttSegment[],
    text: json.text ?? "",
    audioSeconds: json.usage?.prompt_audio_seconds ?? 0,
  };
}
