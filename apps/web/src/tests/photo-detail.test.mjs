import {it} from 'node:test';
import assert from 'node:assert/strict';
import {needsLeafRetake} from '../lib/photo.ts';
import sharp from 'sharp';
import {fileURLToPath} from 'node:url';

it('requests a retake for graphics but accepts the reference crop photos', async t => {
  const sample = new URL('../../public/', import.meta.url);
  const pixels = { getImageData: () => pixels, fillRect(){}, drawImage(){} };
  t.mock.method(globalThis, 'fetch', () => { throw Error('Unexpected upload'); });
  const before = globalThis.document;
  globalThis.document = {createElement: () => ({getContext: () => pixels})};
  t.after(() => {
    if (before === undefined) delete globalThis.document;
    else globalThis.document = before;
  });
  for (const [file, expected] of [['ethiosis/overview.png',true],['images/crops/coffee.jpg',false],
    ['images/crops/wheat.jpg',false],['images/crops/teff.jpg',false],['images/crops/barley.jpg',false]]) {
    const {data,info} = await sharp(fileURLToPath(new URL(file,sample)))
      .resize(256,256,{fit:'inside'}).flatten({background:'white'}).ensureAlpha().raw().toBuffer({resolveWithObject:true});
    pixels.data = data;
    assert.equal(needsLeafRetake(info), expected, file);
  }
});
