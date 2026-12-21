import { it } from "node:test";
import assert from "node:assert/strict";
import { blank, soilPlan, exportRecord } from "../lib/soil.ts";
const day = "2026-12-21",
  f = {
    ...blank,
    plot: "A",
    district: "B",
    area: "1.2",
    crop: "Maize",
    map: "6",
    ph: "5.2",
    lab: "Lab",
    date: day,
    rate: "50",
    product: "Input",
    price: "25",
    bought: "40",
    harvest: "2400",
  };
it("keeps map readings separate and requires a measured plot", () => {
  for (const patch of [
    { ph: "" },
    { area: "0" },
    { ph: "15" },
    { lab: " " },
    { date: "2027-01-01" },
    { date: "2026-02-30" },
  ])
    assert.equal(soilPlan({ ...f, ...patch }, day).kg, null);
  assert.equal(soilPlan({ ...f, rate: "" }, day).kg, null);
});
it("calculates purchase gap, total and yield from explicit rates", () => {
  assert.deepEqual(soilPlan(f, day), {
    tested: true,
    acid: true,
    difference: -0.8,
    kg: 60,
    cost: 1500,
    gap: -20,
    yieldPerHa: 2000,
  });
  assert.equal(soilPlan({ ...f, ph: "5.5", map: "4" }, day).acid, false);
  assert.equal(soilPlan({ ...f, bought: "", price: "" }, day).cost, null);
});
it("exports safe quoted pilot data", () =>
  assert.match(exportRecord({ ...f, plot: "=1,2" }, day), /"'=1,2"/));
