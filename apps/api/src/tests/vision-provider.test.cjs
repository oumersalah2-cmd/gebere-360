const { test } = require('node:test');
const assert = require('node:assert/strict');
const { GebereVisionAIEngine } = require('../../dist/modules/crop-health/gebere-vision.engine');

const sharp = require('sharp');
const {readFileSync} = require('node:fs');
const sample = readFileSync(require('node:path').join(__dirname,'../../maize-references/Common1.jpg'));
const jpeg = 'data:image/jpeg;base64,'+sample.toString('base64');
const clear = {reviewRequired:false, clearPhoto:true, cropMatches:true, status:'healthy', pattern:'no_visible_signs'};

test('provider receives a resized metadata-free photo without private context or a made-up confidence score', async (t) => {
  const previous = { ...process.env };
  t.after(() => { process.env = previous; });
  process.env.NODE_ENV = 'development';
  delete process.env.MAIZE_MODEL_PATH;
  process.env.GEMINI_API_KEY = 'local-test-only';
  const bytes = (await sharp(sample).withMetadata().jpeg().toBuffer()).toString('base64');
  const provider = t.mock.method(global, 'fetch', async (url, options) => {
    assert.equal(new URL(url).search, '');
    assert.equal(options.headers['x-goog-api-key'], 'local-test-only');
    const [image] = JSON.parse(options.body).contents[0].parts;
    assert.equal(image.inlineData.mimeType,'image/jpeg');
    assert.notEqual(image.inlineData.data,bytes);
    assert.equal((await sharp(Buffer.from(image.inlineData.data,'base64')).metadata()).exif,undefined);
    assert.doesNotMatch(options.body,/PrivatePlace|PrivateName/);
    const text = JSON.stringify(clear);
    return Response.json({ candidates: [{ content: { parts: [{ text }] } }] });
  });
  const input = { crop: 'Coffee', region:'PrivatePlace', observedSymptoms:'PrivateName', imageUrl: 'data:image/jpeg;base64,' + bytes };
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
    assert.equal(parts.at(-2).inlineData.mimeType, 'image/jpeg');
    assert.equal(parts.filter(part => part.inlineData).length, prompts.length < 2 ? 4 : 1);
    prompts.push(parts.at(-1).text);
    return Response.json({ candidates: [{ content: { parts: [{ text: '{"status":"inconclusive"}' }] } }] });
  });
  for (const crop of ['Maize', 'corn', 'Coffee']) {
    await assert.rejects(GebereVisionAIEngine.analyzeCrop({
      crop, imageUrl: jpeg,
    }), { code: 'VISION_INCONCLUSIVE' });
  }
  for (const prompt of prompts.slice(0, 2)) {
    assert.match(prompt, /tapering ends/);
    assert.match(prompt, /bounded by veins/);
    assert.match(prompt, /Puccinia sorghi/);
    assert.match(prompt, /choose uncertain and require review/);
    assert.doesNotMatch(prompt, /diagnosticIndicators|observedSymptoms/);
    assert.match(prompt, /local curvature/);
    assert.match(prompt, /swelling middle/);
    assert.match(prompt, /pustule color, shape and spacing/);
    assert.match(prompt, /Never provide treatments/);
  }
  assert.doesNotMatch(prompts[2], /Puccinia sorghi/);
});

