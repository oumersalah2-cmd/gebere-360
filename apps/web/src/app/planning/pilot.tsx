import { yieldDifference } from '@/lib/yield-comparison';
import styles from './planning.module.css';
import { useApp } from '@/context/AppContext';
import { matchesAdvice, recommendedLines, type Plan, type PlanningView } from '@gebere/shared';
import { Field, type Submit } from './fields';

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
        <select name="affordable" defaultValue={soil?.affordable}>
          <option value="unknown">—</option>
          <option value="yes">{t('Yes', 'Eeyyee', 'አዎ')}</option>
          <option value="no">{t('No', 'Lakki', 'አይ')}</option>
        </select>
      </label>
    </>
  );
}
export function Counter({ plan, submit }: { plan: Plan; submit?: Submit }) {
  const t = usePilotText(),
    r = plan.receipt,
    match = matchesAdvice(plan);
  return (
    <>
      {plan.review && (
        <div>
          <strong>{t('Reviewed quantities', 'Hamma mirkanaa’e', 'የተረጋገጠ መጠን')}</strong>
          <p>
            {recommendedLines(plan)
              ?.map((i) => i.product + ' · ' + i.kg + ' kg')
              .join(' / ')}
          </p>
          <p>
            {match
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
        </p>
      )}
      {submit && plan.status === 'approved' && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const f = new FormData(e.currentTarget);
            if (
              window.confirm(
                t(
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
                receipt: { ...Object.fromEntries(f), total: Number(f.get('total')) },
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
          <label>
            <input type="checkbox" required />{' '}
            {t(
              'The receipt matches all ordered products and weights.',
              'Nagaheen oomishaa fi ulfaatina ajajame waliin walsima.',
              'ደረሰኙ ከታዘዘው ምርትና ክብደት ጋር ይዛመዳል።',
            )}
          </label>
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
export function Report({ data: d }: { data: NonNullable<PlanningView['pilot']> }) {
  const t = usePilotText();
  return (
    <article>
      <h2>{t('Season results', 'Bu’aa waqtii', 'የወቅቱ ውጤት')}</h2>
      <p>
        {t(
          'Plots tested · tests · mean cost',
          'Maasii · qorannoo · baasii giddugaleessaa',
          'ማሳዎች · ምርመራዎች · አማካይ ወጪ',
        )}{' '}
        — {d.plots} · {d.tests} · {d.meanCost?.toFixed(2) ?? '—'} ETB
      </p>
      <p>
        {t('Affordable', 'Gatii madaalawaa', 'ተመጣጣኝ ዋጋ')} {d.affordable}/{d.responses} ·{' '}
        {t('Receipts', 'Nagaheewwan', 'ደረሰኞች')} {d.receipts} ·{' '}
        {t('Matched / reviewed', 'Kan walsime / ilaalame', 'የተዛመደ / የተገመገመ')} {d.matched}/
        {d.compared} · {t('Lime matched', 'Nooraa walsime', 'የተዛመደ ኖራ')} {d.limeMatched}/
        {d.limeRecommended}
      </p>
      <strong>
        {t(
          'Mean yield · advised / comparison',
          'Callaa giddugaleessaa · gorsa / madaallii',
          'አማካይ ምርት · ምክር / ማነጻጸሪያ',
        )}{' '}
        (kg/ha)
      </strong>
      {d.yields.map((y) => {
        const diff = yieldDifference(y.advised, y.control);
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
            <p>{y.label}</p>
            <dl>
              <div>
                <dt>
                  {t('Advised', 'Gorsa argate', 'ምክር ያገኘ')} (n={y.advisedCount})
                </dt>
                <dd>{y.advised?.toFixed(1) ?? '—'} kg/ha</dd>
              </div>
              <div>
                <dt>
                  {t('Control', 'Walbira qabuu', 'ማነጻጸሪያ')} (n={y.controlCount})
                </dt>
                <dd>{y.control?.toFixed(1) ?? '—'} kg/ha</dd>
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
                  {diff
                    ? signed(diff.delta) +
                      ' kg/ha' +
                      (diff.percent === null ? '' : ' (' + signed(diff.percent) + '%)')
                    : '—'}
                </dd>
              </div>
            </dl>
          </div>
        );
      })}
    </article>
  );
}
