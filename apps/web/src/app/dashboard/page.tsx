"use client";
import { useCopy } from "@/lib/use-copy";
import { useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowUpRight,
  ClipboardList,
  FlaskConical,
  Map,
  ScanLine,
  Sprout,
  Store,
  Wallet,
  Wheat,
  ChartNoAxesCombined,
  MapPinned,
} from "lucide-react";
import { apiClient } from "@/lib/api-client";
import styles from "./dashboard.module.css";
import { useDiagnosisSessionScope } from "@/lib/use-session";
import { useApp } from "@/context/AppContext";
import { platformTranslations } from "@/lib/i18n";

async function getOverview() {
  const [farms, finance, plots] = await Promise.all([
    apiClient.getFarms(true),
    apiClient.getFinanceSummary(),
    apiClient.getLandRecords(undefined, true),
  ]);
  return { farms, finance, plots };
}

export default function DashboardPage() {
  const scope = useDiagnosisSessionScope();
  return (
    <Overview
      key={scope}
      signedIn={scope !== "guest" && scope !== "invalid-session"}
    />
  );
}

function Overview({ signedIn }: { signedIn: boolean }) {
  const copy = useCopy();
  const { language } = useApp();
  const t = platformTranslations[language].dashboard;
  const tr = (en: string, om: string, am: string) => ({ en, om, am })[language];

  const [attempt, retry] = useState(0);
  const [overview, setOverview] = useState<Awaited<
    ReturnType<typeof getOverview>
  > | null>();
  useEffect(() => {
    if (!signedIn) return;
    let active = true;
    getOverview().then(
      (data) => {
        if (active) setOverview(data);
      },
      () => {
        if (active) setOverview(null);
      },
    );
    return () => {
      active = false;
    };
  }, [attempt, signedIn]);

  const amount = (value: number) =>
    value.toLocaleString("en-ET", { maximumFractionDigits: 2 });
  const metrics =
    overview &&
    ([
      [
        MapPinned,
        t.registeredLand,
        overview.farms
          .reduce((total, farm) => total + farm.totalHectares, 0)
          .toFixed(2),
        "ha",
        overview.plots.length + " " + t.measuredPlots,
      ],
      [
        Wallet,
        tr("Expenses", "Baasii", "ወጪ"),
        amount(overview.finance.totalCost),
        "ETB",
        "/expenses",
      ],
      [
        Wheat,
        tr("Revenue", "Galii", "ገቢ"),
        amount(overview.finance.totalRevenue),
        "ETB",
        "/finance",
      ],
      [
        ChartNoAxesCombined,
        tr("Estimated profit", "Bu’aa tilmaamame", "የተገመተ ትርፍ"),
        amount(overview.finance.estimatedProfit),
        "ETB",
        "/finance",
      ],
    ] as const);
  const totalArea =
    overview?.plots.reduce((sum, p) => sum + p.areaHectares, 0) ?? 0;
  const actions = [
    [FlaskConical, tr("Soil guide", "Gorsa biyyee", "የአፈር መመሪያ"), "/soil"],
    [
      ClipboardList,
      tr("Seasonal planning", "Karoora waqtii", "ወቅታዊ ዕቅድ"),
      "/planning",
    ],
    [ScanLine, "Gebere Vision AI", "/gebere-vision-ai"],
    [Map, tr("Measure land", "Lafa safari", "መሬት ይለኩ"), "/land-calculator"],
    [Sprout, tr("Explore crops", "Midhaan ilaali", "ሰብሎችን ይመልከቱ"), "/crops"],
    [Store, tr("Marketplace", "Gabaa", "ገበያ"), "/marketplace"],
  ] as const;

  return (
    <div className={styles.root}>
      <div className={styles.hero}>
        <small>
          <Sprout size={18} /> Gebere 360
        </small>
        <h1 className="text-white">
          {tr("Farm overview", "Haala maasii", "የእርሻ አጠቃላይ እይታ")}
        </h1>
        <p>
          {tr(
            "Check your plots, plan inputs and track farm income.",
            "Maasii kee ilaali, galtee karoorfadhu, galii qonnaa hordofi.",
            "ማሳዎችዎን ይመልከቱ፣ ግብዓት ያቅዱ፣ የእርሻ ገቢን ይከታተሉ።",
          )}
        </p>
        <Link href={signedIn ? "/farms" : "/auth/login"}>
          {signedIn
            ? t.goToFarm
            : tr(
                "Sign in to see your records",
                "Galmee kee ilaaluuf seeni",
                "መረጃዎን ለማየት ይግቡ",
              )}{" "}
          <ArrowUpRight size={17} />
        </Link>
      </div>
      {signedIn &&
        (metrics ? (
          <section className={styles.metrics}>
            {metrics.map(([Icon, label, value, unit, detail]) => (
              <Link key={label} href={unit === "ha" ? "/farms" : detail}>
                <div>
                  <Icon size={18} />
                  {copy(label)}
                </div>
                <strong>
                  {value} <small>{unit}</small>
                </strong>
                {unit === "ha" && <p>{detail}</p>}
              </Link>
            ))}
          </section>
        ) : overview === null ? (
          <div
            role="alert"
            className="rounded-xl border border-amber-200 bg-amber-50 p-5"
          >
            {tr(
              "Farm records are unavailable. Check your connection or sign in again.",
              "Galmeen maasii hin argamne. Intarneetii ilaali ykn irra deebi’ii seeni.",
              "የእርሻ መረጃ አልተገኘም። ግንኙነትዎን ያረጋግጡ ወይም እንደገና ይግቡ።",
            )}
            <button
              className="mx-3 font-semibold underline"
              onClick={() => {
                setOverview(undefined);
                retry((n) => n + 1);
              }}
            >
              {tr("Retry", "Irra deebi’i", "እንደገና ይሞክሩ")}
            </button>
            <Link className="underline" href="/auth/login">
              {tr("Sign in", "Seeni", "ይግቡ")}
            </Link>
          </div>
        ) : (
          <p role="status">
            {tr(
              "Loading farm records…",
              "Galmeen maasii fe’amaa jira…",
              "የእርሻ መረጃ በመጫን ላይ…",
            )}
          </p>
        ))}
      <div className={styles.panels}>
        <section>
          <h2>{tr("Farm tools", "Meeshaalee qonnaa", "የእርሻ መሣሪያዎች")}</h2>
          <div className={styles.tools}>
            {actions.map(([Icon, label, href]) => (
              <Link key={href} href={href}>
                <Icon size={40} />
                {label}
                <ArrowUpRight size={16} />
              </Link>
            ))}
          </div>
        </section>
        {overview && (
          <section className={styles.plots}>
            <h2>{tr("Measured plots", "Maasii safaraman", "የተለኩ ማሳዎች")}</h2>
            {overview.plots.length > 0 ? (
              <>
                <p>
                  {tr(
                    "Select a plot to open its soil guide.",
                    "Gorsa biyyee banuuf maasii filadhu.",
                    "የአፈር መመሪያውን ለማየት ማሳ ይምረጡ።",
                  )}
                </p>
                {overview.plots.map((plot) => (
                  <Link
                    href={"/soil?plot=" + encodeURIComponent(plot.id)}
                    key={plot.id}
                  >
                    <span>{plot.plotName}</span>
                    <b>{Number(plot.areaHectares.toFixed(4))} ha</b>
                    <i aria-hidden="true">
                      <u
                        style={{
                          width:
                            (totalArea
                              ? (plot.areaHectares / totalArea) * 100
                              : 0) + "%",
                        }}
                      />
                    </i>
                  </Link>
                ))}
                <div>
                  {tr(
                    "Total measured area",
                    "Bal’ina safarame waliigalaa",
                    "ጠቅላላ የተለካ ስፋት",
                  )}{" "}
                  <b>{Number(totalArea.toFixed(4))} ha</b>
                </div>
              </>
            ) : (
              <Link href="/land-calculator">
                {tr(
                  "Measure your first plot",
                  "Maasii jalqabaa safari",
                  "የመጀመሪያ ማሳዎን ይለኩ",
                )}{" "}
                <ArrowUpRight size={18} />
              </Link>
            )}
          </section>
        )}
      </div>
    </div>
  );
}
