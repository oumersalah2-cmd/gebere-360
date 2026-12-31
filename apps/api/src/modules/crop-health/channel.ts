import type { DiagnosisResult, PendingDiagnosisReview, DiagnosisRequestInput } from '@gebere/shared';

// Called only by a trusted private-chat adapter. The adapter must display the
// consent prompt before downloading media, and never forward user identifiers.
const labels: Record<string, [string,string]> = {
  'Coffee Leaf Rust (CLR)': ['Waagii baala bunaa','የቡና ቅጠል ዝገት'],
  'Coffee Berry Disease (CBD)': ['Dhukkuba firii bunaa','የቡና ፍሬ በሽታ'],
  'Wheat Stem Rust': ['Waagii jirma qamadii','የስንዴ ግንድ ዝገት'],
  'Wheat Stripe / Yellow Rust': ['Waagii keelloo qamadii','የስንዴ ቢጫ ዝገት'],
  'Teff Rust': ['Waagii xaafii','የጤፍ ዝገት'],
  'Barley Net Blotch': ['Tuqaa akka saaphanaa baala garbuu irratti','የገብስ መረብ መሰል ነጠብጣብ'],
  'Gray leaf spot': ['Tuqaa daalacha baala boqqolloo irratti','ግራጫ የቅጠል ነጠብጣብ'],
  'Northern corn leaf blight': ['Gubaa baala boqqolloo kaabaa','የሰሜን በቆሎ ቅጠል ቃጠሎ'],
  'Common rust': ['Waagii baramaa','የተለመደ ዝገት'],
};

export function privateReply(result: DiagnosisResult | PendingDiagnosisReview, language: DiagnosisRequestInput['language']) {
  const tr = (en:string, om:string, am:string) => ({en,om,am})[language ?? 'en'];
  if (result.status === 'pending_review') {
    const text = tr('No clear answer. Your photo is waiting for private review. Keep this code private. Check it in Gebere Vision AI.',
      'Bu’aan ifa miti. Suuraan kee akka ilaalamuuf ergameera. Koodii kana iccitiin qabadhu. Bu’aa isaa Gebere Vision AI irratti ilaali.',
      'ግልጽ ውጤት የለም። ፎቶዎ ለግምገማ ተልኳል። ይህንን ኮድ በሚስጥር ይያዙ። ውጤቱን በGebere Vision AI ያረጋግጡ።');
    return {status:result.status, text, receipt:result.receipt};
  }
  const name = labels[result.diseaseName];
  const cause = result.status === 'healthy' ? tr('No clear signs in this photo.', 'Suuraa kana irratti mallattoon ifaan hin mul’anne.', 'በዚህ ፎቶ ግልጽ ምልክት አልታየም።')
    : name ? tr('Possible cause', 'Sababa ta’uu kan danda’u', 'ሊሆን የሚችል ምክንያት') + ' · ' + tr(result.diseaseName, ...name)
    : tr('Possible problem.', 'Rakkoon jiraachuu mala.', 'ችግር ሊኖር ይችላል።');
  const next = tr('Check nearby plants. Ask a local farm adviser before spraying.',
    'Biqiltoota naannoo sanaa ilaali. Osoo qoricha hin biifin ogeessa qonnaa gaafadhu.',
    'በአቅራቢያ ያሉ ተክሎችን ይመልከቱ። ከመርጨትዎ በፊት የግብርና ባለሙያ ያማክሩ።');
  return {status:'preliminary', text:cause + '\n' + next};
}
