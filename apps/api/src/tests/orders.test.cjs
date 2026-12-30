const { it } = require('node:test');
const assert = require('node:assert/strict');
const request = require('supertest');
const { createApp } = require('../../dist/app');
const { summarize } = require('@gebere/shared');
const app = createApp();
const post = (data, role = 'admin') =>
  request(app)
    .post('/api/v1/planning')
    .set('Authorization', 'Bearer demo-token')
    .set('x-demo-role', role)
    .send(data);
const plan = {
  plotId: 'land-plot-1',
  year: 2028,
  season: 'Belg',
  crop: 'Barley',
  previous: 'Teff',
  region: 'Oromia',
  zone: 'Zone',
  woreda: 'District',
  kebele: '01',
  lines: [
    { kind: 'Seed', product: 'Test', kg: 8 },
    { kind: 'Seed', product: 'Test', kg: 3 },
  ],
  confirmed: true,
};
const stock = {
  ...plan,
  ...plan.lines[0],
  priorSales: 5,
  priorIntent: 10,
  stock: 10,
};
it('trains only on matching prior demand and excludes future years', () => {
  const rows = summarize(
    [{ ...plan, confirmed: false }],
    [2026, 2027, 2028, 2029].map((year) => ({
      ...stock,
      year,
      priorSales: year === 2029 ? 10 : 5,
    })),
  );
  const target = rows.find((row) => row.year === 2028);
  assert.equal(target.method, 'regression');
  assert.equal(target.forecast, 5.5);
});
it('deducts only once, rejects stale actions and notifies the owner', async () => {
  const saved = (await post({ action: 'save', plan }).expect(200)).body.data
    .plans[0];
  const decide = {
    action: 'decide',
    id: saved.id,
    revision: saved.revision,
    status: 'approved',
  };
  await post(decide, 'farmer').expect(403);
  await post({ ...decide, status: 'fulfilled' }).expect(400);
  const approved = (await post(decide).expect(200)).body.data.requests[0];
  await post({
    action: 'cancel',
    id: saved.id,
    revision: approved.revision,
  }).expect(400);
  const fulfill = {
    ...decide,
    status: 'fulfilled',
    receipt: {cooperative:'Test cooperative',reference:'TEST-01',total:110,date:'2024-03-10',lines:plan.lines},
    revision: approved.revision,
  };
  await post({ action: 'stock', stock }).expect(200);
  await post(fulfill).expect(400);
  await post({
    action: 'stock',
    expected: 10,
    stock: { ...stock, stock: 20 },
  }).expect(200);
  const result = (await post(fulfill).expect(200)).body.data;
  assert.equal(result.demand[0].stock, 9);
  assert.equal(result.demand[0].forecast, 0);
  await post(fulfill).expect(400);
  await post({ action: 'stock', expected: 20, stock }).expect(400);
  const notes = await request(app)
    .get('/api/v1/notifications')
    .set('Authorization', 'Bearer demo-token')
    .expect(200);
  assert.ok(
    notes.body.data.some((note) => note.title === 'Input request fulfilled'),
  );
});
