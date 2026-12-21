const { test } = require('node:test');
const assert = require('node:assert/strict');
const { GebereVisionAIEngine } = require('../../dist/modules/crop-health/gebere-vision.engine');

test('vision provider receives the uploaded bytes and missing confidence is not invented', async (t) => {
  const previous = { ...process.env };
  t.after(() => { process.env = previous; });
  process.env.NODE_ENV = 'development';
  delete process.env.MAIZE_MODEL_PATH;
  process.env.GEMINI_API_KEY = 'local-test-only';
  const bytes = '/9j/2Q==';
  const provider = t.mock.method(global, 'fetch', async (url, options) => {
    assert.equal(new URL(url).search, '');
    assert.equal(options.headers['x-goog-api-key'], 'local-test-only');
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
  provider.mock.mockImplementation(async () => Response.json({ candidates: [{ content: { parts: [
    { text: JSON.stringify({ status: 'inconclusive' }) },
  ] } }] }));
  await assert.rejects(GebereVisionAIEngine.analyzeCrop(input), { code: 'VISION_INCONCLUSIVE' });
  provider.mock.mockImplementation(async () => new Response(null, { status: 429 }));
  await assert.rejects(GebereVisionAIEngine.analyzeCrop(input), { code: 'VISION_QUOTA' });
  provider.mock.mockImplementation(async () => Response.json({ candidates: [] }));
  await assert.rejects(GebereVisionAIEngine.analyzeCrop(input), { code: 'VISION_UNAVAILABLE' });
});

test('maize differential is crop-specific and does not override an inconclusive image', async (t) => {
  const previous = { ...process.env };
  t.after(() => { process.env = previous; });
  delete process.env.MAIZE_MODEL_PATH;
  process.env.GEMINI_API_KEY = 'local-test-only';
  process.env.NODE_ENV = "development";
  const prompts = [];
  t.mock.method(global, 'fetch', async (_, options) => {
    const parts = JSON.parse(options.body).contents[0].parts;
    assert.equal(parts.at(-2).inlineData.data, '/9j/2Q==');
    assert.equal(parts.filter(part => part.inlineData).length, prompts.length < 2 ? 4 : 1);
    prompts.push(parts.at(-1).text);
    return Response.json({ candidates: [{ content: { parts: [{ text: '{"status":"inconclusive"}' }] } }] });
  });
  for (const crop of ['Maize', 'corn', 'Coffee']) {
    await assert.rejects(GebereVisionAIEngine.analyzeCrop({
      crop, imageUrl: 'data:image/jpeg;base64,/9j/2Q==',
    }), { code: 'VISION_INCONCLUSIVE' });
  }
  for (const prompt of prompts.slice(0, 2)) {
    assert.match(prompt, /tapering ends/);
    assert.match(prompt, /bounded by veins/);
    assert.match(prompt, /Puccinia sorghi/);
    assert.match(prompt, /type uncertain/);
    assert.match(prompt, /local curvature/);
    assert.match(prompt, /swelling middle/);
    assert.match(prompt, /pustule color, shape and spacing/);
    assert.match(prompt, /parenthetical glosses/);
  }
  assert.doesNotMatch(prompts[2], /Puccinia sorghi/);
});

test('photo submissions call the provider once, including on transient failures', async t => {
  const previous = { ...process.env };
  t.after(() => { process.env = previous; });
  process.env.NODE_ENV = 'development';
  delete process.env.MAIZE_MODEL_PATH;
  process.env.GEMINI_API_KEY = 'local-test-only';
  const input = { crop: 'Coffee', language: 'om', imageUrl: 'data:image/jpeg;base64,/9j/2Q==' };
  const success = () => Response.json({ candidates: [{ content: { parts: [
    { text: JSON.stringify({status:'healthy', diseaseName:'Healthy coffee', localizedName:'Buna fayyaa'}) },
  ] } }] });
  const requests = [];
  const provider = t.mock.method(global, 'fetch', async (_, options) => {
    requests.push(JSON.parse(options.body));
    return success();
  });
  const result = await GebereVisionAIEngine.analyzeCrop(input);
  assert.equal(result.localizedName, 'Buna fayyaa');
  assert.equal(requests.length, 1);
  assert.match(requests[0].contents[0].parts.at(-1).text, /Afaan Oromoo/);
  assert.deepEqual(requests[0].generationConfig.responseJsonSchema.required, ['status']);
  for (const failure of [
    () => new Response(null, { status: 503 }),
    () => new Response(null, { status: 403 }),
    () => Response.json({ candidates: [] }),
    () => { throw new DOMException('Timeout', 'TimeoutError'); },
  ]) {
    const before = provider.mock.callCount();
    provider.mock.mockImplementation(async () => failure());
    await assert.rejects(GebereVisionAIEngine.analyzeCrop(input), {code:'VISION_UNAVAILABLE'});
    assert.equal(provider.mock.callCount(), before + 1);
  }
});

test('maize screening rejects ambiguous, malformed and non-maize results', () => {
  const {chooseMaizeClass} = require('../../dist/modules/crop-health/maize-classifier');
  function batch(ids) {
    const logits = new Float32Array(38 * 6);
    ids.forEach((id, view) => { logits[view*38 + id] = 12; });
    return logits;
  }
  assert.equal(chooseMaizeClass(batch([7,7,7,7,7,7])), 7);
  assert.equal(chooseMaizeClass(batch([9,9,9,9,9,9])), 9);
  assert.equal(chooseMaizeClass(batch([7,9,7,9,7,9])), null);
  assert.equal(chooseMaizeClass(batch([2,2,2,2,2,2])), null);
  assert.equal(chooseMaizeClass(batch([9,7,9,7,9,9])), 9);
  // A large center vote is not sufficient when wider context disagrees.
  assert.equal(chooseMaizeClass(batch([7,7,7,7,9,9])), null);
  assert.equal(chooseMaizeClass(batch([7,7,7,7,7,9])), null);
  assert.equal(chooseMaizeClass(batch([9,7,7,7,7,9])), null);
  assert.equal(chooseMaizeClass(batch([10,10,10,10,10,10])), 10);
  assert.equal(chooseMaizeClass(batch([9,7,9,7,9,7])), null);
  assert.equal(chooseMaizeClass(batch([10,7,10,7,10,10])), null);
  assert.equal(chooseMaizeClass(new Float32Array(1)), null);
  assert.equal(chooseMaizeClass(new Float32Array(228).fill(NaN)), null);
});


test('photo diagnosis never invents a severity when the provider omits it', async t => {
  const previous = { ...process.env };
  t.after(() => { process.env = previous; });
  process.env.NODE_ENV = 'development';
  delete process.env.MAIZE_MODEL_PATH;
  process.env.GEMINI_API_KEY = 'local-test-only';
  const input = { crop: 'Coffee', imageUrl: 'data:image/jpeg;base64,/9j/2Q==' };
  let severity;
  t.mock.method(global, 'fetch', async () => Response.json({ candidates: [{ content: { parts: [{
    text: JSON.stringify({ status: 'disease_detected', diseaseName: 'Example disease', severity }),
  }] } }] }));
  assert.equal((await GebereVisionAIEngine.analyzeCrop(input)).severity, 'Not assessed');
  severity = 'None';
  assert.equal((await GebereVisionAIEngine.analyzeCrop(input)).severity, 'Not assessed');
  severity = 'High';
  assert.equal((await GebereVisionAIEngine.analyzeCrop(input)).severity, 'High');
});
