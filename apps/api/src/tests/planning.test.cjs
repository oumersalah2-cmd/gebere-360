const { it } = require('node:test');
const assert = require('node:assert/strict');
const request = require('supertest');
const { createApp } = require('../../dist/app');
const app = createApp();
const post = (body, role = 'farmer', token = 'demo-token') =>
  request(app)
    .post('/api/v1/planning')
    .set('Authorization', 'Bearer ' + token)
    .set('x-demo-role', role)
    .send(body);
it('protects plot plans, converts intent once and invalidates obsolete advice', async () => {
  const plan = {
    plotId: 'land-plot-1',
    year: 2027,
    season: 'Meher',
    region: 'Oromia',
    zone: 'East',
    woreda: 'Ada',
    kebele: '01',
    crop: 'Wheat',
    previous: 'Teff',
    confirmed: false,
    lines: [{ kind: 'Seed', product: 'Example', kg: 100 }],
    soil: {
      type: 'Clay',
      date: '2025-01-01',
      ph: 6,
      organic: 2,
      nitrogen: 'low',
      phosphorus: 'medium',
      potassium: 'low',
      source: 'Test lab',
    },
  };
  const save = { action: 'save', plan };
  await post(save, 'farmer', 'demo-user-other').expect(404);
  await post({
    ...save,
    plan: { ...plan, soil: { ...plan.soil, ph: 18 } },
  }).expect(400);
  const first = (await post(save).expect(200)).body.data;
  assert.equal(first.demand, undefined);
  const { id, revision } = first.plans[0];
  const stock = {
    action: 'stock',
    stock: {
      ...plan,
      ...plan.lines[0],
      stock: 30,
      priorIntent: 200,
      priorSales: 100,
    },
  };
  await post(stock).expect(403);
  const report = (await post(stock, 'admin').expect(200)).body.data.demand[0];
  assert.equal(report.forecast, 50);
  assert.equal(report.soil, undefined);
  const review = {
    action: 'review',
    review: {
      id,
      revision,
      expert: 'Test',
      reference: 'lab',
      health: 'test',
      suitable: 'Wheat',
      timing: 'Test',
      items: [{ kind: 'Seed', product: 'Example', rate: 5, price: 10 }],
    },
  };
  await post(review, 'agronomist').expect(403);
  const reviewed = (await post(review, 'admin').expect(200)).body.data.plans[0];
  await post({ ...save, revision }).expect(400);
  plan.confirmed = true;
  const confirmed = (
    await post({ ...save, revision: reviewed.revision }, 'admin').expect(200)
  ).body.data;
  assert.ok(confirmed.plans[0].review);
  assert.equal(confirmed.demand[0].forecast, 100);
  assert.equal(confirmed.demand[0].intent, 0);
  plan.soil.ph = 5;
  const updated = (
    await post({ ...save, revision: confirmed.plans[0].revision }).expect(200)
  ).body.data.plans[0];
  assert.equal(updated.review, undefined);
  const canceled = await post(
    { action: 'cancel', id, revision: updated.revision },
    'admin',
  ).expect(200);
  assert.equal(canceled.body.data.demand[0].forecast, 0);
});
