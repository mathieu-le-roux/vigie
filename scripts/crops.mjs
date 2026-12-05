// Crops de preuve pour le cas bloqué 018 (et 017), à partir des bbox normalisées.
import sharp from 'sharp';
import { mkdirSync } from 'node:fs';

const jobs = [
  // 018 : fiche L-27 (F1) vs photo L-21 (P5) ; marge F6 ; zone floue P1
  { src: 'public/cas/NC-2026-0412-018/fiche.png', out: 'public/cas/NC-2026-0412-018/crops/F1.png', bbox: [0.07, 0.135, 0.21, 0.205] },
  { src: 'public/cas/NC-2026-0412-018/photo.jpg', out: 'public/cas/NC-2026-0412-018/crops/P5.png', bbox: [0.04, 0.06, 0.30, 0.35] },
  { src: 'public/cas/NC-2026-0412-018/fiche.png', out: 'public/cas/NC-2026-0412-018/crops/F6.png', bbox: [0.78, 0.48, 1.0, 0.66] },
  { src: 'public/cas/NC-2026-0412-018/photo.jpg', out: 'public/cas/NC-2026-0412-018/crops/P1.png', bbox: [0.24, 0.34, 0.66, 0.66] },
  // 017 : marquage + jauge (réutilisés dans le panneau source)
  { src: 'public/cas/NC-2026-0412-017/photo.jpg', out: 'public/cas/NC-2026-0412-017/crops/P5.png', bbox: [0.04, 0.06, 0.30, 0.35] },
];
mkdirSync('public/cas/NC-2026-0412-018/crops', { recursive: true });
mkdirSync('public/cas/NC-2026-0412-017/crops', { recursive: true });
for (const j of jobs) {
  const img = sharp(j.src);
  const meta = await img.metadata();
  const [x0, y0, x1, y1] = j.bbox;
  await img.extract({
    left: Math.round(x0 * meta.width), top: Math.round(y0 * meta.height),
    width: Math.round((x1 - x0) * meta.width), height: Math.round((y1 - y0) * meta.height),
  }).png().toFile(j.out);
  console.log('crop', j.out);
}
