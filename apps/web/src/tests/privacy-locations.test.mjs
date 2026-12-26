import assert from 'node:assert/strict';
import { it } from 'node:test';
import { privatePage, afterLogin } from '../lib/private-pages.ts';
import { ALL_ETHIOPIA_LOCATIONS as areas, ETHIOPIA_REGIONS_CATALOGUE as regions } from '../../../../packages/shared/src/locations.ts';

it('protects personal routes and only returns to known internal destinations', () => {
  for (const path of ['dashboard','farms','expenses','finance','profile','planning','admin/diagnosis-reviews']) {
    assert.ok(privatePage('/'+path));
    assert.ok(privatePage('/'+path+'/details'));
    assert.equal(afterLogin(path),'/'+path);
  }
  for (const path of ['/soil','/gebere-vision-ai','/auth/login','/land-calculator']) assert.equal(privatePage(path),false);
  for (const path of ['//example.com','../dashboard','https://example.com',null]) assert.equal(afterLogin(path),'/farms');
});
it('lists all regional entries and agricultural locations in the correct menu', () => {
  assert.equal(regions.length,14);
  for(const r of regions) {
    assert.equal(areas[r.id].region,r.name);
    assert.equal(areas[r.id].zones.length,r.zoneCount);
  }
  for(const [area,zone,place] of [['amhara','North Wollo','Raya Kobo'],['amhara','South Wollo','Kalu'],['tigray','Western Tigray','Kafta Humera']]) {
    assert.ok(areas[area].zones.find(z=>z.name===zone).woredas.some(w=>w.name===place));
  }
});
