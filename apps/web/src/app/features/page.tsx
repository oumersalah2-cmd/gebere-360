"use client";
import { useCopy } from "@/lib/use-copy";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { useApp } from "@/context/AppContext";
import { farmNavigation } from "@/lib/farm-navigation";

export default function FeaturesPage() {
  const copy = useCopy();
  const { language } = useApp();
  const { navItems, groups } = farmNavigation(language);
  return (
    <div className="mx-auto max-w-6xl space-y-8">
      <h1>{{en:"All farm tools", om:"Meeshaalee qonnaa hunda", am:"ሁሉም የእርሻ መሣሪያዎች"}[language]}</h1>
      {Object.entries(groups).map(([start, title]) => {
        const index = navItems.findIndex(item => item.href === start);
        const next = navItems.findIndex((item,i) => i > index && groups[item.href]);
        return <section key={start}>
          <h2 className="mb-3 text-lg font-semibold">{copy(title)}</h2>
          <div className="farm-actions grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {navItems.slice(index, next === -1 ? undefined : next).map(({href, name, icon: Icon}) =>
              <Link key={href} href={href} className="relative flex flex-col items-start gap-5 rounded-2xl border border-[#dce5da] bg-white p-5 font-semibold">
                <Icon size={46} className="rounded-xl p-3 bg-[#eaf3dc]"/>{copy(name)}
                <ArrowUpRight size={18} className="absolute top-5 right-5"/>
              </Link>
            )}
          </div>
        </section>;
      })}
    </div>
  );
}
