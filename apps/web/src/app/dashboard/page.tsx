"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, FlaskConical, MapPinned, Sprout } from "lucide-react";
import type { LandRecord } from "@gebere/shared";
import FarmActions from "@/components/FarmActions";
import { useApp } from "@/context/AppContext";
import { apiClient } from "@/lib/api-client";

export default function DashboardPage() {
  const { language } = useApp();
  const tr = (en: string, om: string, am: string) => ({ en, om, am })[language];
  const [attempt, retry] = useState(0);
  const [plots, setPlots] = useState<LandRecord[] | null>();

  useEffect(() => {
    let active = true;
    apiClient.getLandRecords(undefined, true).then(
      data => { if (active) setPlots(data); },
      () => { if (active) setPlots(null); },
    );
    return () => { active = false; };
  }, [attempt]);

  const addPlot = tr("Measure a plot", "Maasii safari", "ማሳ ይለኩ");
  const button = "inline-flex min-h-11 items-center justify-center gap-2 rounded-xl px-4 py-2 font-semibold";
  return (
    <div className="mx-auto max-w-6xl space-y-5">
      <header className="rounded-3xl bg-[#164635] p-5 text-white sm:p-8">
        <h1 className="flex items-center gap-3 font-bold text-white"><Sprout aria-hidden="true" />{tr("My Farm", "Maasii koo", "ማሳዬ")}</h1>
        <div className="mt-4 flex flex-wrap gap-2">
          <Link className={button + " bg-[#e4f1dc] text-[#164635]"} href="/planning#soil-tests">
            <FlaskConical size={18} aria-hidden="true" />{tr("Soil tests and input plans", "Qorannoo biyyee fi karoora galtee", "የአፈር ምርመራና የግብዓት ዕቅድ")}
          </Link>
          <Link className={button + " border border-white/40 text-white"} href="/farms">
            {tr("My farms and plots", "Maasiiwwan koo", "እርሻዎቼና ማሳዎቼ")} <ArrowRight size={16} aria-hidden="true" />
          </Link>
        </div>
      </header>
      <FarmActions />
      <section className="rounded-2xl border border-[#dce6d9] bg-white p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="flex items-center gap-2 font-bold text-[#164635]">
            <MapPinned size={20} aria-hidden="true" />{tr("Saved plots", "Maasiiwwan galmaa’an", "የተቀመጡ ማሳዎች")}
          </h2>
          <Link href="/land-calculator" className={button + " bg-[#eef5e8] text-[#164635]"}>{addPlot}</Link>
        </div>
        {plots === undefined ? (
          <p role="status" className="my-3">{tr("Loading plots…", "Maasiiwwan fe’aa jirra…", "ማሳዎች በመጫን ላይ…")}</p>
        ) : plots === null ? (
          <p role="alert" className="my-3">
            {tr("Could not load plots.", "Maasiiwwan fe’uu hin dandeenye.", "ማሳዎችን መጫን አልተቻለም።")}{" "}
            <button className="font-semibold underline" onClick={() => { setPlots(undefined); retry(n => n + 1); }}>
              {tr("Try again", "Irra deebi’i", "እንደገና ይሞክሩ")}
            </button>
          </p>
        ) : plots.length ? (
          <ul className="mt-2 divide-y divide-[#dce6d9]">
            {plots.slice(0, 5).map(plot => (
              <li key={plot.id}>
                <Link href={"/soil?plot=" + encodeURIComponent(plot.id)} className="flex min-h-12 flex-wrap items-center justify-between gap-3 py-2 font-semibold text-[#164635] hover:underline">
                  <span className="break-all">{plot.plotName}</span>
                  <span>{Number(plot.areaHectares.toFixed(4))} ha <ArrowRight className="ml-1 inline" size={16} aria-hidden="true" /></span>
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <p className="my-3">{tr("Measure your first plot to see it here.", "Asitti ilaaluuf maasii jalqabaa safari.", "የመጀመሪያውን ማሳ እዚህ ለማየት ይለኩ።")}</p>
        )}
      </section>
    </div>
  );
}
