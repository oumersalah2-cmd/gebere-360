import { Calculator, Camera, ClipboardList, FlaskConical, LayoutDashboard, Map, ShieldCheck, ShoppingBag, Sprout, Wallet, Wheat } from "lucide-react";
import type { Language } from "./i18n";

export function farmNavigation(language: Language) {
  const tr = (en: string, om: string, am: string) => ({ en, om, am })[language];
  return [
    {
      id: "farm", name: tr("My Farm", "Maasii koo", "ማሳዬ"), icon: Sprout,
      href: "/dashboard", action: tr("Check my soil", "Biyyee koo ilaali", "አፈሬን ልመርምር"), actionHref: "/soil",
      description: tr("Check soil, measure plots and plan what to buy.", "Biyyee ilaali, maasii safari, waan bittu karoorfadhu.", "አፈር ይመርምሩ፣ ማሳ ይለኩ፣ የሚገዙትን ያቅዱ።"),
      tools: [
        { href: "/dashboard", name: tr("Farm overview", "Haala maasii", "የእርሻ አጠቃላይ እይታ"), icon: LayoutDashboard },
        { href: "/farms", name: tr("My farms and plots", "Maasiiwwan koo", "እርሻዎቼና ማሳዎቼ"), icon: Sprout },
        { href: "/soil", name: tr("Soil guide", "Gorsa biyyee", "የአፈር መመሪያ"), icon: FlaskConical },
        { href: "/land-calculator", name: tr("Measure land", "Lafa safari", "መሬት ይለኩ"), icon: Map },
        { href: "/planning", name: tr("Soil tests and input plans", "Qorannoo biyyee fi karoora galtee", "የአፈር ምርመራና የግብዓት ዕቅድ"), icon: ClipboardList },
      ],
    },
    {
      id: "health", name: tr("Crop Health", "Fayyaa midhaanii", "የሰብል ጤና"), icon: Camera,
      href: "/gebere-vision-ai", action: tr("Check my crop", "Midhaan koo ilaali", "ሰብሌን ልመርምር"), actionHref: "/gebere-vision-ai",
      description: tr("Check a leaf photo and learn what to do next.", "Suuraa baalaa ilaali, itti aansuun maal akka gootu beeki.", "የቅጠል ፎቶ ይመርምሩና ቀጥሎ ምን ማድረግ እንዳለብዎ ይወቁ።"),
      tools: [
        { href: "/gebere-vision-ai", name: tr("Check a crop photo", "Suuraa midhaanii sakatta’i", "የሰብል ፎቶ ይመርምሩ"), icon: Camera },
        { href: "/crop-protection", name: tr("Crop protection", "Eegumsa midhaanii", "የሰብል ጥበቃ"), icon: ShieldCheck },
        { href: "/crops", name: tr("Crop guide", "Qajeelfama midhaanii", "የሰብል መመሪያ"), icon: Wheat },
      ],
    },
    {
      id: "money", name: tr("My Money", "Maallaqa koo", "ገንዘቤ"), icon: Wallet,
      href: "/finance", action: tr("Calculate my profit", "Bu’aa koo shallagi", "ትርፌን ላስላ"), actionHref: "/profit-calculator",
      description: tr("Work out profit and keep track of farm costs.", "Bu’aa shallagi, baasii qonnaa hordofi.", "ትርፍ ያስሉ፣ የእርሻ ወጪዎችን ይከታተሉ።"),
      tools: [
        { href: "/finance", name: tr("Income and costs", "Galii fi baasii", "ገቢና ወጪ"), icon: Wallet },
        { href: "/expenses", name: tr("Expenses", "Baasii", "ወጪዎች"), icon: Wallet },
        { href: "/profit-calculator", name: tr("Profit calculator", "Shallaggii bu’aa", "የትርፍ ስሌት"), icon: Calculator },
      ],
    },
    {
      id: "market", name: tr("Market", "Gabaa", "ገበያ"), icon: ShoppingBag,
      href: "/marketplace", action: tr("Buy or sell", "Biti ykn gurguri", "ይግዙ ወይም ይሽጡ"), actionHref: "/marketplace",
      description: tr("Find produce or list your harvest for buyers.", "Oomisha barbaadi ykn oomisha kee gurgurtaaf galchi.", "ምርት ይፈልጉ ወይም ምርትዎን ለሽያጭ ያቅርቡ።"),
      tools: [{ href: "/marketplace", name: tr("Marketplace", "Gabaa", "ገበያ"), icon: ShoppingBag }],
    },
  ];
}
