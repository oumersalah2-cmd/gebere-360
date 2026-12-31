'use client';

import { useEffect, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { ArrowRight, Check, FlaskConical, MapPin, ReceiptText, RotateCcw, Sprout, TriangleAlert, Wheat } from 'lucide-react';
import { SUPPORTED_LANGUAGES, type Language } from '@/lib/i18n';
import { plotPoint, readPH } from '@/lib/ethiosis';
import { exampleReport, exampleArea, fees, fieldPH, jimmaBoundary, referencePH, type ResponseChoice } from '@/lib/kama-example';
import { useApp } from '@/context/AppContext';
import { Report, usePilotText } from '../planning/pilot';
import s from './demo.module.css';

const center = plotPoint(jimmaBoundary)!;
// The overview is Web Mercator, bounded by 32–49° E and 3–15.5° N.
const projected = (lat: number) => Math.asinh(Math.tan(lat * Math.PI / 180));
const marker = {
  left: (center.lng - 32) / 17 * 100 + '%',
  top: (projected(15.5) - projected(center.lat)) / (projected(15.5) - projected(3)) * 100 + '%',
};

function MapReading() {
  const t = usePilotText();
  const [reading, show] = useState<number | null>();
  useEffect(() => {
    let mounted = true;
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 10000);
    readPH(center, controller.signal)
      .then(value => { if (mounted) show(value); })
      .catch(() => { if (mounted) show(null); })
      .finally(() => clearTimeout(timeout));
    return () => { mounted = false; clearTimeout(timeout); controller.abort(); };
  }, []);
  return (
    <div className={s.mapPanel}>
      <div className={s.map}>
        <Image src="/ethiosis/overview.png" width={1600} height={1200} alt={t('Ethiopian topsoil pH map', 'Kaartaa pH biyyee gubbaa Itoophiyaa', 'የኢትዮጵያ የላይኛው አፈር pH ካርታ')} unoptimized />
        <span style={marker} aria-hidden="true"><MapPin size={26} fill="#163b2c"/>Jimma</span>
      </div>
      <div className={s.readings}>
        <div>
          {t('Map estimate', 'Tilmaama kaartaa', 'የካርታ ግምት')}
          <strong>pH {(reading ?? referencePH).toFixed(2)}</strong>
          <small>{reading == null
            ? t('Saved map value', 'Tilmaama olkaa’ame', 'የተቀመጠ ግምት')
            : 'EthioSIS · 250 m'}</small>
        </div>
        <div>
          {t('Plot test', 'Qorannoo maasii', 'የማሳ ምርመራ')}
          <strong>pH {fieldPH.toFixed(2)}</strong>
          <small>{t('Sample', 'Saamuda', 'ናሙና')} A-12</small>
        </div>
      </div>
      <a href="/ethiosis/SOURCE.txt" target="_blank" rel="noreferrer">
        {t('Map source', 'Madda kaartaa', 'የካርታ ምንጭ')} · MoA / ATI 2019 ↗
      </a>
    </div>
  );
}

