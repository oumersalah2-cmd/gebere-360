import type { Language } from "./i18n";

// Keep canonical catalogue keys untouched. Localize aliases in generated prose too.
const terms: [RegExp, string, string][] = [
  [/\bhealthy (?:maize|corn)(?: stand)?\b/gi, "Boqqolloo fayyaa qabu", "ጤናማ በቆሎ"],
  [/\bkebele\b/gi, "ganda", "ቀበሌ"],
  [/\b(?:maize|corn) rust \(type uncertain\)/gi, "Waagii boqqolloo (gosti hin mirkanoofne)", "የበቆሎ ዝገት (ዓይነቱ አልተረጋገጠም)"],
  [/\b(?:maize |corn )?common (?:maize |corn )?rust\b/gi, "Waagii baramaa", "የተለመደ ዝገት"],
  [/\bsouthern (?:maize |corn )?rust\b/gi, "Waagii kibbaa", "የደቡብ ዝገት"],
  [/\b(?:maize |corn )?gr[ae]y leaf spot(?: of maize)?\b/gi, "Tuqaa daalacha baalaa", "ግራጫ የቅጠል ነጠብጣብ"],
  [/\bnorthern (?:corn |maize )?leaf blight\b/gi, "Gubaa baala boqqolloo kaabaa", "የሰሜን በቆሎ ቅጠል ቃጠሎ"],
  [/\b(?:maize|corn) rust\b/gi, "Waagii boqqolloo", "የበቆሎ ዝገት"],
  [/\bpustules?\b/gi, "dhiita’uu xixiqqaa", "ትንንሽ እብጠቶች"],
  [/\blesions?\b/gi, "madaa", "ቁስሎች"],
  [/\bfungicides?\b/gi, "qoricha fangasii", "ፀረ ፈንገስ"],
  [/\bcrop rotation\b/gi, "midhaan wal jijjiiranii facaasuu", "ሰብል ማፈራረቅ"],
];

export function diagnosisText(value: string, language: Language) {
  if (language === "en") return value;
  for (const [pattern, om, am] of terms) {
    value = value.replace(pattern, language === "om" ? om : am);
  }
  return value;
}

// Compression can switch the top maize prediction between these look-alikes.
// Keep the model's original name for the adviser, including in stored history.
export function maizeLookalikes(crop: string | undefined, name: string, language: Language) {
  if (!/^(maize|corn)$/i.test(crop?.trim() ?? "") ||
      !/\b(?:gr[ae]y leaf spot|northern (?:corn |maize )?leaf blight)\b/i.test(name)) return null;
  return {
    en: "Gray leaf spot or northern corn leaf blight",
    om: "Tuqaa daalacha baalaa ykn gubaa baala boqqolloo kaabaa",
    am: "ግራጫ የቅጠል ነጠብጣብ ወይም የሰሜን በቆሎ ቅጠል ቃጠሎ",
  }[language];
}
