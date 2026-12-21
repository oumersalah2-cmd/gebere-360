"use client";
import { useDiagnosisSessionScope } from "@/lib/use-session";
import { apiClient, apiRequest } from "@/lib/api-client";
import type { PlanningView, LandRecord } from "@gebere/shared";
import { useEffect, useState } from "react";
import Link from "next/link";
import {
  FlaskConical,
  Printer,
  Download,
  Sprout,
  MapPinned,
  ShoppingBasket,
} from "lucide-react";
import { useApp } from "@/context/AppContext";
import { blank, soilPlan, exportRecord, type RecordFields } from "@/lib/soil";
import SoilMap from "./SoilMap";
import { plotPoint, readPH, type Point } from "@/lib/ethiosis";
import s from "./soil.module.css";

export default function Soil() {
  const scope = useDiagnosisSessionScope();
  return <Worksheet key={scope} signedIn={scope !== "guest"} />;
}
function Worksheet({ signedIn }: { signedIn: boolean }) {
  const { language } = useApp();
  const t = (en: string, om: string, am: string) => ({ en, om, am })[language];
  const [f, set] = useState({ ...blank }),
    [example, demo] = useState(false);
  const [location, locate] = useState<{
    point: Point | null;
    polygon: Point[];
  }>({ point: null, polygon: [] });
  const [state, status] = useState("");
  const [plots, records] = useState<LandRecord[]>([]);
  const [saved, setSaved] = useState<
    { label: string; data: RecordFields; plot: LandRecord; expert: string }[]
  >([]);
  const [expert, review] = useState("");
  const [selectedId, selectId] = useState("");
  const choices = saved.filter(
    (row) => !selectedId || row.plot.id === selectedId,
  );
  function choose(
    point: Point | null,
    polygon: Point[],
    data: RecordFields,
    source = "",
    id = "",
  ) {
    selectId(id);
    locate({ point, polygon });
    review(source);
    status(point ? "loading" : "");
    set({ ...data, map: "" });
  }
  function pin(point: Point) {
    if (
      !location.point ||
      (state === "error" &&
        point.lat === location.point.lat &&
        point.lng === location.point.lng)
    ) {
      choose(point, [], f, expert, selectedId);
      return;
    }
    if (
      (f.ph || f.lab || f.rate || f.bought || f.harvest || f.plot || f.area) &&
      !confirm(
        t(
          "Select a different plot and clear the previous test and inputs?",
          "Maasii biraa filattee qorannoo fi galtee duraanii haquu?",
          "ሌላ ማሳ መርጠው ያለፈውን ምርመራና ግብዓት ያጥፉ?",
        ),
      )
    )
      return;
    choose(point, [], { ...blank, crop: f.crop });
  }
  useEffect(() => {
    if (!location.point) return;
    const controller = new AbortController();
    const timer = setTimeout(() => {
      controller.abort();
      status("error");
    }, 15000);
    readPH(location.point, controller.signal)
      .then((value) => {
        if (controller.signal.aborted) return;
        set((old) => ({ ...old, map: value === null ? "" : String(value) }));
        status(value === null ? "empty" : "ready");
      })
      .catch(() => {
        if (!controller.signal.aborted) status("error");
      })
      .finally(() => clearTimeout(timer));
    return () => {
      controller.abort();
      clearTimeout(timer);
    };
  }, [location]);
  useEffect(() => {
    if (!signedIn) return;
    let active = true;
    Promise.all([
      apiRequest<PlanningView>("/planning"),
      apiClient.getLandRecords(undefined, true).then((rows) => {
        if (active) records(rows);
        return rows;
      }),
    ])
      .then(([res, plots]) => {
        if (!active || !res.data) return;
        setSaved(
          res.data.plans.flatMap((plan) => {
            const plot = plots.find((p) => p.id === plan.plotId);
            if (!plot || plot.areaHectares !== plan.area || !plan.soil)
              return [];
            const data = {
              ...blank,
              plot: plot.plotName,
              district: plan.woreda,
              crop: plan.crop,
              area: String(plan.area),
              ph: String(plan.soil.ph),
              date: plan.soil.date,
              lab: plan.soil.source,
            };
            const label = [
              plot.plotName,
              plan.year,
              plan.season,
              plan.crop,
            ].join(" · ");
            return (
              plan.review?.items.map((item) => ({
                plot,
                expert: [
                  plan.review?.expert,
                  plan.review?.reference,
                  plan.review?.timing,
                  plan.review?.health,
                ]
                  .filter(Boolean)
                  .join(" · "),
                label: label + " · " + item.product,
                data: {
                  ...data,
                  product: item.product,
                  rate: String(item.rate),
                  price: String(item.price),
                },
              })) ?? [{ label, data, plot, expert: "" }]
            );
          }),
        );
      })
      .catch(() => {
        /* Manual entry remains available offline. */
      });
    return () => {
      active = false;
    };
  }, [signedIn]);
  const today = new Intl.DateTimeFormat("sv-SE", {
    timeZone: "Africa/Addis_Ababa",
  }).format(new Date());
  const r = soilPlan(f, today);
  const exampleCrop = t("Maize", "Boqqolloo", "በቆሎ");
  const displayCrop = example && f.crop === "Maize" ? exampleCrop : f.crop;
  const field = (
    key: keyof RecordFields,
    title: string,
    type = "text",
    placeholder = "",
  ) => (
    <label>
      {title}
      <input
        value={key === "crop" ? displayCrop : f[key]}
        type={type}
        placeholder={placeholder}
        min={type === "number" ? (key === "area" ? 0.0001 : 0) : undefined}
        max={
          type === "date"
            ? today
            : type === "number"
              ? key === "ph" || key === "map"
                ? 14
                : key === "area"
                  ? 100000
                  : 1e9
              : undefined
        }
        maxLength={90}
        step="any"
        onChange={(e) => {
          const reset = [
            "plot",
            "district",
            "crop",
            "area",
            "ph",
            "date",
            "lab",
            "product",
          ].includes(key);
          if (reset || key === "rate") review("");
          if ((key === "plot" || key === "district") && f[key] && selectedId) {
            selectId("");
            locate({ point: null, polygon: [] });
            status("");
            set({ ...blank, [key]: e.target.value });
            return;
          }
          set({
            ...f,
            ...(reset ? { rate: "", price: "", bought: "" } : {}),
            [key]: e.target.value,
          });
        }}
      />
    </label>
  );
  const show = (n: number | null, unit: string) =>
    n === null
      ? "—"
      : n.toLocaleString("en-US", { maximumFractionDigits: 3 }) + " " + unit;
  const plot = t("Plot code", "Koodii maasii", "የማሳ መለያ"),
    crop = t("Crop", "Midhaan", "ሰብል");
  const district = t("District", "Aanaa", "ወረዳ"),
    area = t("Area (ha)", "Bal’ina (ha)", "ስፋት (ha)");
  const product = t("Input name", "Maqaa galtee", "የግብዓት ስም");
  const sample = t("Example only", "Fakkeenya qofa", "ምሳሌ ብቻ");
  const check = t(
    "Use a test from this plot. A district reading cannot determine what to buy.",
    "Bu’aa qorannoo maasii kanaa fayyadami. Ragaan aanaa qofti bittaa hin murteessu.",
    "የዚህን ማሳ ምርመራ ይጠቀሙ። የወረዳው መረጃ ብቻ ለግዢ ውሳኔ አይበቃም።",
  );
  const advice = !r.tested
    ? check
    : r.acid
      ? t(
          "Below pH 5.5. Ask an agronomist to assess lime needs before buying. A pH value alone cannot set the dose.",
          "pH 5.5 gadi. Osoo hin bitin ogeessa qonnaa waa’ee nooraa gaafadhu. pH qofaan hammi hin murtaa’u.",
          "pH ከ5.5 በታች ነው። ከግዢ በፊት የኖራ ፍላጎትን ከባለሙያ ጋር ያረጋግጡ። pH ብቻ መጠኑን አይወስንም።",
        )
      : t(
          "Review crop needs and nutrient results with an advisor before selecting inputs.",
          "Galtee filachuu dura bu’aa qorannoo fi fedhii midhaanii ogeessa waliin ilaali.",
          "ግብዓት ከመምረጥዎ በፊት የሰብሉን ፍላጎትና የምርመራ ውጤት ከባለሙያ ጋር ይገምግሙ።",
        );
  function download() {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(
      new Blob(["\uFEFF", exportRecord(f, today)], {
        type: "text/csv;charset=utf-8",
      }),
    );
    a.download = "Gebere-plot.csv";
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }
  return (
    <div className={s.root}>
      <div className={s.hero}>
        <div>
          <small>
            <Sprout size={18} /> Gebere 360
          </small>
          <h1 className="text-white">
            {t(
              "Soil & input guide",
              "Gorsa biyyee fi galtee",
              "የአፈርና የግብዓት መመሪያ",
            )}
          </h1>
          <p>
            {t(
              "Compare the map with your soil test. Check quantities before you buy.",
              "Kaartaa fi qorannoo biyyee kee walbira qabi. Osoo hin bitin hamma mirkaneessi.",
              "ካርታውን ከአፈር ምርመራዎ ጋር ያነጻጽሩ። ከግዢ በፊት መጠኑን ያረጋግጡ።",
            )}
          </p>
        </div>
        <button
          onClick={() => {
            if (Object.values({ ...f, group: "" }).some(Boolean)) {
              if (
                !confirm(
                  t("Clear this entry?", "Galmee kana haquu?", "ይህን መረጃ ያጥፉ?"),
                )
              )
                return;
              choose(null, [], { ...blank });
              demo(false);
              return;
            }
            selectId("");
            locate({ point: null, polygon: [] });
            status("");
            review("");
            demo(true);
            set({
              ...blank,
              plot: "A-12",
              district: "Jimma",
              area: "1.5",
              crop: "Maize",
              ph: "5.1",
              map: "5.9",
              date: today,
              lab: "EX-01",
              fee: "100",
              product: "NPS",
              rate: "50",
              price: "40",
            });
          }}
        >
          {Object.values({ ...f, group: "" }).some(Boolean)
            ? t("Start over", "Irra deebi’i", "እንደገና ይጀምሩ")
            : t("Try an example", "Fakkeenya ilaali", "ምሳሌ ይሞክሩ")}
        </button>
      </div>
      {example && (
        <p className={s.notice}>
          {sample} ·{" "}
          {t(
            "Fictional readings, prices and rates. Clear before entering actual data.",
            "Ragaa, gatii fi hamma fakkeenyaa. Ragaa dhugaa galchuu dura haqi.",
            "የናሙና ውጤቶች፣ ዋጋዎችና መጠኖች። እውነተኛ መረጃ ከማስገባትዎ በፊት ያጥፉ።",
          )}
        </p>
      )}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (r.tested && !example) download();
        }}
      >
        <div className={s.steps}>
          <section>
            <h2>
              <MapPinned />1 ·{" "}
              {t("Plot & soil map", "Maasii fi kaartaa biyyee", "ማሳና የአፈር ካርታ")}
            </h2>
            {plots.length > 0 && !example && (
              <label>
                {t(
                  "Choose a saved plot",
                  "Maasii olkaa’ame filadhu",
                  "የተቀመጠ ማሳ ይምረጡ",
                )}
                <select
                  value=""
                  onChange={(e) => {
                    const plot = plots.find((p) => p.id === e.target.value);
                    if (!plot) return;
                    if (
                      Object.values({ ...f, group: "" }).some(Boolean) &&
                      !confirm(
                        t(
                          "Replace current entry?",
                          "Galmee kana bakka buusuu?",
                          "መረጃው ይተካ?",
                        ),
                      )
                    )
                      return;
                    const polygon = plot.coordinates ?? [];
                    const plans = saved.filter(
                      (row) => row.plot.id === plot.id,
                    );
                    const row = plans.length === 1 ? plans[0] : null;
                    choose(
                      plotPoint(polygon),
                      polygon,
                      row?.data ?? {
                        ...blank,
                        plot: plot.plotName,
                        crop: plot.crop ?? "",
                        area: String(plot.areaHectares),
                      },
                      row?.expert,
                      plot.id,
                    );
                  }}
                >
                  <option value="">
                    {t("Select a field", "Maasii filadhu", "ማሳ ይምረጡ")}
                  </option>
                  {plots.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.plotName} · {p.areaHectares} ha
                    </option>
                  ))}
                </select>
              </label>
            )}
            {selectedId && !choices.some((row) => row.expert) && (
              <p className={s.tip}>
                {t(
                  "No reviewed rate on file. Submit the plot test in seasonal planning for an advisor to review.",
                  "Hammi ogeessaan mirkanaa’e hin jiru. Qorannoo maasii karoora waqtii keessatti galchi.",
                  "የተረጋገጠ መጠን የለም። የማሳ ምርመራውን በወቅታዊ ዕቅድ ያስገቡ።",
                )}{" "}
                <Link href="/planning">
                  {t("Seasonal planning", "Karoora waqtii", "ወቅታዊ ዕቅድ")} →
                </Link>
              </p>
            )}
            {choices.length > 0 && !example && (
              <label>
                {t(
                  "Load a saved soil plan",
                  "Karoora biyyee olkaa’ame bani",
                  "የተቀመጠ የአፈር ዕቅድ ይክፈቱ",
                )}
                <select
                  value=""
                  onChange={(e) => {
                    if (
                      e.target.value &&
                      (!Object.values({ ...f, group: "" }).some(Boolean) ||
                        confirm(
                          t(
                            "Replace current entry?",
                            "Galmee kana bakka buusuu?",
                            "መረጃው ይተካ?",
                          ),
                        ))
                    ) {
                      const row = choices[Number(e.target.value)],
                        polygon = row.plot.coordinates ?? [];
                      choose(
                        plotPoint(polygon),
                        polygon,
                        row.data,
                        row.expert,
                        row.plot.id,
                      );
                    }
                  }}
                >
                  <option value="">
                    {t("Choose a plan", "Karoora filadhu", "ዕቅድ ይምረጡ")}
                  </option>
                  {choices.map((row, i) => (
                    <option key={i} value={i}>
                      {row.label}
                    </option>
                  ))}
                </select>
              </label>
            )}
            <div className={s.fields}>
              {field("plot", plot)}
              {field("district", district)}
              {field("crop", crop)}
              {field("area", area, "number")}
            </div>
            {example ? (
              <p>
                {" "}
                {sample} · pH {f.map}
              </p>
            ) : (
              <SoilMap
                point={location.point}
                polygon={location.polygon}
                onPick={pin}
                state={state}
                value={f.map}
              />
            )}
          </section>
          <section>
            <h2>
              <FlaskConical />2 ·{" "}
              {t("Plot test", "Qorannoo maasii", "የማሳ ምርመራ")}
            </h2>
            <div className={s.fields}>
              {field(
                "ph",
                t("Measured pH", "pH safarame", "የተለካ pH"),
                "number",
              )}
              {field(
                "date",
                t(
                  "Test date (Gregorian)",
                  "Guyyaa qorannoo (ALA)",
                  "የምርመራ ቀን (እ.ኤ.አ.)",
                ),
                "date",
              )}
              {field(
                "lab",
                t(
                  "Test source or ID",
                  "Madda ykn koodii qorannoo",
                  "የምርመራ ምንጭ ወይም መለያ",
                ),
              )}
              {field(
                "fee",
                t("Test cost (ETB)", "Baasii qorannoo (ETB)", "የምርመራ ወጪ (ETB)"),
                "number",
              )}
            </div>
            {r.tested && (
              <p className={s.mobileAdvice + " " + (r.acid ? s.notice : s.tip)}>
                {advice}
              </p>
            )}
          </section>
          <section>
            <h2>
              <ShoppingBasket />3 ·{" "}
              {t("Purchase check", "Sakatta’iinsa bittaa", "የግዢ ማረጋገጫ")}
            </h2>
            <p>
              {t(
                "Enter one product and its rate from your advisor’s recommendation for this plot.",
                "Maqaa galtee tokkoo fi hamma ogeessi maasii kanaaf gorse galchi.",
                "ለዚህ ማሳ ባለሙያ የመከረውን አንድ ግብዓትና መጠን ያስገቡ።",
              )}
            </p>
            <div className={s.fields}>
              {field("product", product)}
              {field(
                "rate",
                t(
                  "Advisor rate (kg/ha)",
                  "Hamma gorfame (kg/ha)",
                  "የተመከረ መጠን (kg/ha)",
                ),
                "number",
              )}
              {field(
                "price",
                t("Price (ETB/kg)", "Gatii (ETB/kg)", "ዋጋ (ETB/kg)"),
                "number",
              )}
              {field(
                "bought",
                t("Purchased (kg)", "Kan bitame (kg)", "የተገዛ (kg)"),
                "number",
              )}
            </div>
          </section>
          <section>
            <details>
              <summary>
                {t(
                  "Pilot follow-up & harvest",
                  "Hordoffii fi oomisha",
                  "ክትትልና ምርት",
                )}
              </summary>
              <div className={s.fields}>
                <label>
                  {t("Group", "Garee", "ቡድን")}
                  <select
                    value={f.group}
                    onChange={(e) => set({ ...f, group: e.target.value })}
                  >
                    <option value="advised">
                      {t("Advised", "Gorsa argate", "ምክር ያገኘ")}
                    </option>
                    <option value="control">
                      {t("Comparison", "Walbira qabuu", "ማነጻጸሪያ")}
                    </option>
                  </select>
                </label>
                {field(
                  "harvest",
                  t("Harvest (kg)", "Oomisha (kg)", "ምርት (kg)"),
                  "number",
                )}
              </div>
            </details>
          </section>
        </div>
        <aside>
          <h2>
            {example
              ? sample
              : t("Plot summary", "Cuunfaa maasii", "የማሳ ማጠቃለያ")}
          </h2>
          <p>
            {[f.plot, f.district, displayCrop, f.area && f.area + " ha"]
              .filter(Boolean)
              .join(" · ") ||
              t(
                "Enter plot details to begin.",
                "Ragaa maasii galchi.",
                "የማሳውን መረጃ ያስገቡ።",
              )}
          </p>
          <div className={s.meter}>
            <strong>
              {r.tested
                ? "pH " + f.ph
                : f.map
                  ? t("Map pH", "pH kaartaa", "የካርታ pH") + " " + f.map
                  : "pH —"}
            </strong>
            {r.difference !== null && (
              <span>
                {t("vs map", "kaartaa irraa", "ከካርታው")}{" "}
                {r.difference > 0 ? "+" : ""}
                {r.difference}
              </span>
            )}
          </div>
          <p role="status" className={r.acid ? s.notice : s.tip}>
            {advice}
          </p>
          {expert && (
            <p className={s.tip}>
              {t("Reviewed by", "Kan gamaaggame", "የገመገመው")} · {expert}
            </p>
          )}
          <dl>
            {[
              [product, f.product || "—"],
              [t("Quantity", "Hamma", "መጠን"), show(r.kg, "kg")],
              [
                t("Input cost", "Baasii galtee", "የግብዓት ወጪ"),
                show(r.cost, "ETB"),
              ],
              [
                r.gap === null
                  ? t("Purchase difference", "Garaagarummaa bittaa", "የግዢ ልዩነት")
                  : r.gap < 0
                    ? t("Shortfall", "Hanqina", "ጉድለት")
                    : r.gap > 0
                      ? t("Above recommendation", "Gorsa ol", "ከምክሩ በላይ")
                      : t(
                          "Matches advice",
                          "Gorsa waliin walqixa",
                          "ከምክሩ ጋር እኩል",
                        ),
                show(r.gap === null ? null : Math.abs(r.gap), "kg"),
              ],
              [t("Yield", "Oomisha", "ምርታማነት"), show(r.yieldPerHa, "kg/ha")],
            ].map(([k, v]) => (
              <div key={k}>
                <dt>{k}</dt>
                <dd>{v}</dd>
              </div>
            ))}
          </dl>
          {!example && (
            <p>
              {t(
                "This worksheet stays on this page. Export before leaving.",
                "Galmeen kun fuula kana qofa irratti hafa. Osoo hin bahin buufadhu.",
                "መረጃው በዚህ ገጽ ብቻ ይቆያል። ከመውጣትዎ በፊት ያውርዱ።",
              )}
            </p>
          )}
          <button
            type="button"
            disabled={!r.tested || state === "loading"}
            onClick={(e) => {
              if (e.currentTarget.form?.reportValidity()) window.print();
            }}
          >
            <Printer size={17} />
            {t("Print summary", "Cuunfaa maxxansi", "ማጠቃለያ ያትሙ")}
          </button>
          {!example && (
            <button disabled={!r.tested || state === "loading"} type="submit">
              <Download size={17} />
              {t("Export record", "Galmee buufadhu", "መረጃ ያውርዱ")} · CSV
            </button>
          )}
          <Link href="/planning">
            {t("Seasonal planning", "Karoora waqtii", "ወቅታዊ ዕቅድ")} →
          </Link>
        </aside>
      </form>
    </div>
  );
}
