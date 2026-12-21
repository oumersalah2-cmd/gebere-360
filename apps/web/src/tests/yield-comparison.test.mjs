import { it } from 'node:test';
import assert from 'node:assert/strict';
import { yieldDifference, yieldWidths } from '../lib/yield-comparison.ts';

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

it('uses a common zero baseline and preserves absent and zero yields', () => {
  assert.deepEqual(yieldWidths(2450, 2000), { advised: 100, control: 2000 / 2450 * 100 });
  assert.deepEqual(yieldWidths(50, 100), { advised: 50, control: 100 });
  assert.deepEqual(yieldWidths(0, 0), { advised: 0, control: 0 });
  assert.deepEqual(yieldWidths(null, 100), { advised: null, control: 100 });
});
