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

import { savedSoilRows, loadSoilRecords } from "../lib/soil.ts";
import { plotPoint } from "../lib/ethiosis.ts";
const plot = {
  id: "demo",
  crop: "Maize",
  plotName: "A-12",
  areaHectares: 1.2281,
  coordinates: [
    { lat: 7.6695, lng: 36.8295 },
    { lat: 7.6695, lng: 36.8305 },
    { lat: 7.6705, lng: 36.8305 },
    { lat: 7.6705, lng: 36.8295 },
  ],
};
const plan = {
  plotId: plot.id,
  area: plot.areaHectares,
  woreda: "Jimma",
  season: "Meher",
  year: 2026,
  crop: "Maize",
  soil: { date: day, source: "QA only", ph: 5.1 },
};
const reviewed = {
  ...plan,
  review: {
    expert: "QA advisor",
    reference: "test",
    timing: "Test only",
    health: "Example",
    items: [{ product: "NPS", rate: 50, price: 40 }],
  },
};
it("waits for both saved datasets and maps the reviewed rate to the same field", async () => {
  let resolve;
  const pending = new Promise((done) => {
    resolve = done;
  });
  let loaded = false;
  const result = loadSoilRecords(Promise.resolve([plot]), pending).then((x) => {
    loaded = true;
    return x;
  });
  await new Promise((done) => setImmediate(done));
  assert.equal(loaded, false);
  resolve({ data: { plans: [reviewed] } });
  const { rows } = await result;
  assert.equal(rows.length, 1);
  const row = rows[0];
  assert.deepEqual(plotPoint(row.plot.coordinates), { lat: 7.67, lng: 36.83 });
  assert.match(row.expert, /QA advisor/);
  assert.deepEqual(soilPlan({ ...row.data, map: "6.06" }, day), {
    tested: true,
    acid: true,
    difference: -0.96,
    kg: 61.405,
    cost: 2456.2,
    gap: null,
    yieldPerHa: null,
  });
});
it("does not treat failed requests as absent soil reviews", async () => {
  await assert.rejects(
    loadSoilRecords(Promise.resolve([plot]), Promise.resolve({})),
    /unavailable/,
  );
  await assert.rejects(
    loadSoilRecords(
      Promise.reject(Error("offline")),
      Promise.resolve({ data: { plans: [] } }),
    ),
    /offline/,
  );
});
it("does not give unreviewed or mismatched plots an old rate", () => {
  const [row] = savedSoilRows([plot], [plan]);
  assert.equal(soilPlan(row.data, day).kg, null);
  assert.equal(row.expert, "");
  for (const patch of [
    { area: 2 },
    { plotId: "another" },
    { crop: "Wheat" },
    { soil: undefined },
  ])
    assert.equal(savedSoilRows([plot], [{ ...reviewed, ...patch }]).length, 0);
  assert.equal(
    savedSoilRows([plot], [reviewed, { ...reviewed, season: "Belg" }]).length,
    2,
  );
});

it("opens a dashboard plot without guessing between products or other plots", async () => {
  const { plotWorksheet } = await import("../lib/soil.ts");
  const plot = { id: "a", plotName: "East", areaHectares: 2, crop: "Teff" };
  const row = {
    plot,
    expert: "QA",
    data: { ...blank, rate: "5", product: "test" },
  };
  assert.equal(plotWorksheet(plot, [row]).data.rate, "5");
  const choices = plotWorksheet(plot, [
    row,
    { ...row, data: { ...row.data, product: "lime" } },
  ]);
  assert.equal(choices.data.rate, "");
  assert.equal(choices.data.area, "2");
  assert.equal(choices.expert, "");
  assert.equal(plotWorksheet({ ...plot, id: "b" }, [row]).data.product, "");
});

it("carries test fees, receipts and harvests into the matching product only", () => {
  const saved = {
    ...reviewed,
    soil: { ...plan.soil, cost: 90 },
    review: { ...reviewed.review, items: [
      { kind: "Fertilizer", product: "NPS", rate: 50, price: 40 },
      { kind: "Lime", product: "Lime", rate: 20, price: 5 },
    ] },
    receipt: { total: 2100 },
    lines: [
      { kind: "Fertilizer", product: "nps", kg: 30 },
      { kind: "Fertilizer", product: "NPS", kg: 20 },
      { kind: "Other", product: "NPS", kg: 100 },
    ],
    harvest: { kg: 2456.2, group: "advised" },
  };
  const [fert, lime] = savedSoilRows([plot], [saved]);
  assert.equal(fert.data.fee, "90");
  assert.equal(fert.data.bought, "50");
  assert.equal(lime.data.bought, "0");
  assert.equal(soilPlan(lime.data, day).yieldPerHa, 2000);
  assert.equal(lime.data.group, "advised");
  const [pending] = savedSoilRows([plot], [{...saved, receipt: undefined,
    soil: {...plan.soil, cost: 0}, harvest: {kg: 0, group: "control"}}]);
  assert.equal(pending.data.bought, "");
  assert.equal(pending.data.fee, "0");
  assert.equal(pending.data.harvest, "0");
  assert.equal(pending.data.group, "control");
});

it("shows shared test data across products but never assumes a season or a rate", async () => {
  const { plotWorksheet } = await import("../lib/soil.ts");
  const multi = { ...reviewed, id: "p1", review: { ...reviewed.review,
    items: [...reviewed.review.items, { product: "Lime", rate: 20, price: 5 }] } };
  const rows = savedSoilRows([plot], [multi]);
  const {data} = plotWorksheet(plot, rows);
  assert.equal(data.ph, "5.1");
  assert.equal(data.rate, "");
  assert.equal(data.product, "");
  const seasons = savedSoilRows([plot], [multi, {...multi, id: "p2", season: "Belg"}]);
  assert.equal(plotWorksheet(plot, seasons).data.ph, "");
});

it("loads one mapped season with both reviewed inputs and exports each product once", async () => {
  const { reviewedProducts, plotWorksheet, exportProducts } = await import("../lib/soil.ts");
  const record = {...plot, areaHectares: 1};
  const season = {...reviewed, id: "season", area: 1, review: {...reviewed.review,
    items: [{product:"Fertilizer",rate:50,price:40},{product:"Lime",rate:20,price:5}]}};
  const rows = savedSoilRows([record],[season]);
  const field = {...plotWorksheet(record,rows).data, map:"6.06"};
  const products = reviewedProducts(rows,field,day);
  assert.deepEqual(products.map(p => [p.result.kg,p.result.cost,p.result.difference]),
    [[50,2000,-0.96],[20,100,-0.96]]);
  const csv = exportProducts(products.map(p=>p.data),day).split("\r\n");
  assert.equal(csv.length,3);
  assert.match(csv[1],/Fertilizer/);
  assert.match(csv[2],/Lime/);
  for (const patch of [{ph:"6"},{area:"2"},{product:"Other"},{crop:"Wheat"}])
    assert.deepEqual(reviewedProducts(rows,{...field,...patch},day),[]);
  assert.deepEqual(reviewedProducts([rows[0],{...rows[1],planId:"another"}],field,day),[]);
});
