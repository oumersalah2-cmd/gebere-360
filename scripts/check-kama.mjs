// Opt-in production check. No login, email, photo review or persistent writes.
// Run with Node 24.7+ from a checkout matching the deployed web release.
import assert from 'node:assert/strict';
import {readdir} from 'node:fs/promises';
import {gunzipSync} from 'node:zlib';
import {gridCell} from '../apps/web/src/lib/ethiosis.ts';
import {privatePage} from '../apps/web/src/lib/private-pages.ts';

const origin = 'https://gebere360.pro.et';
const assets = new Set();
const failures = [];
let passed = 0;

async function get(path, expected = 200, input) {
  const options = input ? {
    method: 'POST', headers: {'Content-Type': 'application/json', Origin: origin},
    body: JSON.stringify(input),
  } : {};
  const response = await fetch(origin + path, {...options, signal: AbortSignal.timeout(65000)});
  assert.equal(response.status, expected, path + ' returned ' + response.status);
  assert.equal(new URL(response.url).origin, origin);
  return response;
}

async function check(label, run) {
  try {
    await run();
    passed++;
  } catch (error) {
    // Never print response bodies, which could contain private information.
    failures.push(label);
    console.error('FAIL', label, error.name);
  }
}

async function batch(rows, task) {
  for (let i = 0; i < rows.length; i += 4) {
    await Promise.all(rows.slice(i, i + 4).map(row => check(row, () => task(row))));
  }
}

const files = await readdir(new URL('../apps/web/src/app/', import.meta.url), {recursive:true});
const routes = files.filter(file => /(^|\/)page\.tsx$/.test(file)).map(file => '/' + file.replace(/\/?page\.tsx$/, ''));
await batch(routes, async path => {
  const response = await get(path);
  const html = await response.text();
  const visible = html.replace(/<script\b[^>]*>[\s\S]*?<\/script>/g, '').replaceAll('<!-- -->', '');
  assert.match(response.headers.get('content-type'), /text\/html/);
  assert.ok(visible.includes('Gebere 360'));
  if (privatePage(path)) assert.ok(visible.includes('Checking your session'));
  if (path === '/') assert.ok(visible.includes('href="/demo"'));
  if (path === '/crop-health') assert.equal(new URL(response.url).pathname, '/gebere-vision-ai');
  if (path === '/demo') {
    for (const text of ['Example only', '6.06', '5.10', 'Soil testing affordability',
      'Purchases matching advice', 'Mean yield by group', '22.5%', '2,100', 'Reset example']) {
      assert.ok(visible.includes(text), text);
    }
  }
  for (const [,file] of html.matchAll(/(?:src|href)="(\/_next\/static\/[^"]+?\.(?:css|js)(?:\?[^"]*)?)"/g)) {
    assets.add(file);
  }
});
await batch([...assets], async path => {
  const response = await get(path);
  assert.match(response.headers.get('content-type'), /javascript|css/);
  assert.ok((await response.arrayBuffer()).byteLength > 0);
});
console.log('Checked', routes.length, 'pages and', assets.size, 'script and style assets');

const api = async path => (await get('/api/v1/' + path)).json();
await check('Production database and planning', async () => {
  const health = await api('health');
  assert.equal(health.status, 'healthy');
  assert.equal(health.database?.status, 'postgresql-connected');
  assert.equal(health.planningPilot, true);
});
await check('Production authentication', async () => {
  const {data} = await api('auth/status');
  assert.ok(data.authConfigured && data.isProduction && data.demoTokensAllowed === false);
  console.log('Email recovery configured:', data.recoveryConfigured, 'Google recovery:', data.googleRecoveryConfigured);
  assert.ok((await api('auth/google/config')).data?.clientId?.endsWith('.apps.googleusercontent.com'));
});
await check('Crop service', async () => {
  const {data} = await api('crop-health/status');
  assert.equal(data.webDiagnosisStatus, 'configured');
  console.log('Messaging channel status:', data.channels);
});
await batch(['locations/regions','crops','marketplace/listings','crop-protection/products','crop-protection/listings'], async path => {
  const result = await api(path);
  assert.ok(result.success && Array.isArray(result.data));
});
await check('Humera and Wollo locations', async () => {
  const {data} = await api('locations/woredas?zone=western_tigray');
  assert.ok(data.some(row => row.name === 'Humera') && data.some(row => row.name === 'Kafta Humera'));
  const zones = (await api('locations/zones?region=Amhara')).data;
  for (const name of ['North Wollo', 'South Wollo']) {
    const zone = zones.find(row => row.name === name);
    assert.ok(zone && (await api('locations/woredas?zone=' + encodeURIComponent(zone.id))).data.length > 0);
  }
});
const restricted = ['auth/me','profiles/me','planning','planning/labs','land/records','farms','expenses',
  'harvests','finance/summary','finance/reports','crop-health/reviews/admin','crop-health/reviews/mine',
  'crop-health/history','marketplace/inquiries','notifications'];
await batch(restricted, async path => {
  const response = await get('/api/v1/' + path, 401);
  assert.equal((await response.json()).success, false);
});
console.log('Checked', restricted.length, 'signed-out data requests');
await check('Land area and incomplete input', async () => {
  const path = '/api/v1/land/calculate';
  const form = {method:'rectangular', length:100, width:100, lengthUnit:'meters', widthUnit:'meters'};
  assert.equal((await (await get(path, 200, form)).json()).data.squareMeters, 10000);
  await get(path, 400, {...form, width:0});
});
await check('Map image and source', async () => {
  assert.match((await get('/ethiosis/overview.png')).headers.get('content-type'), /image\/png/);
  assert.match(await (await get('/ethiosis/SOURCE.txt')).text(), /EthioSIS dataset 264/);
});
for (const [name, lat, lng, expected] of [['Jimma',7.67,36.83,606], ['Bahir Dar',11.6,37.4,592],
  ['Mekelle',13.5,39.5,799], ['Humera',14.28,36.61,768], ['Wollo',11.13,39.63,648]]) {
  await check('Map pixel at ' + name, async () => {
    const {path,offset} = gridCell({lat,lng});
    const tile = gunzipSync(await (await get(path)).arrayBuffer());
    assert.equal(tile.length, 524288);
    assert.equal(tile.readUInt16LE(offset), expected);
  });
}
console.log(passed, 'checks passed,', failures.length, 'failed');
if (failures.length) process.exitCode = 1;
