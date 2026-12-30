"use client";

import { useEffect } from "react";
import Image from "next/image";
import Link from "next/link";
import { Globe, Sprout } from "lucide-react";
import FarmActions from "@/components/FarmActions";
import { apiClient } from "@/lib/api-client";
import { useApp } from "@/context/AppContext";
import { SUPPORTED_LANGUAGES, type Language } from "@/lib/i18n";
import { useSession } from "@/lib/use-session";
import { useCopy } from "@/lib/use-copy";
import styles from "./home.module.css";

export default function Home() {
  useEffect(() => { void apiClient.getRegions().catch(() => {}); }, []);
  const copy = useCopy();
  const signedIn = useSession();
  const { language, setLanguage } = useApp();
  const tr = (en: string, om: string, am: string) => ({ en, om, am })[language];

  return (
    <div className={styles.home}>
      <header className={styles.bar}>
        <Link href="/" className={styles.brand}><Sprout size={28} aria-hidden="true" /> Gebere 360</Link>
        <label className={styles.language}>
          <Globe size={17} aria-hidden="true" />
          <select aria-label={copy("Language")} value={language} onChange={event => setLanguage(event.target.value as Language)}>
            {SUPPORTED_LANGUAGES.map(item => <option key={item.code} value={item.code}>{item.nativeLabel}</option>)}
          </select>
        </label>
        <Link className={styles.login} href={signedIn ? "/dashboard" : "/auth/login"}>{copy(signedIn ? "My Farm" : "Sign in")}</Link>
      </header>
      <main className={styles.content}>
        <section className={styles.hero} aria-labelledby="home-title">
          <Image className={styles.art} src="/images/ethiopian_farmer_terrace.jpg" alt="" fill priority sizes="(max-width: 700px) 100vw, 1100px" />
          <div className={styles.intro}>
            <h1 id="home-title">{tr("What would you like to do today?", "Har’a maal gochuu barbaadda?", "ዛሬ ምን ማድረግ ይፈልጋሉ?")}</h1>
          </div>
        </section>
        <FarmActions />
      </main>
    </div>
  );
}
