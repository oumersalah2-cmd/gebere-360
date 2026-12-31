import assert from 'node:assert/strict';
import { it } from 'node:test';
import { createDiagnosisRequestTracker, diagnosisSessionScope, mergeRecentChecks } from '../lib/diagnosis-flow.ts';

const token = (sub, jti, exp) => `header.${Buffer.from(JSON.stringify({sub,jti,exp})).toString('base64url')}.signature`;

it('preserves the current login on token rotation but isolates other sessions and guests', () => {
  assert.equal(diagnosisSessionScope(token('a','session-a',100)), diagnosisSessionScope(token('a','session-a',200)));
  assert.notEqual(diagnosisSessionScope(token('a','session-a',100)), diagnosisSessionScope(token('a','session-b',100)));
  assert.notEqual(diagnosisSessionScope(token('a','session-a',100)), diagnosisSessionScope(token('b','session-a',100)));
  assert.notEqual(diagnosisSessionScope(token('a','session-a',100)), diagnosisSessionScope(null));
  assert.notEqual(diagnosisSessionScope('demo-user-a'), diagnosisSessionScope('demo-user-b'));
  assert.equal(diagnosisSessionScope('malformed'), 'invalid-session');
});

it('keeps a new result and fills late history without duplicate checks or losing the local thumbnail', () => {
  const local = {id:'new', region:'Oromia', imageUrl:'local-thumbnail'};
  const saved = [{id:'new', imageUrl:null}, {id:'previous'}, {id:'older'}];
  assert.deepEqual(mergeRecentChecks([local], saved), [local, saved[1], saved[2]]);
  assert.deepEqual(mergeRecentChecks([local], saved, 2), [local, saved[1]]);
  assert.deepEqual(mergeRecentChecks([], saved), saved);
});


it('discards older guidance after a new assessment, edits or logout', () => {
  const tracker = createDiagnosisRequestTracker();
  const first = tracker.start();
  assert.equal(tracker.isCurrent(first), true);
  const second = tracker.start();
  assert.equal(tracker.isCurrent(first), false);
  assert.equal(tracker.isCurrent(second), true);
  tracker.invalidate();
  assert.equal(tracker.isCurrent(second), false);
});

import { maizeLookalikes } from '../lib/diagnosis-text.ts';
it('presents confusing maize leaf photos as alternatives in all three languages', () => {
  const results = new Set();
  for (const lang of ['en', 'am', 'om']) {
    const unclear = maizeLookalikes('Maize', 'Gray leaf spot', lang);
    assert.ok(unclear);
    assert.equal(unclear, maizeLookalikes('Maize', 'Northern corn leaf blight', lang));
    assert.equal(unclear, maizeLookalikes('maize', 'Grey leaf spot of maize', lang));
    assert.equal(maizeLookalikes('Coffee', 'Gray leaf spot', lang), null);
    assert.equal(maizeLookalikes('Maize', 'Common rust', lang), null);
    assert.equal(maizeLookalikes('Maize', 'Healthy Maize Stand', lang), null);
    results.add(unclear);
  }
  assert.equal(results.size, 3);
});
