'use client';
import {Practice} from './practice';
import { useDiagnosisSessionScope } from "@/lib/use-session";
import { useCopy } from "@/lib/use-copy";

import { useEffect, useState } from 'react';
import Link from 'next/link';
import type { Farm, LandRecord, Plan, PlanningView } from '@gebere/shared';
import { apiClient, apiRequest } from '@/lib/api-client';
import { Sample, Harvest, Counter, usePilotText } from './pilot';
import { Operations } from './operations';
import styles from './planning.module.css';
import { useApp } from '@/context/AppContext';
import { useLabels } from './labels';

import { Field, Lines, readLines, type Submit } from './fields';
function Editor({
  pilot,
  services,
  plot,
  farm,
  plan,
  submit,
}: {
  pilot:boolean;
  services: string[];
  plot: LandRecord;
  farm?: Farm;
  plan?: Plan;
  submit: Submit;
}) {
  const copy = useCopy();
  const t=usePilotText();
  const [observation,setObservation]=useState(!!plan?.observation);
  const [tested, setTested] = useState(!!plan?.soil);
  const translate = useLabels();
  const [soilProfile, setSoil] = useState(plan?.soil);
  const [sample, setSample] = useState('');
  const { language } = useApp();
  const [apply, setApply] = useState(false);
  const [wait, setWait] = useState(!plan?.lines.length);
  const advice = plan?.area === plot.areaHectares ? plan?.review : undefined;
  const recommended = advice?.items.map((item) => ({
    ...item,
    kg: Number((item.rate * plot.areaHectares).toFixed(3)),
  }));
  const soilFields = [
    'type',
    'source',
    'date',
    'ph',
    'organic',
    'nitrogen',
    'phosphorus',
    'potassium',
  ] as const;
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        const form = new FormData(event.currentTarget);
        const soil = tested
          ? Object.fromEntries(
              soilFields.map((key) => [
                key,
                ['ph', 'organic'].includes(key) ? Number(form.get(key)) : form.get(key),
              ]),
            )
          : undefined;
        void submit({
          action: 'save',
          revision: plan?.revision,
          plan: {
            ...Object.fromEntries(form),
            year: Number(form.get('year')),
            observation,
            soil:soil && pilot ? {...soil,sampleId:form.get('sampleId'),cost:form.get('cost') ? Number(form.get('cost')):undefined,affordable:form.get('affordable')} : soil,
            plotId: plot.id,
            confirmed: form.has('confirmed'),
            sms: form.has('sms'),
            lines: readLines(form),
          },
        });
      }}
    >
      <h2>
        {plot.plotName} · {plot.areaHectares} ha
      </h2>
      <section>
        {(['region', 'zone', 'woreda', 'kebele'] as const).map((key) => (
          <Field key={key} title={key} name={key} value={plan?.[key] ?? farm?.[key]} />
        ))}
        <Field title={copy("Crop")} name="crop" value={plan?.crop ?? plot.crop ?? farm?.primaryCrop} />
        <Field title="Previous crop or fallow" name="previous" value={plan?.previous} />
        {plan ? (
          <>
            <input type="hidden" name="year" value={plan.year} />
            <input type="hidden" name="season" value={plan.season} />
            <strong>
              {plan.year} · {copy(plan.season)}
            </strong>
          </>
        ) : (
          <>
            <Field
              title="Year (Gregorian)"
              type="number"
              name="year"
              value={new Date().getFullYear()}
            />
            <label>
              {translate('Season')}
              <select name="season">
                <option value={"Meher"}>{copy("Meher")}</option>
                <option value={"Belg"}>{copy("Belg")}</option>
                <option value={"Irrigated"}>{copy("Irrigated")}</option>
              </select>
            </label>
          </>
        )}
      </section>
      <h2>
        {copy(language === 'am' ? 'የአፈር መረጃ' : language === 'om' ? 'Odeeffannoo biyyee' : 'Soil profile')}
      </h2>
      {pilot && !plan?.review && <label><input type="checkbox" checked={observation} onChange={e=>{setObservation(e.target.checked);setTested(false)}}/> {t('Track harvest only, without advice or orders','Gorsaa fi ajaja malee callaa qofa galmeessi','ያለ ምክርና ትዕዛዝ ምርት ብቻ ይመዝግቡ')}</label>}
      {!observation && <>
      {services.includes('soil') && (
        <section>
          <label>
            {copy("Lab sample ID (optional for mapped plots)")}
            <input value={sample} onChange={(event) => setSample(event.target.value)} />
          </label>
          <button
            type="button"
            onClick={async () => {
              if (
                !confirm(
                  copy('Share this plot boundary and sample ID with the soil provider? Map estimates are not laboratory measurements.'),
                )
              )
                return;
              const response = await apiRequest<Plan['soil']>('/planning/partner', {
                method: 'POST',
                body: JSON.stringify({ service: 'soil', plotId: plot.id, sample }),
              });
              if (!response.data) return alert(response.error?.message);
              setSoil({...response.data,sampleId:response.data.sampleId || sample});
              setTested(true);
            }}
          >
            {copy("Fetch plot data")}
          </button>
        </section>
      )}
      {tested && soilProfile && (
        <article>
          <strong>
            {copy("Source:")} {soilProfile.source} · {soilProfile.date}
          </strong>
          <p>pH {soilProfile.ph} / 14</p>
          <progress value={soilProfile.ph} max={14} />
          <p>{copy("Organic matter")} {soilProfile.organic}%</p>
          <progress value={soilProfile.organic} max={100} />
        </article>
      )}
      <label>
        <input
          type="checkbox"
          checked={tested}
          onChange={(event) => setTested(event.target.checked)}
        />{' '}
        {translate('Include a soil test for expert review')}
      </label>
      {tested && (
        <section>
          {pilot && <Sample key={JSON.stringify(soilProfile)} soil={soilProfile}/>}
          {soilFields.map((key, index) => (
            <Field
              key={key + JSON.stringify(soilProfile)}
              name={key}
              title={
                [
                  'Soil type',
                  pilot ? t('Testing laboratory or provider','Laaboraatorii','የምርመራ ተቋም') : 'Lab / dataset & sample ID',
                  'Test date',
                  'pH',
                  'Organic matter %',
                  'Nitrogen + unit',
                  'Phosphorus + unit',
                  'Potassium + unit',
                ][index]
              }
              type={index === 2 ? 'date' : index === 3 || index === 4 ? 'number' : 'text'}
              value={soilProfile?.[key] ?? (key === 'type' ? farm?.soilType : '')}
            />
          ))}
        </section>
      )}
      {plan?.soil && !advice && <p>{copy("Awaiting expert review. No automatic dose inferred from GPS.")}</p>}
      {advice && recommended && (
        <article>
          <h2>{copy("Reviewed advice ·")} {advice.expert}</h2>
          <p>{advice.health}</p>
          <p>
            {copy("Suitable crops:")} {advice.suitable} {copy("· Timing:")} {advice.timing}
          </p>
          <p>{copy("Source:")} {advice.reference}</p>
          {recommended.map((item, index) => (
            <p key={index}>
              {item.product} · {item.rate} kg/ha → {item.kg} kg ·{' '}
              {(item.price * item.kg).toFixed(2)} {copy("ETB")}
            </p>
          ))}
          <strong>
            {copy("Estimated total:")}{' '}
            {recommended.reduce((sum, item) => sum + item.price * item.kg, 0).toFixed(2)} {copy("ETB")}
          </strong>
          <p>
            {copy("For saved conditions only. Changing the test, area, crop or location requires fresh review.")}
          </p>
          {plot.areaHectares === plan?.area && (
            <button
              type="button"
              onClick={() => {
                setWait(false);
                setApply(!apply);
              }}
            >
              {apply ? 'Restore saved inputs' : 'Use recommended inputs'}
            </button>
          )}
        </article>
      )}
      <h2>
        {copy(language === 'am'
          ? 'የግዢ ፍላጎት'
          : language === 'om'
            ? 'Fedhii bittaa'
            : 'Purchase intentions')}
      </h2>
      {services.includes('sms') && (
        <label>
          <input type="checkbox" name="sms" defaultChecked={plan?.sms} /> {copy("Send order updates by SMS to my verified phone")}
        </label>
      )}
      {tested && (
        <label>
          <input
            type="checkbox"
            checked={wait}
            onChange={(event) => setWait(event.target.checked)}
          />{' '}
          {copy("Soil review only — clear input requests")}
        </label>
      )}
      {!(tested && wait) && (
        <>
          <Lines
            pilot={pilot}
            key={String(apply)}
            lines={apply ? recommended : plan?.lines.length ? plan.lines : undefined}
          />
          <label>
            <input name="confirmed" type="checkbox" defaultChecked={plan?.confirmed} />{' '}
            {translate('Confirm as a pre-order request (not payment or guaranteed stock)')}
          </label>
        </>
      )}
      </>}
      <section>
        <button className={styles.primary}>
          {copy(language === 'am'
            ? 'ዕቅዱን አስቀምጥ'
            : language === 'om'
              ? 'Karoora olkaa’i'
              : 'Save seasonal plan')}
        </button>
        {plan && (
          <button
            type="button"
            onClick={() => {
              if (window.confirm(copy('Delete this plan, soil review and any pre-order?')))
                void submit({
                  action: 'cancel',
                  id: plan.id,
                  revision: plan.revision,
                });
            }}
          >
            {copy("Delete plan")}
          </button>
        )}
      </section>
    </form>
  );
}
export default function Planning() {
  const scope = useDiagnosisSessionScope();
  return <PlanningWorkspace key={scope} signedIn={scope !== "guest" && scope !== "invalid-session"} />;
}

