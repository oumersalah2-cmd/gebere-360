import { randomUUID } from 'node:crypto';
import type { DiagnosisRequestInput, DiagnosisResult, AgriculturalQuestionInput } from '@gebere/shared';
import { BadRequestError } from '../../middleware/errorHandler';

// The provider can select a supported pattern, never write treatment instructions.
// These describe possible matches. They are not a field-validated classifier.
export const patterns = {
  orange_powder_under_leaf: ['coffee', 'Coffee Leaf Rust (CLR)', 'Hemileia vastatrix'],
  dark_sunken_berry_spots: ['coffee', 'Coffee Berry Disease (CBD)', 'Colletotrichum kahawae'],
  reddish_powder_on_stem: ['wheat', 'Wheat Stem Rust', 'Puccinia graminis f. sp. tritici'],
  yellow_powder_in_stripes: ['wheat', 'Wheat Stripe / Yellow Rust', 'Puccinia striiformis f. sp. tritici'],
  raised_rust_colored_spots: ['teff', 'Teff Rust', 'Uromyces eragrostidis'],
  brown_net_like_streaks: ['barley', 'Barley Net Blotch', 'Pyrenophora teres'],
  vein_bounded_blocks: ['maize', 'Gray leaf spot', 'Cercospora spp.'],
  tapered_spindles: ['maize', 'Northern corn leaf blight', 'Exserohilum turcicum'],
  scattered_elongated_pustules: ['maize', 'Common rust', 'Puccinia sorghi'],
} as const;

type Pattern = keyof typeof patterns;
export function cropKey(crop: string) {
  const key = crop.trim().toLowerCase();
  return key === 'corn' ? 'maize' : key;
}

const advice = {
  en: {
    confirm: 'Show the plant to a local farm adviser before buying or spraying anything.',
    check: 'Check both sides of the leaf and nearby plants for changes.',
    soil: 'Take your soil test and the name of your crop to a local farm adviser. Ask what your plot needs.',
    rotation: 'Tell a local farm adviser what you grew here last season. Ask which crop to grow next.',
    limits: 'A photo or description alone cannot confirm a disease or tell you what to spray.',
  },
  om: {
    confirm: 'Qoricha bituu ykn biifuu dura biqiltuu sana ogeessa qonnaa naannoo keetti agarsiisi.',
    check: 'Baala gama lamaaniin ilaali. Biqiltoota naannoo sanaas sakatta’i.',
    soil: 'Bu’aa qorannoo biyyee kee ogeessa qonnaa naannoo keetti agarsiisi. Midhaan facaastu itti himi. Lafti kee maal akka barbaadu gaafadhu.',
    rotation: 'Bara darbe maasii kana irratti maal akka facaaste ogeessa qonnaatti himi. Itti aansitee maal facaasuu akka qabdu gaafadhu.',
    limits: 'Suuraa ykn ibsa qofaan dhukkuba mirkaneessuun ykn qoricha biifamu filachuun hin danda’amu.',
  },
  am: {
    confirm: 'መድኃኒት ከመግዛትዎ ወይም ከመርጨትዎ በፊት ተክሉን ለአካባቢዎ የግብርና ባለሙያ ያሳዩ።',
    check: 'የቅጠሉን ሁለት ጎኖችና በአቅራቢያ ያሉ ተክሎችን ይመልከቱ።',
    soil: 'የአፈር ምርመራ ውጤትዎን ለግብርና ባለሙያ ያሳዩ። የሚዘሩትን ሰብል ይንገሩ። ማሳዎ ምን እንደሚያስፈልገው ይጠይቁ።',
    rotation: 'ባለፈው ወቅት የዘሩትን ሰብል ለግብርና ባለሙያ ይንገሩ። ቀጥሎ ምን መዝራት እንደሚችሉ ይጠይቁ።',
    limits: 'በፎቶ ወይም በገለጻ ብቻ በሽታውን ማረጋገጥ ወይም የሚረጭ መድኃኒት መምረጥ አይቻልም።',
  },
};

