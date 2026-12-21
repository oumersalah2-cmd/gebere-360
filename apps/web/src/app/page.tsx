"use client";
import { useEffect } from "react";
import { preload } from "react-dom";
import { regionsUrl, apiClient } from "@/lib/api-client";
import { useCopy } from "@/lib/use-copy";
import Image from "next/image";
import Link from "next/link";
import { ArrowRight, ArrowUpRight, ChevronDown, Globe, Map, ScanLine, Sprout, FlaskConical } from "lucide-react";
import { useApp } from "@/context/AppContext";
import { SUPPORTED_LANGUAGES, type Language } from "@/lib/i18n";
import { useSession } from "@/lib/use-session";
import styles from "./home.module.css";

export default function Home() {
  preload(regionsUrl, { as: "fetch", crossOrigin: "anonymous" });
  // Start the public location request while the visitor chooses a tool.
  useEffect(() => { void apiClient.getRegions().catch(() => {}); }, []);
  const copy = useCopy();
  const signedIn = useSession();
  const { language, setLanguage } = useApp();
  const tr = (en: string, om: string, am: string) => ({ en, om, am })[language];
  const dashboard = tr("Dashboard", "Daashboordii", "ዳሽቦርድ");
  const market = tr("Marketplace", "Gabaa", "ገበያ");
  const tools = tr("Farm tools", "Meeshaalee qonnaa", "የእርሻ መሣሪያዎች");
  const cards = [
    { icon: ScanLine, href: "/gebere-vision-ai", title: "Gebere Vision AI",
      text: tr("Check a crop photo for signs of disease.", "Suuraa midhaanii irraa mallattoo dhukkubaa sakatta’i.", "በሰብል ፎቶ ላይ የበሽታ ምልክቶችን ይፈልጉ።") },
    { icon: Map, href: "/land-calculator", title: tr("Land calculator", "Safartuu lafaa", "የመሬት ስሌት"),
      text: tr("Map a plot and measure its area.", "Daangaa maasii kaasiitii bal’ina isaa safari.", "የማሳዎን ወሰን ይሳሉና ስፋቱን ይለኩ።") },
    { icon: FlaskConical, href: "/soil", title: tr("Soil & input guide","Gorsa biyyee fi galtee","የአፈርና የግብዓት መመሪያ"),
      text: tr("Check a soil test and calculate what to buy.","Qorannoo biyyee ilaalii hamma bittu shallagi.","የአፈር ምርመራ ይመልከቱ፣ የግዢ መጠን ያስሉ።") },
    { icon: Sprout, href: "/planning", title: tr("Input planning","Karoora galtee","የግብዓት ዕቅድ"),
      text: tr("Plan supplies for each field and season.","Galtee maasii fi waqtii hundaaf karoorfadhu.","ለእያንዳንዱ ማሳና ወቅት ግብዓት ያቅዱ።") },
  ];
  return (
    <div className={styles.home}>
      <header className={styles.bar}>
        <Link href="/" className={styles.brand}><Sprout size={36} strokeWidth={2.4}/>Gebere <span>360</span></Link>
        <nav>
          <Link href="/dashboard">{dashboard}</Link>
          <a href="#tools">{tools}</a>
          <Link href="/marketplace">{market}</Link>
        </nav>
        <label className={styles.language}>
          <Globe size={17}/>{language.toUpperCase()}<ChevronDown size={14}/>
          <select aria-label={copy("Language")} value={language} onChange={e => setLanguage(e.target.value as Language)}>
            {SUPPORTED_LANGUAGES.map(l => <option key={l.code} value={l.code}>{l.nativeLabel}</option>)}
          </select>
        </label>
        <Link className={styles.login} href={signedIn ? "/profile" : "/auth/login"}>{copy(signedIn ? tr("Profile", "Eenyummaa", "መገለጫ") : tr("Sign in", "Seeni", "ይግቡ"))}</Link>
      </header>
      <main>
        <section className={styles.hero}>
          <Image className={styles.art} src="/images/ethiopian_farmer_terrace.jpg" alt="" fill priority sizes="100vw"/>
          <div className={styles.copy}>
            <div className={styles.label}><span/>{tr("Built for Ethiopian farmers","Qonnaan bultoota Itoophiyaaf","ለኢትዮጵያ አርሶ አደሮች")}</div>
            <h1>{tr("Know your soil.","Biyyee kee beeki.","አፈርዎን ይወቁ።")}<br/><em>{tr("Plan your harvest.","Oomisha kee karoorfadhu.","ምርትዎን ያቅዱ።")}</em></h1>
            <p>{tr("Use your plot’s soil test to plan input purchases, check a sick leaf and track costs through harvest.","Qorannoo biyyee maasii keetiin bittaa galtee karoorfadhu, baala dhukkubsate sakatta’i, baasii hanga oomishaatti hordofi.","በማሳዎ የአፈር ምርመራ የግብዓት ግዢ ያቅዱ፣ የታመመ ቅጠል ይመርምሩ፣ እስከ ምርት ወጪን ይከታተሉ።")}</p>
            <div className={styles.actions}>
              <Link href="/soil">{tr("Check my soil","Biyyee koo ilaali","አፈሬን ልመርምር")}<ArrowRight size={18}/></Link>
              <Link href="/gebere-vision-ai"><ScanLine size={19}/>{tr("Scan a crop","Midhaan sakatta’i","ሰብል ይቃኙ")}</Link>
            </div>
          </div>
        </section>
        <section id="tools" className={styles.tools}>
          <div className={styles.heading}><h2>{tools}</h2><Link href="/features">{tr("View all tools","Hunda ilaali","ሁሉንም ይመልከቱ")} <ArrowRight size={16}/></Link></div>
          <Link className={styles.mobileDashboard} href="/dashboard">{dashboard} <ArrowUpRight size={16}/></Link>
          <div className={styles.grid}>
            {cards.map(({icon: Icon, href, title, text}) => <Link href={href} key={href}>
              <div><Icon size={24}/></div><ArrowUpRight size={19}/>
              <h3>{copy(title)}</h3><p>{copy(text)}</p>
            </Link>)}
          </div>
        </section>
      </main>
      <footer className={styles.footer}>
        <Link href="/" className={styles.brand}><Sprout size={26}/>Gebere <span>360</span></Link>
        <Link href="/finance">{tr("Finances","Faayinaansii","ፋይናንስ")}</Link>
        <Link href="/farms">{tr("My farm", "Maasii koo", "ማሳዬ")}</Link>
        <Link href="/crops">{tr("Crops", "Midhaan", "ሰብሎች")}</Link>
        <Link href="/profit-calculator">{tr("Profit calculator", "Herrega bu’aa", "የትርፍ ስሌት")}</Link>
      </footer>
    </div>
  );
}
