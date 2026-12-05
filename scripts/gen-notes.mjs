// Génère les notes vocales de démo avec Voxtral Mini TTS 3 (voix synthétique, signalée dans l'UI).
import { writeFileSync } from 'node:fs';
import { Mistral } from '@mistralai/mistralai';

const client = new Mistral({ apiKey: process.env.MISTRAL_API_KEY });
const NOTES = [
  { id: 'NC-2026-0412-017', text: "Constat poste S4, bloc 412, raidisseur L-27. Trois pores sur la passe de finition. Porte du bloc ouverte, ça soufflait sur le poste. Je note deux virgule six sur le plus gros." },
  { id: 'NC-2026-0412-018', text: "Bloc 412, poste S4. Des pores je crois, la lumière est mauvaise ici. Je reprendrai la photo." },
];
for (const n of NOTES) {
  const r = await client.audio.speech.complete({
    model: 'voxtral-mini-tts-3-0',
    input: n.text,
    voiceId: 'voice_3137', // Manon, français (voix synthétique)
    responseFormat: 'mp3',
  });
  const buf = Buffer.from(r.audioData, 'base64');
  writeFileSync(`public/cas/${n.id}/note.mp3`, buf);
  writeFileSync(`data/cas/${n.id}/note.mp3`, buf);
  console.log(n.id, buf.length, 'bytes');
}
