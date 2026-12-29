const { it } = require('node:test');
const assert = require('node:assert/strict');
const request = require('supertest');
const app = require('../../dist/app').createApp();
const path = '/api/v1/planning/labs';
const run = async (
  body,
  role = 'admin',
  status = 200,
  token = 'demo-token',
) => {
  const r = await (
    body ? request(app).post(path).send(body) : request(app).get(path)
  )
    .set('Authorization', 'Bearer ' + token)
    .set('x-demo-role', role);
  assert.equal(r.status, status, JSON.stringify(r.body.error));
  return r.body.data;
};
it('guards lab prices, sample custody, results, subsidies and revisions', async () => {
  await request(app).get(path).expect(401);
  const offer = {
    name: 'QA',
    panel: 'full',
    contact: 'QA',
    location: 'QA',
    testing: 100,
    collection: 10,
    transport: 20,
    subsidy: 80,
    sponsor: 'coop',
    days: 3,
  };
  await run({ action: 'publish', offer }, 'farmer', 403);
  await run(
    { action: 'publish', offer: { ...offer, subsidy: 131 } },
    'admin',
    400,
  );
  const labId = (await run({ action: 'publish', offer })).labs[0].id;
  const req = {
    action: 'request',
    labId,
    plotId: 'land-plot-1',
    affordable: 'yes',
  };
  await run(req, 'farmer', 404, 'demo-user-other');
  let s = (await run(req, 'farmer')).samples[0];
  await run(req, 'farmer', 400);
  assert.equal(
    (await run(null, 'farmer', 200, 'demo-user-other')).samples.length,
    0,
  );
  const step = (stage) => ({
    action: 'advance',
    id: s.id,
    version: s.version,
    stage,
    note: 'Composite 0–20 cm',
  });
  await run(step('received'), 'admin', 400);
  await run(step('collected'), 'farmer', 403);
  const old = step('collected');
  for (const stage of ['collected', 'transit', 'received', 'analysis'])
    s = (await run(step(stage))).samples[0];
  await run(old, 'admin', 400);
  await run(step('reported'), 'admin', 400);
  s = (
    await run({
      ...step('reported'),
      result: {
        type: 'clay',
        ph: 6,
        organic: 2,
        nitrogen: '2%',
        phosphorus: '5 ppm',
        potassium: '20 ppm',
      },
    })
  ).samples[0];
  assert.equal((await run(null, 'farmer')).samples[0].data.result, undefined);
  s = (await run(step('verified'))).samples[0];
  assert.equal(s.data.result.cost, 50);
  assert.equal(s.data.events.length, 7);
  await run(step('rejected'), 'admin', 400);
  s = (await run(req, 'farmer')).samples[0];
  await run(step('cancelled'), 'farmer');
  await run({ action: 'pause', id: labId, active: false });
  await run(req, 'farmer', 400);
});
