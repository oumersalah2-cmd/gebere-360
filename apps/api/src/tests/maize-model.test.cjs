const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { assessMaize, prepareMaize } = require('../../dist/modules/crop-health/maize-classifier');

// The API Docker build supplies the pinned model. Local installs may omit it.
// These examples are regression fixtures, not an independent accuracy dataset.
test('pinned maize model accepts the clear rust fixture and does not label the two ambiguous fixtures incorrectly', {
  skip: !process.env.MAIZE_MODEL_PATH && 'MAIZE_MODEL_PATH is not configured',
}, async () => {
  await prepareMaize();
  for (const [name, expected, mustClassify] of [
    ['Common1.jpg', 'Common rust', true],
    ['Cercospora2.jpg', 'Gray leaf spot', false],
    ['Northern0.jpg', 'Northern corn leaf blight', false],
  ]) {
    const image = readFileSync(join(__dirname, '../../maize-references', name), 'base64');
    const result = await assessMaize('Maize', `data:image/jpeg;base64,${image}`);
    if (mustClassify || result) assert.equal(result?.diseaseName, expected, name);
    if (result) assert.equal(result.confidenceScore, null, name);
  }
});


test('a rejected local maize view requires staff review without a second paid provider call', {
  skip: !process.env.MAIZE_MODEL_PATH && 'MAIZE_MODEL_PATH is not configured',
}, async t => {
  const { GebereVisionAIEngine } = require('../../dist/modules/crop-health/gebere-vision.engine');
  const previous = { ...process.env };
  t.after(() => { process.env = previous; });
  process.env.NODE_ENV = 'development';
  process.env.GEMINI_API_KEY = 'mock-only';
  const provider = t.mock.method(global, 'fetch', async () => { throw Error('Provider must not be called'); });
  const image = readFileSync(join(__dirname, '../../maize-references/Northern0.jpg'), 'base64');
  await assert.rejects(GebereVisionAIEngine.analyzeCrop({ crop: 'Maize', imageUrl: `data:image/jpeg;base64,${image}` }), {code:'VISION_REVIEW_REQUIRED'});
  assert.equal(provider.mock.callCount(), 0);
});
