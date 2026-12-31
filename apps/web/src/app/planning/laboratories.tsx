import { useEffect, useRef, useState } from 'react';
import { FlaskConical } from 'lucide-react';
import {
  price,
  stages,
  timing,
  type LabView,
  type LandRecord,
  type Offer,
  type Plan,
  type Stage,
} from '@gebere/shared';
import { apiRequest } from '@/lib/api-client';
import { Field } from './fields';
import { usePilotText } from './pilot';

export function Laboratories({
  view,
  update,
  plots,
  admin,
  requestedPlot,
  startPlan,
}: {
  view?: LabView;
  update: (v: LabView) => void;
  plots: LandRecord[];
  admin: boolean;
  requestedPlot: string;
  startPlan?: (plotId: string, test: Plan['soil']) => void;
}) {
  const panel = useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    const showSoilTests = () => {
      if (window.location.hash === '#soil-tests' && panel.current) {
        panel.current.open = true;
        panel.current.scrollIntoView({ block: 'start' });
      }
    };
    showSoilTests();
    window.addEventListener('hashchange', showSoilTests);
    return () => window.removeEventListener('hashchange', showSoilTests);
  }, []);
  const t = usePilotText();
  const [busy, setBusy] = useState(false),
    [error, setError] = useState('');
  const [fees, setFees] = useState({
    testing: 0,
    collection: 0,
    transport: 0,
    subsidy: 0,
  });
  const [labId, pick] = useState('');
  const [filter, search] = useState('');
  const [revision, reset] = useState(0);
  const offers = view?.labs.filter((l) => l.active) ?? [];
  const lab = offers.find((l) => l.id === labId);
  const rows =
    view?.samples.filter(
      (s) => admin || plots.some((p) => p.id === s.plotId),
    ) ?? [];
  const available = plots.filter(
    (p) =>
      !rows.some(
        (s) =>
          s.plotId === p.id &&
          s.data.events.length &&
          !['verified', 'rejected', 'cancelled'].includes(
            s.data.events.at(-1)!.stage,
          ),
      ),
  );
  const selected = available.find(p => p.id === requestedPlot);
  const inProgress = !admin && requestedPlot && !selected && plots.find(p => p.id === requestedPlot);
  async function send(body?: object) {
    setBusy(true);
    setError('');
    const res = await apiRequest<LabView>(
      '/planning/labs',
      body ? { method: 'POST', body: JSON.stringify(body) } : {},
    );
    setBusy(false);
    if (res.data) {
      update(res.data);
      reset((n) => n + 1);
      pick('');
      setFees({ testing: 0, collection: 0, transport: 0, subsidy: 0 });
      search('');
    } else
      setError(
        res.error?.message ||
          t(
            'Could not load tests',
            'Qorannoo fe’uu hin dandeenye',
            'ምርመራ አልተገኘም',
          ),
      );
  }
  const labels: Record<Stage, string> = {
    requested: t('Requested', 'Gaafatame', 'ተጠይቋል'),
    collected: t('Collected', 'Fudhatame', 'ተሰብስቧል'),
    transit: t('In transit', 'Karaa irra', 'በጉዞ ላይ'),
    received: t('Received at lab', 'Laaboraatorii ga’e', 'ላብ ደርሷል'),
    analysis: t('Analysis', 'Xiinxala', 'ትንተና'),
    reported: t('Reported', 'Gabaafame', 'ውጤት ቀርቧል'),
    verified: t('Verified', 'Mirkanaa’e', 'ተረጋግጧል'),
    rejected: t('Rejected', 'Didame', 'ውድቅ ሆኗል'),
    cancelled: t('Cancelled', 'Haqame', 'ተሰርዟል'),
  };
  const feeNames = {
    testing: t('Lab fee', 'Gatii qorannoo', 'የላብ ክፍያ'),
    collection: t('Collection', 'Saamuda fudhachuu', 'የናሙና ስብሰባ'),
    transport: t('Transport', 'Geejjiba', 'መጓጓዣ'),
    subsidy: t('Subsidy', 'Deeggarsa', 'ድጎማ'),
  };
  const days = t(
    'calendar days from request',
    'guyyoota gaaffii irraa',
    'ቀናት ከጥያቄው ጀምሮ',
  );
  const quote = (o: Pick<Offer, keyof typeof fees>) => (
    <div className="rounded-xl bg-emerald-950 p-4 text-white">
      <div className="text-xs">
        {t('Total', 'Waliigala', 'ድምር')} {price(o).total.toFixed(2)} −{' '}
        {feeNames.subsidy} {o.subsidy.toFixed(2)} ETB
      </div>
      <strong className="text-lg">
        {t('Farmer share', 'Qooda qonnaan bulaa', 'የገበሬ ድርሻ')} ·{' '}
        {price(o).due.toFixed(2)} ETB
      </strong>
    </div>
  );
  const detail = (o: Offer) => (
    <>
      <strong>
        {o.name} · {o.location}
      </strong>
      <p>
        {o.panel} · {o.days} {days} · {o.contact}
      </p>
      <p>
        {feeNames.testing} {o.testing} + {feeNames.collection} {o.collection} +{' '}
        {feeNames.transport} {o.transport} ETB{' '}
        {o.subsidy > 0 && ' · ' + o.sponsor}
      </p>
      {quote(o)}
    </>
  );
  const title = t('Soil testing', 'Qorannoo biyyee', 'የአፈር ምርመራ');
  const finished = rows.filter(
    (s) => s.data.events.at(-1)?.stage === 'verified',
  );
  return (
    <details
      ref={panel}
      id="soil-tests"
      className="my-5 rounded-2xl border border-emerald-200 bg-emerald-50 p-4"
    >
      <summary className="cursor-pointer text-lg font-bold">
        <FlaskConical className="mr-2 inline" size={21} />
        {title} ·{' '}
        {admin
          ? t('Laboratory management', 'Bulchiinsa laaboraatorii', 'የላብ አስተዳደር')
          : t(
              'Fees & sample tracking',
              'Baasii fi hordoffii saamudaa',
              'ክፍያና ናሙና ክትትል',
            )}
      </summary>
      <fieldset disabled={busy}>
        <section>
          <button type="button" onClick={() => send()}>
            {t('Refresh', 'Haaromsi', 'አድስ')}
          </button>
          <span role="status">
            {busy
              ? '…'
              : error ||
                (!view
                  ? t(
                      'Refresh to load labs',
                      'Laaboraatorii fe’uuf haaromsi',
                      'ላቦችን ለማየት ያድሱ',
                    )
                  : '')}
          </span>
        </section>
        {view && (
          <div key={revision}>
            {inProgress && (
              <p role="status">{inProgress.plotName} · {t(
                'A test is already in progress. Track the sample below.',
                'Qorannoon jalqabameera. Saamuda kee armaan gaditti hordofi.',
                'ምርመራ እየተካሄደ ነው። ናሙናዎን ከታች ይከታተሉ።',
              )}</p>
            )}
            {admin && view.admin && (
              <>
                <p>
                  {labels.verified} · {finished.length} / {rows.length} ·{' '}
                  {t(
                    'Overdue open samples',
                    'Saamuda yeroon darbe',
                    'የዘገዩ ናሙናዎች',
                  )}{' '}
                  {
                    rows.filter(
                      (s) =>
                        timing(s).late &&
                        !['rejected', 'cancelled', 'verified'].includes(
                          s.data.events.at(-1)!.stage,
                        ),
                    ).length
                  }
                </p>
                <details>
                  <summary className="cursor-pointer font-bold">
                    {t(
                      'Manage lab offers',
                      'Tajaajila laaboraatorii bulchi',
                      'የላብ አገልግሎት ያስተዳድሩ',
                    )}
                  </summary>
                  {view.labs.map((l) => (
                    <article key={l.id}>
                      {detail(l.data)}
                      <button
                        type="button"
                        onClick={() =>
                          send({ action: 'pause', id: l.id, active: !l.active })
                        }
                      >
                        {l.active
                          ? t('Pause', 'Dhaabi', 'አቁም')
                          : t('Resume', 'Itti fufi', 'ቀጥል')}
                      </button>
                    </article>
                  ))}
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      void send({
                        action: 'publish',
                        offer: {
                          ...Object.fromEntries(new FormData(e.currentTarget)),
                          ...fees,
                          days: Number(
                            new FormData(e.currentTarget).get('days'),
                          ),
                        },
                      });
                    }}
                  >
                    <h2>
                      {t(
                        'Publish confirmed prices only',
                        'Gatii mirkanaa’e qofa maxxansi',
                        'የተረጋገጠ ዋጋ ብቻ ያትሙ',
                      )}
                    </h2>
                    <section>
                      <Field
                        name="name"
                        title={t('Laboratory', 'Laaboraatorii', 'ላቦራቶሪ')}
                      />
                      <Field
                        name="location"
                        title={t(
                          'Service area',
                          'Naannoo tajaajilaa',
                          'የአገልግሎት አካባቢ',
                        )}
                      />
                      <Field
                        name="contact"
                        title={t('Public contact', 'Quunnamtii', 'የሕዝብ መገናኛ')}
                      />
                      <Field
                        name="panel"
                        title={t(
                          'Tests included',
                          'Qorannoowwan',
                          'የምርመራ ዝርዝር',
                        )}
                      />
                      <label>
                        {days}
                        <input
                          name="days"
                          type="number"
                          required
                          min="1"
                          max="365"
                        />
                      </label>
                    </section>
                    <section>
                      {(Object.keys(fees) as (keyof typeof fees)[]).map((k) => (
                        <label key={k}>
                          {feeNames[k]} (ETB)
                          <input
                            required
                            type="number"
                            min="0"
                            step=".01"
                            max={k === 'subsidy' ? price(fees).total : 1000000}
                            defaultValue={0}
                            onChange={(e) =>
                              setFees({ ...fees, [k]: Number(e.target.value) })
                            }
                          />
                        </label>
                      ))}
                      <Field
                        name="sponsor"
                        optional={!fees.subsidy}
                        title={t('Subsidy provider', 'Deeggaraa', 'የድጎማ ሰጪ')}
                      />
                    </section>
                    {quote(fees)}
                    <button>{t('Publish offer', 'Maxxansi', 'አትም')}</button>
                  </form>
                </details>
              </>
            )}
            {!admin &&
              (!offers.length ? (
                <p>
                  {t(
                    'No confirmed lab prices yet. You can still enter an existing test in a seasonal plan.',
                    'Gatiin mirkanaa’e hin jiru. Bu’aa duraanii karoora keessatti galchi.',
                    'የተረጋገጠ ዋጋ የለም። የቀድሞ ውጤት በወቅታዊ ዕቅድ ያስገቡ።',
                  )}
                </p>
              ) : (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    void send({
                      action: 'request',
                      labId,
                      ...Object.fromEntries(new FormData(e.currentTarget)),
                    });
                  }}
                >
                  <label>
                    {t(
                      'Compare laboratories',
                      'Laaboraatorii wal bira qabi',
                      'ላቦችን ያወዳድሩ',
                    )}
                    <select
                      required
                      value={labId}
                      onChange={(e) => pick(e.target.value)}
                    >
                      <option value="">—</option>
                      {offers.map((l) => (
                        <option key={l.id} value={l.id}>
                          {l.data.name} · {l.data.location} · {l.data.panel} ·{' '}
                          {price(l.data).due} ETB · {l.data.days} {days}
                        </option>
                      ))}
                    </select>
                  </label>
                  {lab && detail(lab.data)}
                  {available.length ? (
                    <>
                      <section>
                        <label>
                          {t('Saved plot', 'Maasii galmaa’e', 'የተመዘገበ ማሳ')}
                          <select name="plotId" required defaultValue={selected?.id ?? ''}>
                            <option value="">—</option>
                            {available.map((p) => (
                              <option key={p.id} value={p.id}>
                                {p.plotName} · {p.areaHectares} ha
                              </option>
                            ))}
                          </select>
                        </label>
                        <label>
                          {t(
                            'Can you afford this quote?',
                            'Gatii kana kaffaluu dandeessaa?',
                            'ይህን ዋጋ መክፈል ይችላሉ?',
                          )}
                          <select name="affordable" defaultValue="unknown">
                            <option value="unknown">—</option>
                            <option value="yes">
                              {t('Yes', 'Eeyyee', 'አዎ')}
                            </option>
                            <option value="no">{t('No', 'Lakki', 'አይ')}</option>
                          </select>
                        </label>
                      </section>
                      <p>
                        {t(
                          'No payment is taken. Contact the lab to arrange collection.',
                          'Kaffaltiin hin fudhatamu. Laaboraatorii quunnami.',
                          'ክፍያ አይፈጸምም። ናሙና ለማስረከብ ላቡን ያነጋግሩ።',
                        )}
                      </p>
                      <button>
                        {t('Request test', 'Qorannoo gaafadhu', 'ምርመራ ይጠይቁ')}
                      </button>
                    </>
                  ) : (
                    <p>
                      {t(
                        'Save a plot without an active sample first.',
                        'Maasii saamuda hin qabne galchi.',
                        'ክፍት ናሙና የሌለው ማሳ ያስመዝግቡ።',
                      )}
                    </p>
                  )}
                </form>
              ))}
            {rows.length > 0 && (
              <label>
                {t(
                  'Find sample or plot',
                  'Saamuda ykn maasii barbaadi',
                  'ናሙና ወይም ማሳ ይፈልጉ',
                )}
                <input
                  type="search"
                  value={filter}
                  onChange={(e) => search(e.target.value)}
                />
              </label>
            )}
            {rows
              .filter((s) =>
                [s.id, s.data.plot, s.data.offer.name]
                  .join(' ')
                  .toLowerCase()
                  .includes(filter.toLowerCase()),
              )
              .map((s) => {
                const { events, plot, result, offer } = s.data,
                  stage = events.at(-1)!.stage,
                  next = stages[stages.indexOf(stage) + 1],
                  closed = ['verified', 'cancelled', 'rejected'].includes(
                    stage,
                  ),
                  clock = timing(s);
                const move = {
                  action: 'advance',
                  id: s.id,
                  version: s.version,
                };
                return (
                  <article key={s.id}>
                    <strong>
                      {plot} · {labels[stage]}
                    </strong>
                    <p className="font-mono text-xs">{s.id}</p>
                    <p>
                      {offer.name} · {price(offer).due} ETB · {clock.hours}{' '}
                      {t('hours elapsed', 'sa’aatii darbe', 'ሰዓት አልፏል')}
                    </p>
                    <p className={clock.late ? 'text-amber-800 font-bold' : ''}>
                      {t('Due', 'Guyyaa xumuraa', 'የማጠናቀቂያ ቀን')}{' '}
                      {new Date(clock.due).toLocaleString()}{' '}
                      {clock.late &&
                        !closed &&
                        t('Overdue', 'Yeroon darbe', 'ዘግይቷል')}
                    </p>
                    <details>
                      <summary className="cursor-pointer">
                        {t(
                          'Fee details & tracking history',
                          'Baasii fi seenaa hordoffii',
                          'ክፍያ እና የክትትል ታሪክ',
                        )}
                      </summary>
                      {detail(offer)}
                      {events.map((e) => (
                        <p key={e.stage}>
                          {new Date(e.at).toLocaleString()} · {labels[e.stage]}{' '}
                          {e.note}
                        </p>
                      ))}
                    </details>
                    {result && (
                      <p>
                        {result.type} · pH {result.ph} ·{' '}
                        {t('Organic matter', 'Wantoota orgaanikii', 'ኦርጋኒክ ቁስ')}{' '}
                        {result.organic}% · N {result.nitrogen} · P{' '}
                        {result.phosphorus} · K {result.potassium}
                      </p>
                    )}
                    {startPlan && result && stage === 'verified' && (
                      <button type="button" onClick={() => startPlan(s.plotId, result)}>
                        {t('Start a new plan with this test', 'Qorannoo kanaan karoora haaraa jalqabi', 'በዚህ ውጤት አዲስ ዕቅድ ይጀምሩ')} →
                      </button>
                    )}
                    {!admin && stage === 'requested' && (
                      <button
                        type="button"
                        onClick={() => send({ ...move, stage: 'cancelled' })}
                      >
                        {t('Cancel request', 'Gaaffii haqi', 'ጥያቄ ሰርዝ')}
                      </button>
                    )}
                    {admin && !closed && (
                      <form
                        onSubmit={(e) => {
                          e.preventDefault();
                          const f = new FormData(e.currentTarget);
                          const reject =
                            (
                              e.nativeEvent as SubmitEvent
                            ).submitter?.getAttribute('value') === 'reject';
                          void send({
                            ...move,
                            note: f.get('note'),
                            stage: reject ? 'rejected' : next,
                            result:
                              !reject && next === 'reported'
                                ? {
                                    ...Object.fromEntries(f),
                                    ph: Number(f.get('ph')),
                                    organic: Number(f.get('organic')),
                                  }
                                : undefined,
                          });
                        }}
                      >
                        {next === 'reported' && (
                          <section>
                            {[
                              'type',
                              'ph',
                              'organic',
                              'nitrogen',
                              'phosphorus',
                              'potassium',
                            ].map((name, i) => (
                              <Field
                                key={name}
                                name={name}
                                title={
                                  [
                                    'Soil type',
                                    'pH',
                                    'Organic matter %',
                                    'Nitrogen + unit',
                                    'Phosphorus + unit',
                                    'Potassium + unit',
                                  ][i]
                                }
                                type={i === 1 || i === 2 ? 'number' : 'text'}
                              />
                            ))}
                          </section>
                        )}
                        <Field
                          name="note"
                          optional={next !== 'collected'}
                          title={
                            next === 'collected'
                              ? t(
                                  'Sampling method and depth (cm)',
                                  'Mala fi gad fageenya (cm)',
                                  'የናሙና ዘዴና ጥልቀት (ሴሜ)',
                                )
                              : t(
                                  'Farmer-visible note or rejection reason',
                                  'Yaada ykn sababii diduu',
                                  'ማስታወሻ ወይም የውድቅ ምክንያት',
                                )
                          }
                        />
                        <section>
                          <button>→ {labels[next]}</button>
                          <button value="reject" formNoValidate>
                            {labels.rejected}
                          </button>
                        </section>
                      </form>
                    )}
                  </article>
                );
              })}
          </div>
        )}
      </fieldset>
    </details>
  );
}
