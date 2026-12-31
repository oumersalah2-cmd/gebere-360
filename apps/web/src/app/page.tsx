"use client";

import { useEffect } from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowRight, Camera, FlaskConical, Globe, Sprout } from "lucide-react";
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
          <div className={styles.intro}>
            <h1 id="home-title">{tr("Make the right call for your farm", "Maasii keetiif murtii sirrii godhi", "ለእርሻዎ ትክክለኛውን ውሳኔ ይወስኑ")}</h1>
            <p>{tr(
              "Check your soil before buying inputs, or take a crop photo to see what to check next.",
              "Galtee bituun dura biyyee kee ilaali, ykn suuraa midhaanii kaasiitii itti aansuun maal ilaaltu beeki.",
              "ግብዓት ከመግዛትዎ በፊት አፈርዎን ይመርምሩ፣ ወይም የሰብል ፎቶ አንስተው ቀጥሎ ምን ማየት እንዳለብዎ ይወቁ።",
            )}</p>
            <div className={styles.actions}>
              <Link className={styles.primary} href="/soil">
                <FlaskConical size={19} aria-hidden="true" />
                {tr("Check my soil", "Biyyee koo ilaali", "አፈሬን ልመርምር")}
                <ArrowRight size={18} aria-hidden="true" />
              </Link>
              <Link className={styles.demo} href="/demo">
                {tr("Try a sample plot", "Maasii fakkeenyaa yaali", "የምሳሌ ማሳ ይሞክሩ")}
                <ArrowRight size={17} aria-hidden="true" />
              </Link>
            </div>
          </div>
          <Link href="/gebere-vision-ai" className={styles.preview}>
            <span className={styles.photo}>
              <Image src="/images/crops/coffee.jpg" alt="" fill priority sizes="(max-width: 700px) 94vw, 480px" />
              <span className={styles.crop}>{copy("Coffee")}</span>
              <span className={styles.frame} aria-hidden="true" />
            </span>
            <span className={styles.previewLabel}>
              <span className={styles.cameraIcon}><Camera size={20} aria-hidden="true" /></span>
              <span><small>Gebere Vision AI</small><strong>{tr("Check a crop photo", "Suuraa midhaanii sakatta’i", "የሰብል ፎቶ ይመርምሩ")}</strong></span>
              <ArrowRight className={styles.previewArrow} size={19} aria-hidden="true" />
            </span>
          </Link>
        </section>
        <h2 className={styles.tasks}>{tr("What would you like to do today?", "Har’a maal gochuu barbaadda?", "ዛሬ ምን ማድረግ ይፈልጋሉ?")}</h2>
        <FarmActions />
      </main>
    </div>
  );
}
