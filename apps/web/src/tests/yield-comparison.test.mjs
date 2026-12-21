import { it } from 'node:test';
import assert from 'node:assert/strict';
import { yieldDifference } from '../lib/yield-comparison.ts';

it('uses the comparison group as the percentage baseline', () => {
  assert.deepEqual(yieldDifference(2450, 2000), { delta: 450, percent: 22.5 });
  assert.deepEqual(yieldDifference(1500, 2000), { delta: -500, percent: -25 });
});
it('distinguishes zero harvests from missing observations', () => {
  assert.equal(yieldDifference(null, 100), null);
  assert.equal(yieldDifference(100, null), null);
  assert.deepEqual(yieldDifference(100, 0), { delta: 100, percent: null });
  assert.deepEqual(yieldDifference(0, 100), { delta: -100, percent: -100 });
});