test('photo submissions call the provider once, including on transient failures', async t => {
  const previous = { ...process.env };
  t.after(() => { process.env = previous; });
  process.env.NODE_ENV = 'development';
  delete process.env.MAIZE_MODEL_PATH;
  process.env.GEMINI_API_KEY = 'local-test-only';
  const input = { crop: 'Coffee', language: 'om', imageUrl: jpeg };
  const success = () => Response.json({ candidates: [{ content: { parts: [
    { text: JSON.stringify(clear) },
  ] } }] });
  const requests = [];
  const provider = t.mock.method(global, 'fetch', async (_, options) => {
    requests.push(JSON.parse(options.body));
    return success();
  });
  const result = await GebereVisionAIEngine.analyzeCrop(input);
  assert.match(result.approvedManagementAdvice[0], /Baala/);
  assert.equal(requests.length, 1);
  assert.doesNotMatch(requests[0].contents[0].parts.at(-1).text, /Oromia|Jimma/);
  assert.deepEqual(requests[0].generationConfig.responseJsonSchema.required, ['status', 'reviewRequired', 'cropMatches', 'clearPhoto', 'pattern']);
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


test('only a clear compatible pattern can produce an assessment, never generated treatment text or a score', async t => {
  const previous = { ...process.env };
  t.after(() => { process.env = previous; });
  process.env.NODE_ENV = 'development';
  process.env.GEMINI_API_KEY = 'local-test-only';
  const input = { crop: 'Coffee', imageUrl: jpeg };
  let prediction = {...clear, status:'disease_detected', pattern:'orange_powder_under_leaf'};
  t.mock.method(global, 'fetch', async () => Response.json({candidates:[{content:{parts:[{text:JSON.stringify(prediction)}]}}]}));
  const result = await GebereVisionAIEngine.analyzeCrop(input);
  assert.equal(result.severity, 'Not assessed');
  assert.equal(result.confidenceScore, null);
  assert.match(result.diseaseName, /Coffee Leaf Rust/);
  assert.deepEqual(result.organicTreatments, []);
  for(const change of [{status:'disease_detected'}, {cropMatches:false}, {clearPhoto:false},
    {reviewRequired:true}, {status:'disease_detected', pattern:'tapered_spindles'},
    {approvedManagementAdvice:['spray now']}, {confidenceScore:99}, {pattern:'unknown'}]) {
    prediction = {...clear,...change};
    await assert.rejects(GebereVisionAIEngine.analyzeCrop(input), {code:'VISION_INCONCLUSIVE'});
  }
  for(const status of ['not_crop', 'unclear_photo']) {
    prediction = {...clear, status};
    await assert.rejects(GebereVisionAIEngine.analyzeCrop(input), {code:'VISION_RETAKE'});
  }
});

test('text reference rejects single words, negatives and mixed signs, and handles every built-in example',async()=>{
  for(const observedSymptoms of ['healthy', 'rust', 'stem', 'no orange spots under leaves', 'Jala baalaa tuqaan burtukaanaa hin jiru',
    'Orange spots under leaves and red powder on stems', 'berries', '   ']) {
    await assert.rejects(GebereVisionAIEngine.analyzeCrop({crop:'Coffee', observedSymptoms}), {code:'BAD_REQUEST'});
  }
  for(const [crop,observedSymptoms] of [
    ['Coffee','Orange powdery spots under leaves and yellow patches above'],
    ['Wheat','Long reddish spots on the stem that rub off like powder'],
    ['Teff','Tiny raised rust-colored spots on the leaves'],
    ['Barley','Brown streaks on leaves that cross like a net'],
    ['Coffee','Green leaves with no yellow marks or raised spots'],
    ['Maize','Gray rectangular spots between the leaf veins'],
    ['Maize','Tuqaalee daalacha rog afur qaban sararoota baalaa gidduu'],
    ['Coffee','Clean glossy dark green leaves, no chlorosis or pustules'],
  ]) {
    const result=await GebereVisionAIEngine.analyzeCrop({crop,observedSymptoms});
    assert.equal(result.severity, 'Not assessed');
    assert.deepEqual(result.organicTreatments, []);
    assert.doesNotMatch(JSON.stringify(result), /incinerate|oxychloride|fungicide|urea|quarantine/i);
  }
});

test('severely blurred, dark, undersized, corrupt and disguised photos never reach a provider',async t=>{
  const prior={...process.env};t.after(()=>{process.env=prior;});
  process.env.NODE_ENV='development';process.env.GEMINI_API_KEY='mock-only';
  const provider=t.mock.method(global,'fetch',async()=>{throw Error('Unexpected request');});
  const encode=async image=>'data:image/jpeg;base64,'+(await image.jpeg().toBuffer()).toString('base64');
  for(const imageUrl of [await encode(sharp(sample).blur(7)), await encode(sharp(sample).resize(70)),
    await encode(sharp({create:{width:256,height:256,channels:3,background:'black'}}))]) {
    await assert.rejects(GebereVisionAIEngine.analyzeCrop({crop:'Coffee',imageUrl}),{code:'VISION_RETAKE'});
  }
  for(const imageUrl of ['data:image/jpeg;base64,/9j/2Q==',jpeg.replace('image/jpeg','image/png')]) {
    await assert.rejects(GebereVisionAIEngine.analyzeCrop({crop:'Coffee',imageUrl}),{code:'BAD_REQUEST'});
  }
  assert.equal(provider.mock.callCount(),0);
});

test('a map with sharp outlines must not produce a maize diagnosis', async (t) => {
  const provider = t.mock.method(global, 'fetch', async () => { throw Error('Unexpected request'); });
  const map = require('node:path').join(__dirname, '../../../web/public/ethiosis/overview.png');
  for (const size of [400, 800]) {
    const graphic = await sharp(map).resize(size).jpeg().toBuffer();
    const imageUrl = 'data:image/jpeg;base64,' + graphic.toString('base64');
    await assert.rejects(GebereVisionAIEngine.analyzeCrop({crop: 'Maize', imageUrl}), {code:'VISION_RETAKE'});
  }
  assert.equal(provider.mock.callCount(), 0);
});
