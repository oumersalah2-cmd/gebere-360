import {it} from 'node:test';
import assert from 'node:assert/strict';
import {sharedRegions} from '../lib/region-preload.ts';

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
