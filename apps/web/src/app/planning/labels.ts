import { useApp } from '@/context/AppContext';
const labels: Record<string, [string, string]> = {
  region: ['ክልል', 'Naannoo'],
  zone: ['ዞን', 'Godina'],
  woreda: ['ወረዳ', 'Aanaa'],
  kebele: ['ቀበሌ', 'Ganda'],
  Crop: ['ሰብል', 'Midhaan'],
  'Previous crop or fallow': [
    'የቀድሞ ሰብል ወይም ጦም መሬት',
    'Midhaan duraanii ykn lafa boqote',
  ],
  'Year (Gregorian)': ['ዓመት (እ.ኤ.አ.)', 'Bara (Awurooppaa)'],
  Season: ['ወቅት', 'Bara oomishaa'],
  'Soil type': ['የአፈር ዓይነት', 'Gosa biyyee'],
  'Lab / dataset & sample ID': [
    'ላቦራቶሪ / ምንጭና የናሙና መለያ',
    'Laabraatorii / madda fi lakkoofsa saamudaa',
  ],
  'Test date': ['የምርመራ ቀን', 'Guyyaa qorannoo'],
  'Organic matter %': ['ኦርጋኒክ ቁስ %', 'Wantoota orgaanikii %'],
  'Nitrogen + unit': ['ናይትሮጅን እና መለኪያ', 'Naayitiroojiinii fi safartuu'],
  'Phosphorus + unit': ['ፎስፈረስ እና መለኪያ', 'Foosfarasii fi safartuu'],
  'Potassium + unit': ['ፖታስየም እና መለኪያ', 'Pootaasiyeemii fi safartuu'],
  Input: ['ግብዓት', 'Galtee'],
  Seed: ['ዘር', 'Sanyii'],
  Fertilizer: ['ማዳበሪያ', 'Xaa’oo'],
  Lime: ['ኖራ', 'Nooraa'],
  Other: ['ሌላ', 'Kan biraa'],
  'Product / variety': ['ምርት / ዝርያ', 'Oomisha / gosa'],
  'Total kg': ['ጠቅላላ ኪ.ግ', 'Ida’ama kg'],
  Remove: ['አስወግድ', 'Haqi'],
  '+ Add input': ['+ ግብዓት ጨምር', '+ Galtee dabali'],
  'Choose a plot': ['ማሳ ይምረጡ', 'Lafa filadhu'],
  'Review / edit': ['ይመልከቱ / ያርሙ', 'Ilaali / gulaali'],
  'New plan · one per plot and season': [
    'አዲስ ዕቅድ · ለአንድ ማሳ በወቅት አንድ ዕቅድ',
    'Karoora haaraa · lafa tokkoof yeroo oomishaatti tokko',
  ],
  'Include a soil test for expert review': [
    'ለባለሙያ ግምገማ የአፈር ምርመራ ያክሉ',
    'Qorannoo biyyee madaallii ogeessaaf dabali',
  ],
  'Confirm as a pre-order request (not payment or guaranteed stock)': [
    'የቅድመ ትዕዛዝ ጥያቄ ያረጋግጡ (ክፍያ ወይም የአቅርቦት ዋስትና አይደለም)',
    'Gaaffii ajaja duraa mirkaneessi (kaffaltii ykn wabii dhiyeessii miti)',
  ],
  approved: ['ጸድቋል', 'Ragga’e'],
  rejected: ['ውድቅ ሆኗል', 'Fudhatama dhabe'],
  fulfilled: ['ተረክቧል', 'Raawwatame'],
  'Pre-order requested': ['ቅድመ ትዕዛዝ ተጠይቋል', 'Ajajni duraa gaafatame'],
  Tentative: ['ጊዜያዊ', 'Yeroo muraasaaf'],
  'View order': ['ትዕዛዙን ይመልከቱ', 'Ajaja ilaali'],
  'Measure and save a plot': ['ማሳ ይለኩና ያስቀምጡ', 'Lafa safariitii olkaa’i'],
};
export function useLabels() {
  const { language } = useApp();
  return (label: string) =>
    language === 'en'
      ? (["approved", "fulfilled", "rejected"].includes(label) ? label[0].toUpperCase() + label.slice(1) : label)
      : (labels[label]?.[language === 'am' ? 0 : 1] ?? label);
}