export default function Demo() {
  const { language, setLanguage } = useApp();
  const t = usePilotText();
  const [subsidized, setSubsidized] = useState(true);
  const [answer, respond] = useState<ResponseChoice>('yes');
  const [lime, include] = useState(true);
  const [kg, weigh] = useState('2450');
  const scenario = exampleReport(subsidized, answer, lime, kg);
  const { cost, subsidy, advice, total, matches, report, valid } = scenario;
  const crop = t('Teff', 'Xaafii', 'ጤፍ');
  const birr = t('birr', 'qarshii', 'ብር');
  const regionLabel = t('Jimma · Meher 2026', 'Jimmaa · Ganna 2026', 'ጅማ · መኸር 2026');
  const restart = () => {
    setSubsidized(true); respond('yes'); include(true); weigh('2450');
    document.getElementById('start')?.focus();
  };
  return (
    <div className={s.shell}>
      <header className={s.top}>
        <Link href="/"><Sprout aria-hidden="true"/>Gebere 360</Link>
        <select value={language} onChange={e => setLanguage(e.target.value as Language)}
          aria-label={t('Language', 'Afaan', 'ቋንቋ')}>
          {SUPPORTED_LANGUAGES.map(l => <option key={l.code} value={l.code}>{l.nativeLabel}</option>)}
        </select>
      </header>
      <main className={s.body}>
        <section className={s.hero} id="start" tabIndex={-1}>
          <div className={s.intro}>
            <span className={s.kicker}>KAMA · EABC 02 &nbsp; / &nbsp; {t('Example only', 'Fakkeenya qofa', 'ምሳሌ ብቻ')}</span>
            <h1>{t('From soil test to harvest', 'Qorannoo biyyee irraa hanga haamaatti', 'ከአፈር ምርመራ እስከ ምርት')}</h1>
            <strong>{regionLabel} · {crop} · {exampleArea} ha</strong>
            <p>{t('The map gives a first estimate. This sample shows more acidic soil. An adviser checks the plot test before deciding whether lime is needed.',
              'Kaartaan tilmaama jalqabaa kenna. Saamudni kun biyyeen caalaatti asiidii akka qabu agarsiisa. Ogeessi nooraan barbaachisuu isaa murteessuuf bu’aa qorannoo maasii ilaala.',
              'ካርታው የመጀመሪያ ግምት ይሰጣል። ናሙናው አፈሩ ይበልጥ አሲዳማ መሆኑን ያሳያል። ኖራ ያስፈልግ እንደሆነ ባለሙያ የማሳውን ውጤት አይቶ ይወስናል።')}</p>
            <a href="#testing" className={s.primary}>{t('Follow this plot', 'Maasii kana hordofi', 'ይህን ማሳ ይከታተሉ')} <ArrowRight size={18}/></a>
          </div>
          <MapReading/>
        </section>
        <p className={s.note}>{t(
          'The map is real. The plot, lab result, advice, prices and harvests are fictional. Nothing is ordered or saved. Use a local expert for your own field.',
          'Kaartaan dhugaa dha. Maasii, bu’aa qorannoo, gorsa, gatii fi callaa fakkeenyaaf qopheessine. Homtuu hin ajajamu, hin olkaa’amu. Maasii keetiif ogeessa naannoo gaafadhu.',
          'ካርታው እውነተኛ ነው። ማሳው፣ የምርመራ ውጤቱ፣ ምክሩ፣ ዋጋዎቹና ምርቱ ምሳሌዎች ናቸው። ትዕዛዝ አይላክም፣ መረጃም አይቀመጥም። ለማሳዎ የአካባቢዎን ባለሙያ ያማክሩ።')}</p>
        <div className={s.grid}>
          <section id="testing" className={s.step}>
            <h2><FlaskConical/>1 · {t('Soil testing', 'Qorannoo biyyee', 'የአፈር ምርመራ')}</h2>
            <p>{t('Sample A-12 was collected, tested and verified in three days.', 'Saamudni A-12 guyyaa sadii keessatti fudhatamee qoratame. Bu’aan isaas mirkanaa’e.', 'ናሙና A-12 በሦስት ቀን ውስጥ ተወስዶ ተመረመረ፣ ውጤቱም ተረጋገጠ።')}</p>
            <dl>
              <div><dt>{t('Lab test','Qorannoo laaboraatorii','የላብ ምርመራ')}</dt><dd>{fees.testing} {birr}</dd></div>
              <div><dt>{t('Collection and transport','Saamuda fudhachuu fi geejjiba','ናሙና መሰብሰቢያና መጓጓዣ')}</dt><dd>{fees.collection + fees.transport} {birr}</dd></div>
              <div><dt>{t('Subsidy','Deeggarsa','ድጎማ')}</dt><dd>{subsidy ? '−' : ''}{subsidy} {birr}</dd></div>
              <div><dt>{t('Farmer pays','Kan qonnaan bulaan kaffalu','ገበሬው የሚከፍለው')}</dt><dd aria-live="polite">{cost.due} {birr}</dd></div>
            </dl>
            <label className={s.toggle}><input type="checkbox" checked={subsidized} onChange={e => {setSubsidized(e.target.checked);respond('unknown');}}/>
              {t('Apply the subsidy', 'Deeggarsa hir’isi', 'ድጎማውን ይቀንሱ')}</label>
            <label className={s.field}>{t('Can the farmer afford this fee?', 'Qonnaan bulaan baasii kana kaffaluu danda’aa?', 'ገበሬው ይህን ክፍያ መክፈል ይችላል?')}
              <select value={answer} onChange={e=>respond(e.target.value as ResponseChoice)}>
                <option value="unknown">{t('No answer','Deebiin hin jiru','መልስ የለም')}</option>
                <option value="yes">{t('Yes','Eeyyee','አዎ')}</option>
                <option value="no">{t('No','Lakki','አይችልም')}</option>
              </select>
            </label>
          </section>
          <section className={s.step}>
            <h2><ReceiptText/>2 · {t('At the cooperative','Gamtaa keessatti','በኅብረት ሥራ ማኅበሩ')}</h2>
            <p>{t('Compare the example advice with the receipt. Try leaving lime off the receipt.','Gorsa fakkeenyaa fi nagahee walbira qabi. Nooraa nagahee irraa haquun yaali.','የምሳሌውን ምክር ከደረሰኙ ጋር ያነጻጽሩ። ኖራውን ከደረሰኙ ላይ በማስወገድ ይሞክሩ።')}</p>
            <table>
              <thead><tr><th>{t('Input','Galtee','ግብዓት')}</th><th>{t('Advised','Gorfame','የተመከረ')}</th><th>{t('Receipt','Nagahee','ደረሰኝ')}</th></tr></thead>
              <tbody>{advice.map(item => <tr key={item.kind}>
                <th scope="row">{item.kind === 'Lime' ? t('Lime','Nooraa','ኖራ') : t('Fertilizer','Xaa’oo','ማዳበሪያ')}<small>{item.price} {birr}/kg</small></th>
                <td>{item.kg} kg</td><td>{item.kind === 'Lime' && !lime ? 0 : item.kg} kg</td>
              </tr>)}</tbody>
            </table>
            <dl><div><dt>{t('Receipt total','Ida’ama nagahee','ጠቅላላ ዋጋ')}</dt><dd>{total.toLocaleString('en-US')} {birr}</dd></div></dl>
            <label className={s.toggle}><input type="checkbox" checked={lime} onChange={e=>include(e.target.checked)}/>
              {t('Include lime on the receipt','Nooraa nagahee irratti dabali','ኖራውን በደረሰኙ ላይ ያካትቱ')}</label>
            <p role="status" className={matches ? s.good : s.warn}>{matches
              ? <><Check/>{t('Both quantities match the advice.','Hammi galteewwan lamaanii gorsa waliin walsima.','ሁለቱም መጠኖች ከምክሩ ጋር ይዛመዳሉ።')}</>
              : <><TriangleAlert/>{t('Lime is missing. Check with the cooperative before paying.','Nooraan hin jiru. Osoo hin kaffalin gamtaa gaafadhu.','ኖራ ይጎድላል። ከመክፈልዎ በፊት ከማኅበሩ ጋር ያረጋግጡ።')}</>}</p>
          </section>
        </div>
        <section className={s.harvest}>
          <div><h2><Wheat/>3 · {t('Compare harvests','Callaa walbira qabi','ምርቱን ያነጻጽሩ')}</h2>
            <p>{t('Same crop, district and season. Each plot is one hectare. The comparison plot produced 2,000 kg.', 'Midhaan, aanaa fi waqtiin tokko. Tokkoon tokkoon maasii hektaara tokko. Maasiin madaallii kiiloo 2,000 kenne.', 'ሰብሉ፣ ወረዳውና ወቅቱ አንድ ናቸው። እያንዳንዱ ማሳ አንድ ሄክታር ነው። የማነጻጸሪያው ማሳ 2,000 ኪ.ግ ሰጥቷል።')}</p>
          </div>
          <label className={s.field}>{t('Harvest with advice (kg)','Callaa maasii gorsa argatee (kg)','ምክር ያገኘው ማሳ ምርት (ኪ.ግ)')}
            <input type="number" min="0" max="100000000" step="any" inputMode="decimal" value={kg} aria-invalid={!valid} onChange={e=>weigh(e.target.value)}/>
            {!valid && <span role="alert">{t('Enter a valid weight, including zero.','Ulfaatina sirrii galchi. Zeeroon ni danda’ama.','ትክክለኛ ክብደት ያስገቡ። ዜሮም ይቻላል።')}</span>}
          </label>
        </section>
        <section className={s.results}>
          <Report data={report} exampleLabel={regionLabel + ' · ' + crop}/>
          <p>{t('One example plot per group cannot show whether advice caused a change in yield. A receipt shows what was bought, not what was applied.',
            'Garee tokkoof maasii tokko qofaan jijjiiramni callaa gorsa irraa dhufuu isaa mirkaneessuun hin danda’amu. Nagaheen bittaa agarsiisa. Galteen maasiitti ooluu isaa hin mirkaneessu.',
            'በእያንዳንዱ ቡድን አንድ ማሳ ብቻ ስላለ የምርት ልዩነቱ በምክሩ ምክንያት መሆኑን ማረጋገጥ አይቻልም። ደረሰኙ ግዢውን ያሳያል። ግብዓቱ ለማሳው ስለመዋሉ ግን ማስረጃ አይሆንም።')}</p>
        </section>
        <footer className={s.bottom}>
          <button onClick={restart}><RotateCcw size={18}/>{t('Reset example','Fakkeenya irra deebi’i','ምሳሌውን እንደገና ይጀምሩ')}</button>
          <Link className={s.primary} href="/soil">{t('Check my own plot','Maasii koo ilaali','የራሴን ማሳ ልመርምር')} <ArrowRight size={18}/></Link>
        </footer>
      </main>
    </div>
  );
}
