import { useState } from 'react';
import { pilotRate } from '@/lib/pilot-measures';
import { yieldDifference, yieldWidths } from '@/lib/yield-comparison';
import styles from './planning.module.css';
import { useApp } from '@/context/AppContext';
import { matchesAdvice, recommendedLines, type Plan, type PlanningView } from '@gebere/shared';
import { Field, Lines, deliveryLines, type Submit } from './fields';

export function usePilotText() {
  const { language } = useApp();
  return (en: string, om: string, am: string) => ({ en, om, am })[language];
}
export function Sample({ soil }: { soil: Plan['soil'] }) {
  const t = usePilotText();
  return (
    <>
      <Field
        name="sampleId"
        title={t('Sample ID', 'Lakkoofsa saamudaa', 'የናሙና ቁጥር')}
        value={soil?.sampleId}
      />
      <Field
        name="cost"
        type="number"
        title={t('Test cost (ETB)', 'Baasii qorannoo (ETB)', 'የምርመራ ወጪ (ብር)')}
        value={soil?.cost}
        optional
      />
      <label>
        {t('Was the test affordable?', 'Gatiin qorannoo madaalawaa turee?', 'ዋጋው ተመጣጣኝ ነበር?')}
        <select
          required
          name="affordable"
          defaultValue={soil?.affordable ?? (soil ? 'unknown' : '')}
        >
          <option disabled value="">
            {t('Choose a response', 'Deebii filadhu', 'መልስ ይምረጡ')}
          </option>
          <option value="unknown">{t('No response', 'Deebiin hin jiru', 'መልስ የለም')}</option>
          <option value="yes">{t('Yes', 'Eeyyee', 'አዎ')}</option>
          <option value="no">{t('No', 'Lakki', 'አይ')}</option>
        </select>
      </label>
    </>
  );
}
export function Counter({ plan, submit }: { plan: Plan; submit?: Submit }) {
  const [delivery, setDelivery] = useState<Plan['lines'] | null>(null);
  const t = usePilotText(),
    r = plan.receipt,
    entering = !!submit && plan.status === 'approved' && !r,
    advice = recommendedLines(plan),
    compared = r ? r.lines : entering ? delivery : plan.lines,
    match = compared?.length ? matchesAdvice(plan, compared) : null;
  return (
    <>
      {plan.review && (
        <div>
          <strong>{t('Reviewed quantities', 'Hamma mirkanaa’e', 'የተረጋገጠ መጠን')}</strong>
          <p>
            {advice?.map((i) => i.product + ' · ' + i.kg + ' kg')
              .join(' / ')}
          </p>
          <p>
            {t('Estimated cost', 'Baasii tilmaamame', 'የተገመተ ወጪ')} · {advice?.reduce((sum, line) => sum + line.kg * line.price, 0).toFixed(2)} ETB
          </p>
          <p role="status">
            {entering && !delivery
              ? t('Enter the delivered amounts to check the receipt.', 'Nagahee mirkaneessuuf hamma kenname galchi.', 'ደረሰኙን ለማረጋገጥ የተሰጠውን መጠን ያስገቡ።')
              : r && !r.lines?.length
              ? t('Older receipt without item quantities', 'Nagahee durii hamma hin qabne', 'የምርት መጠን የሌለበት የቆየ ደረሰኝ')
              : !compared?.length
              ? t('No purchase requested', 'Bittaan hin gaafatamne', 'ግዢ አልተጠየቀም')
              : match
                ? t('Matches advice', 'Gorsa waliin walsima', 'ከምክሩ ጋር ይዛመዳል')
                : t(
                    'Different from advice. Check products and quantities.',
                    'Gorsa irraa adda. Oomishaa fi hamma mirkaneessi.',
                    'ከምክሩ ይለያል። ምርቱንና መጠኑን ያረጋግጡ።',
                  )}
          </p>
        </div>
      )}
      {r && (
        <p>
          {r.cooperative} · #{r.reference} · {r.date} · {r.total.toFixed(2)} ETB
          {r.lines?.map(line => " · " + line.product + " " + line.kg + " kg")}
        </p>
      )}
      {entering && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const f = new FormData(e.currentTarget);
            const lines = deliveryLines(f);
            if (!lines) {
              window.alert(t('Enter a product and a weight above zero for each item.', 'Tokkoon tokkoon meeshaatiif maqaa fi ulfaatina zeeroo ol ta’e galchi.', 'ለእያንዳንዱ ዕቃ ስምና ከዜሮ በላይ ክብደት ያስገቡ።'));
              return;
            }
            if (
              window.confirm(
                matchesAdvice(plan, lines) === false ? t(
                  'This delivery differs from the advice. Record what was delivered and deduct it from stock?',
                  'Kan kenname gorsa irraa adda. Hamma kenname galmeessitee kuusaa irraa hir’istaa?',
                  'የተሰጠው ከምክሩ ይለያል። የተሰጠውን መዝግበው ከክምችት ይቀንሱ?',
                ) : t(
                  'Record this sale and deduct the listed quantities from stock?',
                  'Gurgurtaa kana galmeessitee kuusaa irraa hir’istaa?',
                  'ሽያጩን መዝግበው ከክምችት ይቀንሱ?',
                ),
              )
            )
              void submit({
                action: 'decide',
                status: 'fulfilled',
                id: plan.id,
                revision: plan.revision,
                receipt: { cooperative: f.get('cooperative'), reference: f.get('reference'), date: f.get('date'), total: Number(f.get('total')), lines },
              });
          }}
        >
          <section>
            <Field
              name="cooperative"
              title={t('Cooperative', 'Waldaa hojii gamtaa', 'ህብረት ሥራ ማህበር')}
            />
            <Field name="reference" title={t('Receipt number', 'Lakkoofsa nagahee', 'የደረሰኝ ቁጥር')} />
            <Field name="date" type="date" title={t('Sale date', 'Guyyaa gurgurtaa', 'የሽያጭ ቀን')} />
            <Field
              name="total"
              type="number"
              title={t('Paid (ETB)', 'Kaffalame (ETB)', 'የተከፈለ (ብር)')}
            />
          </section>
          <p>{t(
            'Enter the products and amounts the farmer received. Remove undelivered items.',
            'Oomishaa fi hamma qonnaan bulaan fudhate galchi. Kan hin kennamne haqi.',
            'ገበሬው የተቀበለውን ምርትና መጠን ያስገቡ። ያልቀረበውን ያስወግዱ።',
          )}</p>
          <Lines key={plan.revision} lines={plan.lines} pilot entry="sale" onDelivery={setDelivery} />
          <button>{t('Record cooperative sale', 'Gurgurtaa galmeessi', 'የማህበሩን ሽያጭ መዝግብ')}</button>
        </form>
      )}
    </>
  );
}
export function Harvest({ plan, submit }: { plan: Plan; submit: Submit }) {
  const t = usePilotText(),
    h = plan.harvest;
  if (plan.confirmed && plan.status !== 'fulfilled' && plan.status !== 'rejected') return null;
  return (
    <details key={plan.revision}>
      <summary>
        {t('Harvest', 'Callaa', 'ምርት')} ·{' '}
        {h ? (h.kg / plan.area).toFixed(1) + ' kg/ha' : plan.area + ' ha'}
      </summary>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const f = new FormData(e.currentTarget);
          void submit({
            action: 'harvest',
            id: plan.id,
            revision: plan.revision,
            harvest: {
              date: f.get('date'),
              kg: Number(f.get('kg')),
              group: h?.group ?? f.get('group'),
            },
          });
        }}
      >
        <p>
          {t(
            'Use the entire plot. Saving closes the seasonal plan. Choose a group only if assigned by the pilot team.',
            'Maasii guutuu fayyadami. Olkaa’uun karoora cufa. Garee ramadamte qofa filadhu.',
            'ሙሉ ማሳውን ይጠቀሙ። ሲያስቀምጡ ዕቅዱ ይዘጋል። የተመደቡበትን ቡድን ብቻ ይምረጡ።',
          )}
        </p>
        <section>
          <Field
            name="date"
            type="date"
            title={t('Harvest date', 'Guyyaa sassaabbii', 'የምርት ቀን')}
            value={h?.date}
          />
          <Field
            name="kg"
            type="number"
            title={t('Total harvest (kg)', 'Callaa waliigalaa (kg)', 'ጠቅላላ ምርት (ኪግ)')}
            value={h?.kg}
          />
          <label>
            {t('Pilot group', 'Garee yaalii', 'የሙከራ ቡድን')}
            <select name="group" disabled={!!h} defaultValue={h?.group}>
              <option value="unassigned">{t('Unassigned', 'Hin ramadamne', 'ያልተመደበ')}</option>
              {plan.review ? (
                <option value="advised">{t('Advised', 'Gorsa argate', 'ምክር ያገኘ')}</option>
              ) : (
                <option value="control">{t('Comparison', 'Walbira qabuu', 'ማነጻጸሪያ')}</option>
              )}
            </select>
          </label>
        </section>
        <button>{t('Save harvest', 'Callaa olkaa’i', 'ምርት አስቀምጥ')}</button>
      </form>
    </details>
  );
}
function RateChart({
  count,
  total,
  caption,
  empty,
}: {
  count: number;
  total: number;
  caption: string;
  empty: string;
}) {
  const value = pilotRate(count, total);
  if (!value) return <div className={styles.empty}>{empty}</div>;
  return (
    <figure className={styles.rateChart}>
      <div className={styles.donut}>
        <svg aria-hidden="true" viewBox="0 0 100 100" fill="none" strokeWidth="9">
          <circle cx="50" cy="50" r="44" stroke="#e1ebe8" />
          <circle
            cx="50"
            cy="50"
            r="44"
            pathLength="100"
            stroke="currentColor"
            strokeDasharray={value.percentage + ' 100'}
            transform="rotate(-90 50 50)"
          />
        </svg>
        <b>{value.percentage}%</b>
      </div>
      <figcaption>
        <strong>
          {count} / {total}
        </strong>
        {caption}
      </figcaption>
    </figure>
  );
}

