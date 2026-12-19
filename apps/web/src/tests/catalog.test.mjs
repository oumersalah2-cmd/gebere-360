import { it } from 'node:test';
import assert from 'node:assert/strict';
import messages from '../lib/messages.json' with { type: 'json' };

it('provides both languages for each display message', () => {
  for (const [key, pair] of Object.entries(messages)) {
    assert.equal(pair.length, 2, key);
    assert.ok(pair.every(text => text.trim()), key);
    assert.match(pair[0], /[A-Za-z]/, key);
    assert.match(pair[1], /[ሀ-፿]/, key);
  }
});
it('covers the photo workflow and all severity levels', () => {
  for (const key of ['Maize', 'Crop assessment', 'Photo analysis', 'Recommended next steps',
    'Common rust', 'Gray leaf spot', 'None', 'Low', 'Moderate', 'High', 'Critical']) {
    assert.ok(messages[key], key);
  }
});