export function screeningResult(req: DiagnosisRequestInput, pattern: string, method: DiagnosisResult['method']): DiagnosisResult | null {
  const key = cropKey(req.crop);
  const healthy = pattern === 'no_visible_signs';
  const match = Object.hasOwn(patterns, pattern) ? patterns[pattern as Pattern] : undefined;
  if (healthy ? !Object.values(patterns).some(([crop]) => crop === key) : match?.[0] !== key) return null;
  const text = advice[req.language ?? 'en'];
  return {
    id: randomUUID(), timestamp: new Date().toISOString(), crop: req.crop, method,
    status: healthy ? 'healthy' : 'disease_detected',
    diseaseName: match?.[1] ?? (method === 'symptoms' ? 'No signs reported' : 'No visible disease signs'), scientificName: match?.[2] ?? 'N/A',
    confidenceScore: null, severity: 'Not assessed', observedSymptoms: [], diagnosticIndicators: [],
    approvedManagementAdvice: [text.check, text.confirm], organicTreatments: [],
    extensionOfficeEscalationRecommended: !healthy, disclaimer: text.limits,
    sourceAuthority: method === 'symptoms' ? 'Gebere symptom reference' : 'Gemini image analysis',
  };
}

// Require a combination of signs. Ambiguous, negative and conflicting accounts
// must not be converted into a diagnosis by matching the first familiar word.
const signs: Partial<Record<Pattern, RegExp[]>> = {
  orange_powder_under_leaf: [/orange|burtukaana|ብርቱካ[ናን]/, /under|lower|beneath|jala|gadi|በታች|ስር/, /spot|powder|pustule|tuq|daakuu|ነጠብጣ|ዱቄት/],
  dark_sunken_berry_spots: [/berr(?:y|ies)|firii|ፍሬ/, /black|dark|gurraach|ጥቁር/, /sunken|lix|የሰመጠ/],
  reddish_powder_on_stem: [/stem|jirma|ግንድ/, /red|diim|ቀይ/, /powder|pustule|daakuu|ዱቄት/],
  yellow_powder_in_stripes: [/stripe|sarara|መስመር/, /yellow|keelloo|ቢጫ/, /powder|daakuu|ዱቄት/],
  raised_rust_colored_spots: [/rust|waagii|ዝገት/, /raised|pustule|ol ka|ከፍ/, /spot|pustule|tuq|ነጠብጣ/],
  vein_bounded_blocks: [/rectang|rog afur|አራት ማዕዘን/, /gr[ae]y|daalach|ግራጫ/, /between (?:the )?(?:leaf )?veins|sararoota baalaa gidduu|በቅጠል ሥሮች መካከል/],
  brown_net_like_streaks: [/net[ -]like|like a net|saaphana|መረብ/, /streak|line|sarara|መስመር/, /brown|bunaa|ቡናማ/],
};

export function symptomReference(req: DiagnosisRequestInput) {
  const description = req.observedSymptoms?.toLowerCase().trim() ?? '';
  const noSigns = /^(no symptoms|green leaves with no yellow marks or raised spots|clean glossy dark green leaves, no chlorosis or pustules|mallattoon hin jiru|ምልክት የለም)[.!።]?$/.test(description);
  const negative = /\b(no|not|without|never|isn't|hin|miti)\b|የለ|አልታየ|አይደለ/.test(description);
  const matches = Object.entries(signs).filter(([, tests]) => tests.every(test => test.test(description)));
  const result = noSigns ? screeningResult(req, 'no_visible_signs', 'symptoms') :
    !negative && matches.length === 1 ? screeningResult(req, matches[0][0], 'symptoms') : null;
  if (!result) throw new BadRequestError('No clear symptom match. Describe the visible signs or seek a field assessment.');
  return result;
}

export function farmerQuestion(input: AgriculturalQuestionInput) {
  const text = advice[input.language ?? 'en'];
  const answer = /fertili|soil|xaa’oo|xaa'oo|biyyee|አፈር|ማዳበሪያ/i.test(input.question) ? text.soil :
    /rotat|jijjiir|ማፈራረቅ/i.test(input.question) ? text.rotation : text.limits;
  return {
    id: randomUUID(), question: input.question, answer, recommendations: [text.confirm],
    crop: input.crop, sourceAuthority: 'Gebere general guidance', disclaimer: text.limits,
    timestamp: new Date().toISOString(),
  };
}
