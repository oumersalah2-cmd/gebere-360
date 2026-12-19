"use client";
import { useCopy } from "@/lib/use-copy";
import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowUpRight, Map, ScanLine, Sprout, Store, Wallet, Wheat, ChartNoAxesCombined, MapPinned } from "lucide-react";
import { apiClient } from "@/lib/api-client";
import { useSession } from "@/lib/use-session";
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
  const copy = useCopy();
  const { language } = useApp();
  const t = platformTranslations[language].dashboard;
  const tr = (en: string, om: string, am: string) => ({ en, om, am })[language];
  const signedIn = useSession();
  const [attempt, retry] = useState(0);
  const [overview, setOverview] = useState<Awaited<ReturnType<typeof getOverview>> | null>();
  useEffect(() => {
    if (!signedIn) return;
    let active = true;
    getOverview().then(
      data => { if (active) setOverview(data); },
      () => { if (active) setOverview(null); },
    );
    return () => { active = false; };
  }, [attempt, signedIn]);

  const amount = (value: number) => value.toLocaleString("en-ET", { maximumFractionDigits: 2 });
  const metrics = overview && [
    [MapPinned, t.registeredLand, overview.farms.reduce((total, farm) => total + farm.totalHectares, 0).toFixed(2), "ha", overview.plots.length + " " + t.measuredPlots],
    [Wallet, tr("Expenses","Baasii","ወጪ"), amount(overview.finance.totalCost), "ETB", "/expenses"],
    [Wheat, tr("Revenue","Galii","ገቢ"), amount(overview.finance.totalRevenue), "ETB", "/finance"],
    [ChartNoAxesCombined, tr("Estimated profit","Bu’aa tilmaamame","የተገመተ ትርፍ"), amount(overview.finance.estimatedProfit), "ETB", "/finance"],
  ] as const;
  const actions = [
    [ScanLine, "Gebere Vision AI", "/gebere-vision-ai"],
    [Map, tr("Measure land","Lafa safari","መሬት ይለኩ"), "/land-calculator"],
    [Sprout, tr("Explore crops","Midhaan ilaali","ሰብሎችን ይመልከቱ"), "/crops"],
    [Store, tr("Marketplace","Gabaa","ገበያ"), "/marketplace"],
  ] as const;

  return (
    <div className="farm-overview mx-auto max-w-6xl space-y-7 text-[#153f2e]">
      <section className="rounded-3xl bg-[#153f2e] bg-[linear-gradient(90deg,#123c2c_12%,#123c2cf5_40%,#123c2c22),url('/images/ethiopian_farmer_terrace.jpg')] bg-cover bg-[center_34%] p-6 text-white sm:p-9">
        <h1 className="font-serif text-4xl tracking-tight sm:text-5xl">{tr("Farm overview","Haala maasii","የእርሻ አጠቃላይ እይታ")}</h1>
        <p className="mt-3 max-w-sm text-sm leading-relaxed">{tr("Track your land, spending and harvest income across all farms.","Lafa, baasii fi galii midhaanii maasii hunda irraa hordofi.","የሁሉንም እርሻዎች መሬት፣ ወጪና የምርት ገቢ ይከታተሉ።")}</p>
        <Link className="mt-6 inline-flex items-center gap-2 rounded-full bg-[#edf6cf] px-5 py-3 text-sm font-semibold text-[#153f2e] hover:bg-white" href={signedIn ? "/farms" : "/auth/login"}>
          {signedIn ? t.goToFarm : tr("Sign in to see your records","Galmee kee ilaaluuf seeni","መረጃዎን ለማየት ይግቡ")} <ArrowUpRight size={17}/>
        </Link>
      </section>
      {signedIn && (metrics ? (
        <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {metrics.map(([Icon, label, value, unit, detail]) => (
            <Link key={label} href={unit === "ha" ? "/farms" : detail} className="min-w-0 rounded-2xl border border-[#dce5da] bg-white p-5 hover:border-green-700">
              <div className="flex items-center gap-2 text-sm font-medium"><Icon size={18}/>{copy(label)}</div>
              <div className="mt-4 text-2xl font-bold tracking-tight wrap-anywhere tabular-nums">{value} <span className="text-sm font-medium text-gray-600">{copy(unit)}</span></div>
              {unit === "ha" && <p className="mt-1 text-xs text-gray-600">{detail}</p>}
            </Link>
          ))}
        </section>
      ) : overview === null ? (
        <div role="alert" className="rounded-xl border border-amber-200 bg-amber-50 p-5">
          {tr("Farm records are unavailable. Check your connection or sign in again.","Galmeen maasii hin argamne. Intarneetii ilaali ykn irra deebi’ii seeni.","የእርሻ መረጃ አልተገኘም። ግንኙነትዎን ያረጋግጡ ወይም እንደገና ይግቡ።")}
          <button className="mx-3 font-semibold underline" onClick={() => { setOverview(undefined); retry(n => n + 1); }}>{tr("Retry","Irra deebi’i","እንደገና ይሞክሩ")}</button>
          <Link className="underline" href="/auth/login">{tr("Sign in","Seeni","ይግቡ")}</Link>
        </div>
      ) : <p role="status">{tr("Loading farm records…","Galmeen maasii fe’amaa jira…","የእርሻ መረጃ በመጫን ላይ…")}</p>)}
      <section>
        <h2 className="mb-4 font-serif text-3xl">{tr("Farm tools","Meeshaalee qonnaa","የእርሻ መሣሪያዎች")}</h2>
        <div className="farm-actions grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {actions.map(([Icon, label, href]) => (
            <Link key={href} href={href} className="relative flex flex-col items-start gap-4 rounded-2xl border border-[#dce5da] bg-white p-4 font-semibold hover:border-green-700">
              <Icon className="rounded-xl bg-[#eaf3dc] p-3" size={46}/>{copy(label)}<ArrowUpRight className="absolute top-5 right-5" size={18}/>
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}
