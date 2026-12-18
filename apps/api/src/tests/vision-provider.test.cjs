const { test } = require('node:test');
const assert = require('node:assert/strict');
const { GebereVisionAIEngine } = require('../../dist/modules/crop-health/gebere-vision.engine');

test('vision provider receives the uploaded bytes and missing confidence is not invented', async (t) => {
  const previous = { ...process.env };
  t.after(() => { process.env = previous; });
  process.env.NODE_ENV = 'development';
  process.env.GEMINI_API_KEY = 'local-test-only';
  const bytes = '/9j/2Q==';
  const provider = t.mock.method(global, 'fetch', async (_url, options) => {
    const [image] = JSON.parse(options.body).contents[0].parts;
    assert.deepEqual(image.inlineData, { mimeType: 'image/jpeg', data: bytes });
    const text = JSON.stringify({ status: 'healthy', diseaseName: 'Example only' });
    return Response.json({ candidates: [{ content: { parts: [{ text }] } }] });
  });
  const input = { crop: 'Coffee', imageUrl: 'data:image/jpeg;base64,' + bytes };
  const result = await GebereVisionAIEngine.analyzeCrop(input);
  assert.equal(result.method, 'image');
  assert.equal(result.confidenceScore, null);
  assert.equal(provider.mock.callCount(), 1);
  provider.mock.mockImplementation(async () => Response.json({ candidates: [] }));
  await assert.rejects(GebereVisionAIEngine.analyzeCrop(input), { code: 'VISION_UNAVAILABLE' });
});
