"use client";
import { useDiagnosisSessionScope } from "@/lib/use-session";
import { apiClient, apiRequest } from "@/lib/api-client";
import type { PlanningView, LandRecord } from "@gebere/shared";
import { useEffect, useState, useRef } from "react";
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
import {
  blank,
  loadSoilRecords,
  plotWorksheet,
  soilPlan,
  exportProducts,
  reviewedProducts,
  type savedSoilRows,
  type RecordFields,
} from "@/lib/soil";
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
  const [saved, setSaved] = useState<ReturnType<typeof savedSoilRows>>([]);
  const [expert, review] = useState("");
  const [selectedId, selectId] = useState("");
  const choices = saved.filter(
    (row) => !selectedId || row.plot.id === selectedId,
  );
  const [loadedRow, setLoadedRow] = useState<RecordFields | null>(null);
  const rowIndex = choices.findIndex((row) => row.data === loadedRow);
  const edited = useRef(false);
  function choose(
    point: Point | null,
    polygon: Point[],
    data: RecordFields,
    source = "",
    id = "",
    selection: RecordFields | null = data,
  ) {
    edited.current = false;
    setLoadedRow(selection);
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
      choose(point, location.polygon, f, expert, selectedId, loadedRow);
      edited.current = true;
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
    edited.current = true;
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
  const [loadState, setLoadState] = useState<"loading" | "ready" | "failed">(
    "loading",
  );
  const interacted = useRef(false);
  const [attempt, retry] = useState(0);
  useEffect(() => {
    if (!signedIn) return;
    let active = true;
    loadSoilRecords(
      apiClient.getLandRecords(undefined, true),
      apiRequest<PlanningView>("/planning"),
    )
      .then(({ plots, rows }) => {
        if (!active) return;
        records(plots);
        setSaved(rows);
        const linkedId = new URLSearchParams(window.location.search).get(
          "plot",
        );
        const linked = plots.find((item) => item.id === linkedId);
        if (linked && !interacted.current) {
          const polygon = linked.coordinates ?? [];
          const entry = plotWorksheet(linked, rows);
          choose(
            plotPoint(polygon),
            polygon,
            entry.data,
            entry.expert,
            linked.id,
          );
        }
        setLoadState("ready");
      })
      .catch(() => {
        if (active) setLoadState("failed");
      });
    return () => {
      active = false;
    };
  }, [signedIn, attempt]);
  const today = new Intl.DateTimeFormat("sv-SE", {
    timeZone: "Africa/Addis_Ababa",
  }).format(new Date());
  const r = soilPlan(f, today);
  const products = selectedId ? reviewedProducts(choices, f, today) : [];
  const simulated = plots.find(plot => plot.id === selectedId)?.notes?.includes("[SIMULATED BOUNDARY]");
  const reviewer = products.length ? choices[0].expert : expert;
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
          edited.current = true;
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
          if (reset || key === "rate") {
            review("");
            setLoadedRow(null);
          }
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
            ...(["plot", "crop", "area", "district"].includes(key)
              ? { harvest: "", group: "unassigned" } : {}),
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
      new Blob(["\uFEFF", exportProducts(products.length ? products.map(item => item.data) : [f], today)], {
        type: "text/csv;charset=utf-8",
      }),
    );
    a.download = "Gebere-plot.csv";
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }
  return (
    <div
      className={s.root}
      onChangeCapture={() => {
        interacted.current = true;
      }}
      onClickCapture={() => {
        interacted.current = true;
      }}
    >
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
            const boundary = [
              { lat: 7.6695, lng: 36.8295 },
              { lat: 7.6695, lng: 36.8305 },
              { lat: 7.6705, lng: 36.8305 },
              { lat: 7.6705, lng: 36.8295 },
            ];
            demo(true);
            choose(plotPoint(boundary), boundary, {
              ...blank,
              plot: "A-12",
              district: "Jimma",
              area: "1.2281",
              crop: "Maize",
              ph: "5.1",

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
      <nav
        className={s.jumps}
        aria-label={t("Soil guide", "Gorsa biyyee", "የአፈር መመሪያ")}
      >
        <a href="#soil-map">
          <MapPinned size={17} />
          {t("Plot & map", "Maasii fi kaartaa", "ማሳና ካርታ")}
        </a>
        <a href="#soil-test">
          <FlaskConical size={17} />
          {t("Soil test", "Qorannoo biyyee", "የአፈር ምርመራ")}
        </a>
        <a href="#purchase">
          <ShoppingBasket size={17} />
          {t("Purchase check", "Sakatta’iinsa bittaa", "የግዢ ማረጋገጫ")}
        </a>
        <a href="#summary">
          <Sprout size={17} />
          {t("Summary", "Cuunfaa", "ማጠቃለያ")}
        </a>
      </nav>
      {example && (
        <p className={s.notice}>
          {sample} ·{" "}
          {t(
            "Live map estimate with a fictional field test, price and rate. Clear before entering actual data.",
            "Kaartaa dhugaa, qorannoo, gatii fi hamma fakkeenyaa. Ragaa dhugaa galchuu dura haqi.",
            "የካርታ ግምትና የናሙና ውጤቶች፣ ዋጋዎችና መጠኖች። እውነተኛ መረጃ ከማስገባትዎ በፊት ያጥፉ።",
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
          <section id="soil-map">
            <h2>
              <span>1</span>{" "}
              {t("Plot & soil map", "Maasii fi kaartaa biyyee", "ማሳና የአፈር ካርታ")}
            </h2>
            {signedIn && !example && loadState === "loading" && (
              <p role="status">
                {t(
                  "Loading saved plots and soil plans…",
                  "Maasii fi karoora biyyee fe’aa jira…",
                  "ማሳዎችና የአፈር ዕቅዶች በመጫን ላይ…",
                )}
              </p>
            )}
            {signedIn && !example && loadState === "failed" && (
              <div role="alert">
                <p>
                  {t(
                    "Could not load saved plots and plans. Manual entry is still available.",
                    "Maasii fi karoora fe’uun hin danda’amne. Harkaan galchuu dandeessa.",
                    "ማሳዎችና ዕቅዶች አልተጫኑም። በእጅ ማስገባት ይችላሉ።",
                  )}
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setLoadState("loading");
                    retry((n) => n + 1);
                  }}
                >
                  {t("Try again", "Irra deebi’i", "እንደገና ይሞክሩ")}
                </button>
              </div>
            )}
            {signedIn && !example && loadState === "ready" && !plots.length && (
              <Link href="/land-calculator">
                {t(
                  "Map and save your first plot",
                  "Maasii jalqabaa kaartaa irratti kaasiitii olkaa’i",
                  "የመጀመሪያ ማሳዎን በካርታ ይሳሉና ያስቀምጡ",
                )}{" "}
                →
              </Link>
            )}
            {plots.length > 0 && !example && (
              <label>
                {t(
                  "Choose a saved plot",
                  "Maasii olkaa’ame filadhu",
                  "የተቀመጠ ማሳ ይምረጡ",
                )}
                <select
                  value={selectedId}
                  onChange={(e) => {
                    const plot = plots.find((p) => p.id === e.target.value);
                    if (!plot) return;
                    if (
                      edited.current &&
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
                    const entry = plotWorksheet(plot, saved);
                    choose(
                      plotPoint(polygon),
                      polygon,
                      entry.data,
                      entry.expert,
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
            {simulated && (
              <p className={s.notice}>
                {t("Demo boundary near Jimma. The map estimate is real. The plot test and rates are fictional.",
                  "Daangaa fakkeenyaa naannoo Jimmaa. Tilmaamni kaartaa dhugaa dha. Qorannoon maasii fi hammi galtee fakkeenya qofa.",
                  "በጅማ አቅራቢያ የተሳለ ምሳሌ ነው። የካርታው ግምት እውነተኛ ነው። የማሳው ምርመራና የግብዓት መጠኖች ለማሳያ ብቻ ናቸው።")}
              </p>
            )}
            {selectedId && !location.point && (
              <p className={s.tip}>
                {t(
                  "No boundary saved. Pin this plot on the map to check its pH.",
                  "Daangaan hin olkoofamne. pH ilaaluuf maasii kana kaartaa irratti filadhu.",
                  "የማሳ ወሰን አልተቀመጠም። pH ለማየት ማሳውን በካርታው ይምረጡ።",
                )}
              </p>
            )}
            {selectedId && choices.length > 1 && !products.length && !f.product && (
              <p role="status" className={s.tip}>
                {t(
                  "Choose a season and product below to load the matching rate.",
                  "Hamma gorfame arguuf waqtii fi galtee filadhu.",
                  "መጠኑን ለማየት ወቅቱንና ግብዓቱን ይምረጡ።",
                )}
              </p>
            )}
            {selectedId && !choices.some((row) => row.expert) && (
              <p className={s.tip}>
                {t(
                  "No matching reviewed rate for this crop and area. Submit the plot test in seasonal planning for an advisor to review.",
                  "Hammi ogeessaan mirkanaa’e hin jiru. Qorannoo maasii karoora waqtii keessatti galchi.",
                  "የተረጋገጠ መጠን የለም። የማሳ ምርመራውን በወቅታዊ ዕቅድ ያስገቡ።",
                )}{" "}
                <Link href={`/planning?plot=${encodeURIComponent(selectedId)}#soil-tests`}>
                  {t("Request or track a soil test", "Qorannoo biyyee gaafadhu ykn hordofi", "የአፈር ምርመራ ይጠይቁ ወይም ይከታተሉ")} →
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
                  value={rowIndex < 0 ? "" : String(rowIndex)}
                  onChange={(e) => {
                    if (
                      e.target.value &&
                      (!edited.current ||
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
                        plotPoint(polygon) ?? (row.plot.id === selectedId ? location.point : null),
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
            <SoilMap
              key={selectedId + String(example)}
              point={location.point}
              polygon={location.polygon}
              onPick={pin}
              state={state}
              value={f.map}
              readOnly={example}
            />
          </section>
          <section id="soil-test">
            <h2>
              <span>2</span> {t("Plot test", "Qorannoo maasii", "የማሳ ምርመራ")}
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
          <section id="purchase">
            <h2>
              <span>3</span>{" "}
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
                    onChange={(e) => {
                      edited.current = true;
                      set({ ...f, group: e.target.value });
                    }}
                  >
                    <option value="unassigned">
                      {t("Unassigned", "Hin ramadamne", "ያልተመደበ")}
                    </option>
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
        <aside id="summary">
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
          <figure className={s.phChart}>
            <figcaption>{t("Soil pH", "pH biyyee", "የአፈር pH")}</figcaption>
            {[
              [t("Map estimate", "Tilmaama kaartaa", "የካርታ ግምት"), f.map],
              [
                t("Plot test", "Qorannoo maasii", "የማሳ ምርመራ"),
                r.tested ? f.ph : "",
              ],
            ].map(([name, value]) => (
              <div key={name}>
                <span>{name}</span>
                <b>{value || "—"}</b>
                <i aria-hidden="true">
                  {value && (
                    <u style={{ left: (Number(value) / 14) * 100 + "%" }} />
                  )}
                </i>
              </div>
            ))}
            <div className={s.scale} aria-hidden="true">
              <span>0</span>
              <span>7</span>
              <span>14</span>
            </div>
            {r.difference !== null && (
              <p>
                {t(
                  "Test minus map",
                  "Garaagarummaa qorannoo fi kaartaa",
                  "የምርመራና የካርታ ልዩነት",
                )}{" "}
                <b>
                  {r.difference > 0 ? "+" : ""}
                  {r.difference} pH
                </b>
              </p>
            )}
          </figure>
          <p role="status" className={r.acid ? s.notice : s.tip}>
            {advice}
          </p>
          {reviewer && (
            <p className={s.tip}>
              {t("Reviewed by", "Kan gamaaggame", "የገመገመው")} · {reviewer}
            </p>
          )}
          {products.length ? (
            <div className={s.bundle}>
              <strong>{t("Reviewed inputs", "Galteewwan mirkanaa’an", "የተገመገሙ ግብዓቶች")}</strong>
              <dl>
                {products.map(({data, result}, index) => (
                  <div key={index}>
                    <dt>{data.product}<br/>{data.rate} kg/ha</dt>
                    <dd>{show(result.kg, "kg")}<br/>{show(result.cost, "ETB")}</dd>
                  </div>
                ))}
                <div>
                  <dt>{t("Total input cost", "Baasii galtee waliigalaa", "ጠቅላላ የግብዓት ወጪ")}</dt>
                  <dd>{show(products.reduce((sum, item) => sum + (item.result.cost ?? 0), 0), "ETB")}</dd>
                </div>
                <div><dt>{t("Yield", "Oomisha", "ምርታማነት")}</dt><dd>{show(r.yieldPerHa, "kg/ha")}</dd></div>
              </dl>
            </div>
          ) : <dl>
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
                          "Gorsa waliin walsima",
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
          </dl>}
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
