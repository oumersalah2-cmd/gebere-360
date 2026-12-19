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

import { plainJpeg } from '../lib/photo.ts';
it('only preserves small JPEGs without extra metadata', () => {
  const jpeg = (extra = '', tail = '') => 'data:image/jpeg;base64,' +
    btoa('\xff\xd8\xff\xe0\x00\x10JFIF\x00' + extra + '\xff\xd9' + tail);
  assert.ok(plainJpeg(jpeg()));
  assert.ok(!plainJpeg(jpeg('\xff\xe1Exif')));
  assert.ok(!plainJpeg(jpeg('\xff\xfecomment')));
  assert.ok(!plainJpeg(jpeg('', 'trailing')));
  assert.ok(!plainJpeg('data:image/png;base64,abc'));
});

import { diagnosisText } from '../lib/diagnosis-text.ts';
it('translates embedded maize aliases while preserving uncertainty and scientific names', () => {
  const sample = 'Gray Leaf Spot, common rust (Puccinia sorghi), Northern corn leaf blight, Maize rust (type uncertain)';
  assert.equal(diagnosisText(sample, 'en'), sample);
  for (const lang of ['am','om']) {
    const output = diagnosisText(sample, lang);
    assert.doesNotMatch(output, /spot|rust|blight|uncertain/i);
    assert.match(output, /Puccinia sorghi/);
    assert.match(output, lang === 'om' ? /hin mirkanoofne/ : /አልተረጋገጠም/);
  }
});

it('translates crop calendar and growth information', () => {
  for (const key of ['8–9 months', 'Harvest & Processing', 'Grain Filling', 'Flowering Stage',
    '3–4.5 months', 'Vegetative Growth', 'Stem Elongation', 'Farming Activities', 'Rising']) {
    assert.ok(messages[key], key);
  }
});
