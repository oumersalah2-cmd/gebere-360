import { it } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { gridCell, plotPoint } from "../lib/ethiosis.ts";
it("matches independent GDAL reference pixels and readings across Ethiopia", () => {
  for (const [lat, lng, y, x, value] of [
    [7.67, 36.83, 3241, 1676, 606],
    [9.03, 38.74, 2606, 2483, 691],
    [11.6, 37.4, 1478, 1847, 592],
    [9.9, 34.55, 2275, 645, 606],
    [8.5, 39.3, 2835, 2737, 791],
    [13.5, 39.5, 594, 2699, 799],
    [6.9, 38.5, 3563, 2417, 619],
    [9.4, 42.1, 2384, 3928, 754],
    [7, 45, 3413, 5235, 804],
    [11, 42, 1667, 3843, 0],
  ]) {
    const cell = gridCell({ lat, lng });
    assert.deepEqual([cell.y, cell.x], [y, x]);
    const tile = gunzipSync(
      readFileSync(new URL("../../public" + cell.path, import.meta.url)),
    );
    assert.equal(tile.readUInt16LE(cell.offset), value);
  }
});
it("rejects out-of-area points and picks an interior point in a U-shaped plot", () => {
  assert.equal(gridCell({ lat: 0, lng: 0 }), null);
  assert.equal(plotPoint([]), null);
  assert.deepEqual(
    plotPoint(
      [
        [7, 36],
        [7, 39],
        [10, 39],
        [10, 38],
        [8, 38],
        [8, 37],
        [10, 37],
        [10, 36],
      ].map(([lat, lng]) => ({ lat, lng })),
    ),
    { lat: 8.5, lng: 36.5 },
  );
});

it("samples the Jimma demo square from its boundary, with the saved hectare preserved", async () => {
  const { calculatePolygonArea } = await import("@gebere/shared");
  const boundary = [{"lat":7.6695508424,"lng":36.8295467876},{"lat":7.6695508424,"lng":36.8304532124},{"lat":7.6704491576,"lng":36.8304532124},{"lat":7.6704491576,"lng":36.8295467876}];
  assert.equal(calculatePolygonArea(boundary).squareMeters, 10000);
  const cell = gridCell(plotPoint(boundary));
  const tile = gunzipSync(readFileSync(new URL("../../public" + cell.path, import.meta.url)));
  assert.equal(tile.readUInt16LE(cell.offset) / 100, 6.06);
});
