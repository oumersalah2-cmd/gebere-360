import { useState } from 'react';
import { matchesAdvice, type Plan } from '@gebere/shared';
import { usePilotText } from './pilot';
import styles from './planning.module.css';

// A disposable calculation, never submitted as a farm record or an order.
export function Practice() {
  const t = usePilotText();
  const [area, setArea] = useState('2'),
    [weight, setWeight] = useState('100'),
    [yieldKg, setYield] = useState('4000');
  const a = Number(area),
    w = Number(weight),
    y = Number(yieldKg);
  const valid =
    area !== '' &&
    a > 0 &&
    a <= 100000 &&
    weight !== '' &&
    w > 0 &&
    w <= 1e8 &&
    yieldKg !== '' &&
    y >= 0 &&
    y <= 1e8;
  const product = { kind: 'Fertilizer' as const, product: 'QA-01' };
  const example: Plan = {
    plotId: 'example',
    id: 'example',
    revision: 'example',
    crop: '',
    previous: '',
    region: '',
    zone: '',
    woreda: '',
    kebele: '',
    season: 'Meher',
    year: 2026,
    area: a,
    confirmed: false,
    lines: [{ ...product, kg: w }],
    review: {
      id: 'example',
      revision: 'example',
      expert: '',
      reference: '',
      health: '',
      suitable: '',
      timing: '',
      items: [{ ...product, rate: 50, price: 40 }],
    },
  };
  return (
    <details className={styles.practice}>
      <summary>
        {t(
          'Try a sample purchase and harvest',
          'Bittaa fi callaa fakkeenyaa yaali',
          'የግዢና ምርት ምሳሌ ይሞክሩ',
        )}
      </summary>
      <p>
        {t(
          'Practice only. Fictional amounts, no field advice, orders or saved data.',
          'Yaalii qofa. Lakkoofsi fakkeenya, gorsa miti. Ajajni hin jiru, hin olkaa’amu.',
          'ለልምምድ ብቻ። የምሳሌ ቁጥሮች እንጂ ምክር አይደሉም። ትዕዛዝ አይላክም፣ መረጃ አይቀመጥም።',
        )}
      </p>
      <strong>QA-01 · 50 kg/ha · 40 ETB/kg</strong>
      <section>
        <label>
          {t('Plot area', 'Bal’ina maasii', 'የማሳ ስፋት')} (ha)
          <input
            type="number"
            min="0"
            step="any"
            value={area}
            onChange={(e) => setArea(e.target.value)}
          />
        </label>
        <label>
          {t('Receipt weight', 'Ulfaatina nagahee', 'የደረሰኝ ክብደት')} (kg)
          <input
            type="number"
            min="0"
            step="any"
            value={weight}
            onChange={(e) => setWeight(e.target.value)}
          />
        </label>
        <label>
          {t('Harvest', 'Callaa', 'ምርት')} (kg)
          <input
            type="number"
            min="0"
            step="any"
            value={yieldKg}
            onChange={(e) => setYield(e.target.value)}
          />
        </label>
      </section>
      <output>
        {valid ? (
          <>
            <b>
              {Number((a * 50).toFixed(3))} kg · {(a * 50 * 40).toFixed(2)} ETB
            </b>{' '}
            ·{' '}
            {matchesAdvice(example)
              ? t('Quantity matches', 'Hammi walsima', 'መጠኑ ይዛመዳል')
              : t('Check quantity', 'Hamma mirkaneessi', 'መጠኑን ያረጋግጡ')}{' '}
            · {(y / a).toFixed(1)} kg/ha
          </>
        ) : (
          t('Check the three values', 'Gatiiwwan sadan ilaali', 'ሦስቱን እሴቶች ያረጋግጡ')
        )}
      </output>
    </details>
  );
}
