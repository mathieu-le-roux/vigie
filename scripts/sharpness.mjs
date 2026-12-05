// Netteté = variance du Laplacien sur copie 512 px en niveaux de gris (normalisée).
import sharp from 'sharp';

export async function sharpnessScore(absPath) {
  const { data, info } = await sharp(absPath).resize(512, 512, { fit: 'fill' }).grayscale().raw().toBuffer({ resolveWithObject: true });
  const w = info.width, h = info.height;
  const lap = new Float64Array(w * h);
  let sum = 0, sum2 = 0, n = 0;
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const i = y * w + x;
      const v = 4 * data[i] - data[i - 1] - data[i + 1] - data[i - w] - data[i + w];
      sum += v; sum2 += v * v; n++;
    }
  }
  const mean = sum / n;
  const variance = sum2 / n - mean * mean;
  // normalisation douce : saturée vers 1 pour les images nettes de cette famille
  return Math.min(1, variance / 1800);
}

for (const p of process.argv.slice(2)) {
  console.log(p, (await sharpnessScore(p)).toFixed(3));
}
