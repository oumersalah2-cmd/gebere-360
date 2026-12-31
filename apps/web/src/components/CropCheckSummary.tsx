import { useApp } from "@/context/AppContext";
import { maizeLookalikes } from "@/lib/diagnosis-text";
import type { DiagnosisResult } from "@gebere/shared";

export default function CropCheckSummary({ result }: { result: DiagnosisResult }) {
  const { language } = useApp();
  const tr = (en: string, om: string, am: string) => ({ en, om, am })[language];
  const healthy = result.status === "healthy";
  const photo = result.method === "image";
  const urgent = photo && ["Critical", "High"].includes(result.severity);
  const name = result.diseaseName.toLowerCase();
  const lookalikes = photo && !healthy && maizeLookalikes(result.crop, result.diseaseName, language);
  const sign = healthy ? null
    : lookalikes ? tr(
      "These two diseases can look alike in a photo. Show both sides of the leaf to a local farm adviser before buying or spraying anything.",
      "Dhukkuboonni lamaan kun suuraa irratti wal fakkaachuu danda’u. Qoricha bituu ykn biifuu dura gama baalaa lamaan ogeessa qonnaa naannoo keetti agarsiisi.",
      "ሁለቱ በሽታዎች በፎቶ ሊመሳሰሉ ይችላሉ። መድኃኒት ከመግዛትዎ ወይም ከመርጨትዎ በፊት የቅጠሉን ሁለቱንም ጎኖች ለአካባቢዎ የእርሻ ባለሙያ ያሳዩ።",
    )
    : result.crop.toLowerCase() === "maize" && name.includes("rust") ? tr("Look for raised orange or brown spots on both sides of a leaf.", "Fuula baalaa lamaan irratti tuqaalee ol ka’an, burtukaana ykn bunni fakkaatan ilaali.", "በቅጠሉ ሁለት ገጽ ላይ ትንሽ ከፍ ያሉ ብርቱካናማ ወይም ቡናማ ነጠብጣቦችን ይፈልጉ።")
    : name.includes("leaf spot") && /gr[ae]y/.test(name) ? tr("Look for long gray or brown patches with straight edges between the leaf veins.", "Gidduu sararoota baalaa irratti tuqaalee dheeraa daalacha ykn bunni fakkaatan ilaali.", "በቅጠሉ ሥሮች መካከል ቀጥ ያለ ጠርዝ ያላቸው ረጅም ግራጫ ወይም ቡናማ ምልክቶችን ይፈልጉ።")
    : tr("Check nearby plants for the same marks, yellow leaves or wilting.", "Biqiltoota dhihoo irratti mallattoo walfakkaatu, baala keelloo ykn goguu ilaali.", "በአጠገብ ያሉ ተክሎች ተመሳሳይ ምልክት፣ የቢጫ ቅጠል ወይም መጠውለግ እንዳለባቸው ይመልከቱ።");
  return (
    <div className="space-y-3 text-sm leading-relaxed">
      <p className="rounded-xl bg-emerald-50 p-3 font-medium" role="status">
        {healthy
          ? photo
            ? tr("No clear signs of disease were seen in this photo. Keep checking other leaves.", "Suuraa kana irratti mallattoon dhukkubaa ifaan hin mul’anne. Baalota biroo ilaali.", "በዚህ ፎቶ ግልጽ የበሽታ ምልክት አልታየም። ሌሎች ቅጠሎችን ይመልከቱ።")
            : tr("The written signs did not point to a clear disease. Check other leaves or take a photo.", "Mallattooleen barreeffaman dhukkuba ifa ta’e hin agarsiisan. Baalota biroo ilaali ykn suuraa kaasi.", "የጻፉት ምልክት ግልጽ በሽታን አያሳይም። ሌሎች ቅጠሎችን ይመልከቱ ወይም ፎቶ ያንሱ።")
          : photo
            ? tr("This photo suggests a possible problem. Ask a local farm adviser to confirm it.", "Suuraa kana irraa rakkoon jiraachuu mala. Ogeessa qonnaa naannoo kee akka mirkaneessu gaafadhu.", "ፎቶው ችግር ሊኖር እንደሚችል ያሳያል። የአካባቢዎ የእርሻ ባለሙያ እንዲያረጋግጥ ይጠይቁ።")
            : tr("This is a possible match from your description. A photo or field visit could help check it.", "Mallattooleen ati ibsite dhukkuba kana fakkaatu. Mirkaneessuuf suuraa kaasi ykn ogeessa qonnaa maasii keetti waami.", "በገለጹት ምልክት ላይ የተመሠረተ ግምት ነው። ፎቶ ወይም የማሳ ጉብኝት ለማጣራት ይረዳል።")}
      </p>
      {sign && <p>{sign}</p>}
      <div className="border-t border-emerald-100 pt-3">
        <h4 className="mb-1 font-bold">{tr("What to do next", "Itti aansuun maal gochuu qabda", "ቀጥሎ ምን ያድርጉ")}</h4>
        <p>{urgent
          ? tr("Show the photo to your local farm adviser soon. Ask before spraying or buying a product.", "Suuraa kana dafii ogeessa qonnaa naannoo keetti agarsiisi. Osoo hin biifin ykn hin bitin gaafadhu.", "ፎቶውን በቅርቡ ለአካባቢዎ የእርሻ ባለሙያ ያሳዩ። ከመርጨት ወይም መድኃኒት ከመግዛት በፊት ይጠይቁ።")
          : tr("If the marks spread or plants wilt, show a fresh photo to your local farm adviser. Ask before spraying.", "Tuqaaleen yoo babal’atan ykn biqiltoonni yoo coollagan, suuraa haaraa ogeessa qonnaa naannoo keetti agarsiisi. Osoo hin biifin gaafadhu.", "ምልክቶቹ ከተስፋፉ ወይም ተክሎቹ ከጠወለጉ አዲስ ፎቶ ለአካባቢዎ የእርሻ ባለሙያ ያሳዩ። ከመርጨት በፊት ይጠይቁ።")}
        </p>
      </div>
    </div>
  );
}