export function Report({ data: d, exampleLabel }: { data: NonNullable<PlanningView['pilot']>; exampleLabel?: string }) {
  const t = usePilotText();
  const rate = (yes: number, total: number, empty: string) => {
    const r = pilotRate(yes, total);
    return r ? r.percentage + '% (' + r.count + '/' + r.total + ')' : empty;
  };
  const demo = !!exampleLabel || d.yields.some((y) => /^KAMA QA ONLY ·/i.test(y.label));
  return (
    <article className={styles.pilot}>
      <h2>{exampleLabel
        ? t('Three pilot measures · example', 'Safartuuwwan yaalii sadan · fakkeenya', 'ሦስቱ የሙከራ መለኪያዎች · ምሳሌ')
        : t('KAMA pilot results', 'Bu’aa yaalii KAMA', 'የKAMA ሙከራ ውጤቶች')}</h2>
      {demo && (
        <p className={styles.demo}>
          {t(
            'Includes simulated KAMA records. These figures are for demonstration only.',
            'Galmeewwan fakkeenyaa KAMA of keessaa qaba. Lakkoofsi kun agarsiisaaf qofa.',
            'የKAMA የምሳሌ መረጃን ያካትታል። ቁጥሮቹ ለማሳያ ብቻ ናቸው።',
          )}
        </p>
      )}
      <div className={styles.metrics}>
        <div>
          <h3>
            <span>1</span>
            {t('Soil testing affordability', 'Gatii qorannoo biyyee', 'የአፈር ምርመራ አቅም')}
          </h3>
          <RateChart
            count={d.affordable}
            total={d.responses}
            empty={t('No responses yet', 'Hanga ammaatti deebiin hin jiru', 'እስካሁን መልስ የለም')}
            caption={t(
              'Reported affordable among responses',
              'Deebii keessaa gatiin madaalawaa kan jedhan',
              'ከመለሱት መካከል ዋጋው ተመጣጣኝ ነው ያሉ',
            )}
          />
          <dl>
            <div>
              <dt>{t('Plots tested', 'Maasii qoratame', 'የተመረመሩ ማሳዎች')}</dt>
              <dd>{d.plots}</dd>
            </div>
            <div>
              <dt>{t('Mean test cost', 'Baasii qorannoo giddugaleessaa', 'አማካይ የምርመራ ወጪ')}</dt>
              <dd>{d.meanCost === null ? '—' : d.meanCost.toFixed(2) + ' ETB'}</dd>
            </div>
            <div>
              <dt>
                {t('Tests without a response', 'Qorannoo deebii hin qabne', 'መልስ ያልተሰጣቸው ምርመራዎች')}
              </dt>
              <dd>{d.tests - d.responses}</dd>
            </div>
          </dl>
        </div>
        <div>
          <h3>
            <span>2</span>
            {t('Purchases matching advice', 'Bittaa gorsa waliin walsimu', 'ከምክሩ ጋር የተዛመዱ ግዢዎች')}
          </h3>
          <RateChart
            count={d.matched}
            total={d.compared}
            empty={t('No reviewed purchases', 'Bittaan ilaalame hin jiru', 'የተገመገመ ግዢ የለም')}
            caption={t(
              'Product and quantity matched the review',
              'Oomishaa fi hammi gorsa waliin walsiman',
              'የምርት ዓይነትና መጠን ከምክሩ ጋር ተዛምደዋል',
            )}
          />
          <dl>
            <div>
              <dt>{t('Receipts', 'Nagaheewwan', 'ደረሰኞች')}</dt>
              <dd>{d.receipts}</dd>
              <dd>{d.unitemized} {t("without item quantities", "hamma oomishaa hin qaban", "የምርት መጠን የሌላቸው")}</dd>
            </div>
            <div>
              <dt>
                {t('Lime matched when advised', 'Nooraa gorsa waliin walsime', 'ከምክሩ ጋር የተዛመደ ኖራ')}
              </dt>
              <dd>{rate(d.limeMatched, d.limeRecommended, '—')}</dd>
            </div>
          </dl>
        </div>
      </div>
      <h3>
        <span>3</span>
        {t('Mean yield by group', 'Callaa giddugaleessaa gareedhaan', 'አማካይ ምርት በቡድን')} (kg/ha)
      </h3>
      {!d.yields.length && (
        <p>
          {t(
            'No grouped harvests yet',
            'Callaan gareedhaan galmaa’e hin jiru',
            'በቡድን የተመዘገበ ምርት የለም',
          )}
        </p>
      )}
      {d.yields.map((y) => {
        const diff = yieldDifference(y.advised, y.control);
        const widths = yieldWidths(y.advised, y.control);
        const signed = (v: number) => (v > 0 ? '+' : '') + v.toFixed(1);
        return (
          <div key={y.label} className={styles.yieldRow}>
            {/^KAMA QA ONLY ·/i.test(y.label) && (
              <strong>
                {t(
                  'Simulated data · not field evidence',
                  'Ragaa fakkeenyaa · bu’aa maasii miti',
                  'የምሳሌ መረጃ · የመስክ ማስረጃ አይደለም',
                )}
              </strong>
            )}
            <p>{exampleLabel ?? y.label.replace(/^KAMA QA ONLY · TEST · KAMA QA 21DEC TEST · /i, '')}</p>
            <dl>
              <div>
                <dt>
                  {t('Advised', 'Gorsa argate', 'ምክር ያገኘ')} (n={y.advisedCount})
                </dt>
                <dd>{y.advised?.toFixed(1) ?? '—'} kg/ha</dd>
                {widths.advised !== null && (
                  <dd aria-hidden="true" className={styles.bar}>
                    <i style={{ width: widths.advised + '%' }} />
                  </dd>
                )}
              </div>
              <div>
                <dt>
                  {t('Control', 'Walbira qabuu', 'ማነጻጸሪያ')} (n={y.controlCount})
                </dt>
                <dd>{y.control?.toFixed(1) ?? '—'} kg/ha</dd>
                {widths.control !== null && (
                  <dd aria-hidden="true" className={styles.bar}>
                    <i style={{ width: widths.control + '%' }} />
                  </dd>
                )}
              </div>
              <div>
                <dt>
                  {t(
                    'Difference vs control',
                    'Garaagarummaa garee madaallii irraa',
                    'ከማነጻጸሪያው ያለው ልዩነት',
                  )}
                </dt>
                <dd>
                  {diff ? (
                    <>
                      {diff.percent !== null && <b>{signed(diff.percent)}%</b>}
                      {signed(diff.delta)} kg/ha
                    </>
                  ) : (
                    '—'
                  )}
                </dd>
              </div>
            </dl>
          </div>
        );
      })}
    </article>
  );
}
