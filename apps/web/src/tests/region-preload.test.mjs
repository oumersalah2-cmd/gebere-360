import {it} from 'node:test';
import assert from 'node:assert/strict';
import {sharedRegions, guestReadiness} from '../lib/region-preload.ts';

it('shares startup work, expires after idle and recovers from failed loads', async t => {
  t.mock.timers.enable({apis:['Date'], now:1000});
  let calls = 0;
  const regions = sharedRegions(async () => {
    calls++;
    if (calls === 1) throw Error('offline');
    return calls === 2 ? [] : ['Oromia'];
  });
  await assert.rejects(regions(), /offline/);
  assert.deepEqual(await regions(), []);
  assert.equal(regions(), regions());
  assert.deepEqual(await regions(), ['Oromia']);
  await regions();
  assert.equal(calls, 3);
  t.mock.timers.tick(120001);
  await regions();
  assert.equal(calls, 4);
});

it('checks readiness once per active visit and never polls while idle', async t => {
  t.mock.timers.enable({apis:['Date'], now:1000});
  let calls = 0;
  const prepare = guestReadiness(async () => { calls++; return new Response(); });
  prepare();
  prepare();
  assert.equal(calls,1);
  await Promise.resolve();
  t.mock.timers.tick(300000);
  assert.equal(calls,1);
  prepare();
  assert.equal(calls,2);
});


it('deduplicates a pending readiness request and retries after a failure', async t => {
  t.mock.timers.enable({apis:['Date'], now:1000});
  let resolve;
  let calls = 0;
  const prepare = guestReadiness(() => {
    calls++;
    return new Promise(r => { resolve = r; });
  });
  prepare();
  t.mock.timers.tick(300000);
  prepare();
  assert.equal(calls, 1);
  resolve(new Response(null, {status:503}));
  await Promise.resolve();
  prepare();
  assert.equal(calls, 2);
  resolve(new Response());
  await Promise.resolve();
  prepare();
  assert.equal(calls, 2);
});