function PlanningWorkspace({ signedIn }: { signedIn: boolean }) {
  const copy = useCopy();
  const translate = useLabels();
  const { language } = useApp();
  const [view, setView] = useState<PlanningView>();
  const [plots, setPlots] = useState<LandRecord[]>([]);
  const [farms, setFarms] = useState<Farm[]>([]);
  const [selection, select] = useState('');
  const [message, notify] = useState('Loading…');
  const [busy, setBusy] = useState(false);
  const [admin, toggle] = useState(false);
  useEffect(() => {
    if (!signedIn) return;
    let active = true;
    Promise.all([
      apiClient.getLandRecords(undefined, true),
      apiClient.getFarms(true),
      apiRequest<PlanningView>('/planning'),
    ])
      .then(([records, farms, response]) => {
        if (!active) return;
        if (!response.data) throw Error(response.error?.message ?? 'Please sign in.');
        setView(response.data);
        setPlots(records);
        setFarms(farms);
        notify('');
      })
      .catch((error) => {
        if (active) notify(error.message);
      });
    return () => {
      active = false;
    };
  }, [signedIn]);
  const submit: Submit = async (body) => {
    setBusy(true);
    const response = await apiRequest<PlanningView>('/planning', {
      method: 'POST',
      body: JSON.stringify(body),
    });
    setBusy(false);
    if (response.data) {
      setView(response.data);
      select('');
      notify('Saved successfully.');
    } else notify(response.error?.message ?? 'Unable to save.');
    window.scrollTo(0, 0);
  };
  const plan = view?.plans.find((item) => item.id === selection);
  const plot = plots.find((item) => item.id === (plan?.plotId ?? selection));
  return (
    <div className={styles.root}>
      {admin ? (
        <header className={styles.banner}>
          <div>
            <span>{view?.demand ? 'EABC' : 'Gebere 360'}  /  KAMA</span>
            <h1>{view?.demand ? {en:'Pilot dashboard',om:'Gabatee yaalii',am:'የሙከራ ዳሽቦርድ'}[language] : copy('Agronomist workspace')}</h1>
          </div>
          <svg viewBox="0 0 300 120" preserveAspectRatio="none" aria-hidden="true">
            <circle cx="218" cy="42" r="23" fill="#e4c16e"/>
            {Array.from({length:13},(_,i)=><path key={i} d={`M0 ${114+i*5} Q90 ${20+i*6} 170 ${72+i*5} T320 ${32+i*7}`} fill="none" stroke="#a5d3a2" strokeWidth="1.5"/>)}
          </svg>
        </header>
      ) : <>
      <header>

        <h1 className="text-white">
          {copy(language === 'am'
            ? 'ግብዓቶችና የአፈር ምክር'
            : language === 'om'
              ? 'Galteewwanii fi gorsa biyyee'
              : 'Inputs & soil advice')}
        </h1>
        <p>{copy("Choose a plot to review recommendations and request supplies.")}</p>
      </header>
      <Practice/>
      <Link href="/soil" className="inline-flex items-center font-semibold underline underline-offset-4">
        {{en:"Check soil and purchase quantities without signing in",om:"Osoo hin seenin biyyee fi hamma bittaa ilaali",am:"ሳይገቡ አፈርና የግዢ መጠን ያረጋግጡ"}[language]} →
      </Link>
      </>}
      {signedIn ? <p role="status">{copy(message)}</p> : (
        <article>
          <Link href="/auth/login?next=planning" className="inline-flex items-center font-semibold underline underline-offset-4">
            {{en:"Sign in to open saved plots and soil reviews",om:"Maasii fi gorsa biyyee olkaa’ame banuuf seeni",am:"የተቀመጡ ማሳዎችንና የአፈር ምክር ለማየት ይግቡ"}[language]} →
          </Link>
        </article>
      )}
      {view && (
        <fieldset disabled={busy}>
          {view.queue && (
            <section>
              <button onClick={() => toggle(!admin)}>
                {copy(admin ? 'My plots' : view.demand ? 'EABC dashboard' : 'Agronomist workspace')}
              </button>
              {copy(view.demo && 'Development sandbox · sample data only')}
            </section>
          )}
          {admin ? (
            <Operations view={view} submit={submit} />
          ) : (
            <>
              <h2>
                {copy(language === 'am'
                  ? 'የወቅቱ ዕቅዶቼ'
                  : language === 'om'
                    ? 'Karoorawwan koo'
                    : 'My seasonal plans')}
              </h2>
              {!view.plans.length && <p>{copy("No plans yet. Start with a saved plot.")}</p>}
              {view.plans.map((item) => (
                <article key={item.id}>
                  <strong>
                    {plots.find((record) => record.id === item.plotId)?.plotName} · {copy(item.crop)} /{' '}
                    {copy(item.season)} {item.year}
                  </strong>
                  <p>
                    {item.woreda} ·{' '}
                    {translate(
                      item.status ?? (item.confirmed ? 'Pre-order requested' : 'Tentative'),
                    )}{' '}
                    · {item.lines.map((line) => line.product + ' ' + line.kg + ' kg').join(', ')}{' '}
                    {item.review ? ' · Advice ready' : ''}
                  </p>
                  <Counter plan={item}/>
                  {view.supportsPilot && <Harvest plan={item} submit={submit}/>}
                  {item.status === 'approved' && view.services?.includes('checkout') && (
                    <button
                      onClick={async () => {
                        const response = await apiRequest<{ url: string }>('/planning/partner', {
                          method: 'POST',
                          body: JSON.stringify({ service: 'checkout', id: item.id }),
                        });
                        if (response.data) window.location.assign(response.data.url);
                        else notify(response.error?.message ?? 'Unable to open checkout');
                      }}
                    >
                      {copy("Review payment at provider")}
                    </button>
                  )}
                  <button onClick={() => select(item.id)}>
                    {translate(
                      item.harvest || item.status === 'approved' || item.status === 'fulfilled'
                        ? 'View order'
                        : 'Review / edit',
                    )}
                  </button>
                </article>
              ))}
              <label>
                {translate('New plan · one per plot and season')}
                <select
                  value={plan ? '' : selection}
                  onChange={(event) => select(event.target.value)}
                >
                  <option value="">{translate('Choose a plot')}</option>
                  {plots.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.plotName}
                    </option>
                  ))}
                </select>
              </label>
              <Link href="/land-calculator">{translate('Measure and save a plot')} →</Link>
              {plot && (
                <fieldset disabled={!!plan?.harvest || plan?.status === 'approved' || plan?.status === 'fulfilled'}>
                  <Editor
                    pilot={!!view.supportsPilot}
                    services={view.services ?? []}
                    key={selection}
                    plot={plot}
                    farm={farms.find((item) => item.id === plot.farmId)}
                    plan={plan}
                    submit={submit}
                  />
                </fieldset>
              )}
            </>
          )}
        </fieldset>
      )}
    </div>
  );
}
