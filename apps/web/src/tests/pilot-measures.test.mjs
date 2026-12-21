import { it } from 'node:test';
import assert from 'node:assert/strict';
import { pilotRate } from '../lib/pilot-measures.ts';

it('distinguishes unanswered surveys from a reported unaffordable test', () => {
  assert.equal(pilotRate(0, 0), null);
  assert.deepEqual(pilotRate(0, 1), { percentage: 0, count: 0, total: 1 });
});
it('shows pilot percentages with their actual sample sizes', () => {
  assert.deepEqual(pilotRate(1, 1), { percentage: 100, count: 1, total: 1 });
  assert.deepEqual(pilotRate(2, 3), { percentage: 66.7, count: 2, total: 3 });
});
