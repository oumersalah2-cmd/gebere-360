import {it} from 'node:test';
import assert from 'node:assert/strict';
import {gunzipSync} from 'node:zlib';
import {readFileSync} from 'node:fs';
import {exampleReport, exampleArea, jimmaBoundary, referencePH} from '../lib/kama-example.ts';
import {gridCell, plotPoint} from '../lib/ethiosis.ts';
import {yieldDifference} from '../lib/yield-comparison.ts';

it('reads the demo value from the national grid at the center of a one-hectare plot', () => {
  assert.equal(exampleArea, 1);
  const cell = gridCell(plotPoint(jimmaBoundary));
  const data = gunzipSync(readFileSync(new URL('../../public' + cell.path, import.meta.url)));
  assert.equal(data.readUInt16LE(cell.offset) / 100, referencePH);
});
it('uses the pilot report for a subsidized soil test, matching two-line receipt and comparable yields', () => {
  const {cost, total, matches, report} = exampleReport(true, 'yes', true, '2450');
  assert.deepEqual(cost, { total: 130, due: 90 });
  assert.equal(total, 2100);
  assert.equal(matches, true);
  assert.deepEqual([report.plots, report.tests, report.responses, report.affordable, report.meanCost], [1,1,1,1,90]);
  assert.deepEqual([report.receipts,report.compared,report.matched,report.limeMatched], [1,1,1,1]);
  const [y] = report.yields;
  assert.deepEqual([y.advisedCount,y.controlCount], [1,1]);
  assert.deepEqual(yieldDifference(y.advised,y.control), {delta:450, percent:22.5});
});
it('keeps unanswered tests, missing lime and missing harvests distinct from zero', () => {
  for (const input of ['', ' ', '-1', 'NaN', '1e25']) {
    const {cost, total, matches, report, valid} = exampleReport(false, 'unknown', false, input);
    assert.equal(cost.due, 130);
    assert.equal(matches, false);
    assert.equal(total, 2000);
    assert.equal(valid, false);
    assert.deepEqual([report.responses,report.limeRecommended,report.limeMatched,report.matched], [0,1,0,0]);
    assert.equal(report.yields[0].advised, null);
    assert.equal(report.yields[0].control, 2000);
  }
  const {report} = exampleReport(false,'no',true,'0');
  assert.deepEqual([report.responses, report.affordable, report.yields[0].advised], [1,0,0]);
});
