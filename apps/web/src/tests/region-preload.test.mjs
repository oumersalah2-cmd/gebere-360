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

import { readyForPhoto } from '../lib/region-preload.ts';
it('waits for one shared health check, retries only readiness once, then stops', async () => {
  const responses = [false, true];
  let calls = 0;
  const ready = guestReadiness(async () => ({ok: responses[calls++]}));
  const wait = async () => {};
  assert.deepEqual(await Promise.all([readyForPhoto(ready,wait),readyForPhoto(ready,wait)]),[true,true]);
  assert.equal(calls,2);
  const failed = guestReadiness(async () => {calls++;throw Error('offline');});
  assert.equal(await readyForPhoto(failed,wait),false);
  assert.equal(calls,4);
});

it('still times out on older phones without AbortSignal.timeout', async t => {
  const { requestDeadline } = await import('../lib/region-preload.ts');
  const original = Object.getOwnPropertyDescriptor(AbortSignal, 'timeout');
  t.after(() => Object.defineProperty(AbortSignal, 'timeout', original));
  Object.defineProperty(AbortSignal, 'timeout', {value: undefined, configurable:true});
  t.mock.timers.enable({apis:['setTimeout']});
  const signal = requestDeadline(15000);
  assert.equal(signal.aborted, false);
  t.mock.timers.tick(15000);
  assert.equal(signal.aborted, true);
});
