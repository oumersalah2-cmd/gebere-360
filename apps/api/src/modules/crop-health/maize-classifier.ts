import { randomUUID } from 'node:crypto';
import type { DiagnosisResult } from '@gebere/shared';
import type { InferenceSession } from 'onnxruntime-node';

// IDs from the pinned PlantVillage MobileNetV2 export. Compare all 38 classes
// before accepting a maize result. Never force a non-maize prediction into one.
const classes: Record<number, [string, string, string]> = {
  7: ['Gray leaf spot', 'Cercospora spp.', 'Check for rectangular spots with straight edges between veins.'],
  8: ['Common rust', 'Puccinia sorghi', 'Check both leaf surfaces for scattered cinnamon-brown pustules.'],
  9: ['Northern corn leaf blight', 'Exserohilum turcicum', 'Check for long lesions that widen in the middle and taper at both ends.'],
  10: ['Healthy Maize Stand', 'Zea mays', 'Inspect other leaves for spots, pustules or wilting.'],
};
let model: Promise<InferenceSession> | undefined;
const size = 224;
const plane = size * size;

export function chooseMaizeClass(scores: Float32Array) {
  if (scores.length !== 4 * 38) return null;
  const means = new Float64Array(38);
  for (let view = 0; view < 4; view++) {
    const row = scores.subarray(view * 38, (view + 1) * 38);
    const max = Math.max(...row);
    const total = row.reduce((sum, score) => sum + Math.exp(score - max), 0);
    if (!Number.isFinite(total)) return null;
    row.forEach((score, i) => { means[i] += Math.exp(score - max) / total / 4; });
  }
  const best = means.indexOf(Math.max(...means));
  // Screening threshold, not a calibrated probability or disease severity.
  return means[best] >= 0.65 && classes[best] ? best : null;
}

export async function assessMaize(crop: string, url: string): Promise<DiagnosisResult | null> {
  const path = process.env.MAIZE_MODEL_PATH;
  if (!path || !/^(maize|corn)\b/i.test(crop.trim())) return null;
  const match = /^data:image\/(?:jpeg|png|webp);base64,(.+)$/.exec(url);
  if (!match) return null;
  const sharp = (await import('sharp')).default;
  const input = sharp(Buffer.from(match[1], 'base64'), {limitInputPixels: 16_000_000});
  const meta = await input.metadata();
  if (Math.min(meta.width || 0, meta.height || 0) < 128 || (meta.pages || 1) > 1) return null;
  const rgb = await input.rotate().resize(256, 256, {fit: 'cover'})
    .extract({left: 16, top: 16, width: size, height: size})
    .removeAlpha().toColourspace('srgb').raw().toBuffer();
  let green = 0, min = 255, max = 0;
  const data = new Float32Array(4 * 3 * plane);
  // Four orientations of a single center crop, in one inference batch.
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const i = y * size + x;
      const g = rgb[3 * i + 1];
      if (g > rgb[3*i] + 5 && g > rgb[3*i + 2] + 5) green++;
      min = Math.min(min, g);
      max = Math.max(max, g);
      const j = x * size + size - 1 - y;
      for (let c = 0; c < 3; c++) {
        const value = rgb[3*i+c] / 127.5 - 1;
        data[c*plane + i] = value;
        data[(3+c)*plane + j] = value;
        data[(6+c)*plane + plane-1-i] = value;
        data[(9+c)*plane + plane-1-j] = value;
      }
    }
  }
  if (green < plane * 0.08 || max - min < 40) return null;
  const ort = await import('onnxruntime-node');
  model ??= ort.InferenceSession.create(path, {intraOpNumThreads: 1, interOpNumThreads: 1});
  const result = await (await model).run({pixel_values: new ort.Tensor('float32', data, [4,3,size,size])});
  const id = chooseMaizeClass(result.logits.data as Float32Array);
  if (id === null) return null;
  const [diseaseName, scientificName, indicator] = classes[id];
  const healthy = id === 10;
  return {
    id: randomUUID(), timestamp: new Date().toISOString(), crop, diseaseName, scientificName,
    status: healthy ? 'healthy' : 'disease_detected', confidenceScore: null, method: 'image',
    severity: healthy ? 'None' : 'Not assessed', observedSymptoms: [],
    diagnosticIndicators: [indicator],
    approvedManagementAdvice: [healthy ? 'Monitor the crop and check any new symptoms.' :
      'Inspect nearby plants and confirm with a local agronomist before treatment.'],
    organicTreatments: [], extensionOfficeEscalationRecommended: !healthy,
    sourceAuthority: 'PlantVillage MobileNetV2',
  };
}
