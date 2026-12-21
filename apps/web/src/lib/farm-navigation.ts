import { FlaskConical, Calculator, Home, LayoutDashboard, Wallet, ShoppingBag, ScanLine, ShieldCheck, ChartNoAxesCombined, ClipboardList, TrendingUp, Sprout } from "lucide-react";
import type { Language } from "./i18n";

export function farmNavigation(language: Language) {
  const navItems = [
    {
      name: language === "om" ? "Daashboordii" : language === "am" ? "ዳሽቦርድ" : "Dashboard",
      href: "/dashboard",
      icon: LayoutDashboard,
    },
    {
      name: language === "om" ? "Maasii Koo" : language === "am" ? "ማሳዬ" : "My Farm",
      href: "/farms",
      icon: Home,
    },
    {
      name: language === "om" ? "Shakallii Lafaa" : language === "am" ? "የመሬት ስሌት" : "Land Calculator",
      href: "/land-calculator",
      icon: Calculator,
    },
    {
      name: language === "om" ? "Gorsa biyyee" : language === "am" ? "የአፈር ምክር" : "Soil guide",
      href: "/soil",
      icon: FlaskConical,
    },
    {
      name: language === "om" ? "Karoora Galtee" : language === "am" ? "የግብዓት ዕቅድ" : "Input Planning",
      href: "/planning",
      icon: ClipboardList,
    },
    {
      name: language === "om" ? "Oomishaalee" : language === "am" ? "ሰብሎች" : "Crops",
      href: "/crops",
      icon: Sprout,
    },
    {
      name: "Gebere Vision AI",
      href: "/gebere-vision-ai",
      icon: ScanLine,
    },
    {
      name: language === "om" ? "Eegumsa Oomishaa" : language === "am" ? "የሰብል ጥበቃ" : "Crop Protection",
      href: "/crop-protection",
      icon: ShieldCheck,
    },
    {
      name: language === "om" ? "Fayinaansii" : language === "am" ? "ፋይናንስ" : "Finances",
      href: "/finance",
      icon: ChartNoAxesCombined,
    },
    {
      name: language === "om" ? "Baasiiwwan" : language === "am" ? "ወጪዎች" : "Expenses",
      href: "/expenses",
      icon: Wallet,
    },
    {
      name: language === "om" ? "Gabaa" : language === "am" ? "ገበያ" : "Marketplace",
      href: "/marketplace",
      icon: ShoppingBag,
    },
    {name: language === "om" ? "Herrega bu’aa" : language === "am" ? "የትርፍ ስሌት" : "Profit calculator", href: "/profit-calculator", icon: TrendingUp},
  ];

  const groups: Record<string, string> = {
    "/dashboard": {en:"Farm",om:"Maasii",am:"እርሻ"}[language],
    "/crops": {en:"Crop care",om:"Kunuunsa midhaanii",am:"የሰብል እንክብካቤ"}[language],
    "/finance": {en:"Business",om:"Daldala",am:"ንግድ"}[language],
  };
  return {navItems, groups};
}
