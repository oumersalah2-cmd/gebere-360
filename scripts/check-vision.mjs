// Opt-in live check. Sends a repository crop photo via Gebere to Gemini.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const api = 'https://gebere360.pro.et/api/v1/crop-health';
const status = await fetch(api + '/status', { signal: AbortSignal.timeout(60000) });
assert.equal(status.status, 200, 'Could not reach the crop service');
const { data } = await status.json();
assert.equal(data.webDiagnosisStatus, 'configured', 'Check GEMINI_API_KEY on the active Azure revision');
const image = await readFile(new URL('../apps/web/public/images/crops/coffee.jpg', import.meta.url));
const response = await fetch(api + '/diagnose', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json', Origin: 'https://gebere360.pro.et' },
  body: JSON.stringify({ crop: 'Coffee', imageUrl: 'data:image/jpeg;base64,' + image.toString('base64') }),
  signal: AbortSignal.timeout(60000),
});
const body = await response.json();
if (response.status === 422 && ['VISION_REVIEW_REQUIRED', 'VISION_INCONCLUSIVE', 'VISION_RETAKE'].includes(body.error?.code)) {
  console.log('No diagnosis returned:', body.error.code, 'No expert review was requested.');
} else {
  assert.equal(response.status, 200, body.error?.code || 'Photo request failed');
  assert.equal(body.data.method, 'image');
  assert.equal(body.data.sourceAuthority, 'Gemini image analysis');
  assert.ok(body.data.diseaseName);
  console.log('Image assessment returned via Vercel and Azure. This does not validate diagnostic accuracy.');
}
