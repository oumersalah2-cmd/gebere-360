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
  const confirmed = (await post({ ...save, revision: reviewed.revision }, 'admin').expect(200)).body
    .data;
  assert.ok(confirmed.plans[0].review);
  assert.equal(confirmed.demand[0].forecast, 100);
  assert.equal(confirmed.demand[0].intent, 0);
  plan.soil.ph = 5;
  const updated = (await post({ ...save, revision: confirmed.plans[0].revision }).expect(200)).body
    .data.plans[0];
  assert.equal(updated.review, undefined);
  const canceled = await post({ action: 'cancel', id, revision: updated.revision }, 'admin').expect(
    200,
  );
  assert.equal(canceled.body.data.demand[0].forecast, 0);
});

it('links a lab sample to advice, one counter sale and a comparable harvest', async () => {
  const base = {
    year: 2024,
    season: 'Belg',
    region: 'Oromia',
    zone: 'Jimma',
    woreda: 'Test',
    kebele: '01',
    crop: 'Maize',
    previous: 'Teff',
    confirmed: false,
    lines: [],
  };
  const plan = {
    ...base,
    plotId: 'land-plot-1',
    soil: {
      type: 'Clay',
      source: 'Test lab',
      sampleId: 'QA1',
      cost: 90,
      affordable: 'yes',
      date: '2024-02-01',
      ph: 5,
      organic: 2,
      nitrogen: 'low',
      phosphorus: 'low',
      potassium: 'low',
    },
  };
  const saved = (await post({ action: 'save', plan }).expect(200)).body.data.plans.find(
    (p) => p.plotId === plan.plotId,
  );
  const { id, revision } = saved;
  const item = { kind: 'Fertilizer', product: 'Test blend', rate: 10, price: 40 };
  const review = {
    id,
    revision,
    expert: 'QA',
    reference: 'Test',
    health: 'Test only',
    suitable: 'Test',
    timing: 'Test',
    items: [item],
  };
  await post({ action: 'review', review }).expect(403);
  const reviewed = (
    await post({ action: 'review', review }, 'admin').expect(200)
  ).body.data.plans.find((p) => p.id === id);
  const lines = [{ ...item, kg: 35 }];
  const order = (
    await post({
      action: 'save',
      revision: reviewed.revision,
      plan: { ...plan, lines, confirmed: true },
    }).expect(200)
  ).body.data.plans.find((p) => p.id === id);
  assert.ok(order.review);
  const approve = { action: 'decide', id, revision: order.revision, status: 'approved' };
  await post(approve).expect(403);
  const approved = (await post(approve, 'admin').expect(200)).body.data.requests.find(
    (p) => p.id === id,
  );
  const sale = { ...approve, status: 'fulfilled', revision: approved.revision };
  await post(sale, 'admin').expect(400);
  sale.receipt = { cooperative: 'Test', reference: 'R1', total: 1400, date: '2024-03-01', lines: [{ ...lines[0], kg: 30 }] };
  await post(sale, 'admin').expect(400);
  await post(
    { action: 'stock', stock: { ...base, ...item, stock: 80, priorIntent: 0, priorSales: 0 } },
    'admin',
  ).expect(200);
  const result = (await post(sale, 'admin').expect(200)).body.data;
  await post(sale, 'admin').expect(400);
  assert.equal(result.demand.find((d) => d.product === item.product).stock, 50);
  assert.equal(result.pilot.matched, 0);
  assert.equal(result.pilot.meanCost, 90);
  assert.equal(result.pilot.affordable, 1);
  const harvest = {
    action: 'harvest',
    id,
    revision: result.requests.find((p) => p.id === id).revision,
    harvest: { date: '2024-09-01', kg: 7000, group: 'advised' },
  };
  await post(harvest, 'farmer', 'demo-user-other').expect(404);
  await post({ ...harvest, harvest: { ...harvest.harvest, group: 'control' } }).expect(400);
  await post(harvest).expect(200);
  await post(harvest).expect(400);
  const comparison = (
    await post({
      action: 'save',
      plan: { ...base, plotId: 'land-plot-2', observation: true },
    }).expect(200)
  ).body.data.plans.find((p) => p.observation);
  const report = (
    await post(
      {
        action: 'harvest',
        id: comparison.id,
        revision: comparison.revision,
        harvest: { date: '2024-09-01', kg: 0, group: 'control' },
      },
      'admin',
    ).expect(200)
  ).body.data.pilot;
  assert.equal(report.yields[0].advised, 2000);
  assert.equal(report.yields[0].control, 0);
});

it('distinguishes missing lime, split bags and unreviewed sales', () => {
  const { pilotReport, matchesAdvice } = require('@gebere/shared');
  const lime = { kind: 'Lime', product: 'Test lime' };
  const plan = {
    area: 2,
    receipt: { lines: [{ ...lime, kg: 10 }] },
    lines: [
      { ...lime, kg: 3 },
      { ...lime, kg: 7 },
    ],
    review: { items: [{ ...lime, rate: 5 }] },
  };
  assert.equal(matchesAdvice(plan), true);
  const wrong = { ...plan, receipt: { lines: [{ ...lime, kind: 'Fertilizer', kg: 10 }] } };
  assert.equal(matchesAdvice(wrong, wrong.receipt.lines), false);
  const report = pilotReport([plan, wrong, { ...plan, review: undefined }, { ...plan, receipt: {} }]);
  assert.equal(report.receipts, 4);
  assert.equal(report.unitemized, 1);
  assert.equal(report.compared, 2);
  assert.equal(report.limeRecommended, 2);
  assert.equal(report.limeMatched, 1);
  assert.equal(report.meanCost, null);
});
