
import { useCopy } from "@/lib/use-copy";
import { useEffect, useRef, useState } from 'react';
import { useLabels } from './labels';
import { receiptSchema, type Plan } from '@gebere/shared';
export function Field({
  name,
  title,
  value,
  type = 'text',
  optional = false,
}: {
  name: string;
  title: string;
  value?: string | number | null;
  type?: string;
  optional?: boolean;
}) {
  const translate = useLabels();
  return (
    <label>
      {translate(title)}
      <input
        name={name}
        defaultValue={value ?? ''}
        required={!optional}
        type={type}
        min={type === 'number' ? 0 : undefined}
        step="any"
        maxLength={90}
      />
    </label>
  );
}
export function Lines({
  lines,
  review = false,
  pilot = false,
  entry = "order",
  onDelivery,
}: {
  lines?: Plan['lines'] | NonNullable<Plan['review']>['items'];
  review?: boolean;
  pilot?: boolean;
  entry?: "order" | "sale";
  onDelivery?: (lines: Plan['lines'] | null) => void;
}) {
  const copy = useCopy();
  const [keys, setKeys] = useState((lines ?? [null]).map((_, index) => index));
  const translate = useLabels();
  const rows = useRef<HTMLDivElement>(null);
  // Adding or removing a row does not fire a form change event.
  useEffect(() => {
    const form = rows.current?.closest('form');
    if (form && onDelivery) onDelivery(deliveryLines(new FormData(form)));
  }, [keys, onDelivery]);
  return (
    <>
      <div ref={rows} onChange={onDelivery ? event => {
        const form = event.currentTarget.closest('form');
        if (form) onDelivery(deliveryLines(new FormData(form)));
      } : undefined}>
        {keys.map((key) => {
          const item = lines?.[key];
          return (
            <section key={key}>
              <label>
                {translate('Input')}
                <select name="kind" defaultValue={item?.kind}>
                  {['Seed', 'Fertilizer', ...(pilot ? ['Lime'] : []), 'Other'].map((kind) => (
                    <option key={kind} value={kind}>
                      {translate(kind)}
                    </option>
                  ))}
                </select>
              </label>
              <Field title={copy("Product / variety")} name="product" value={item?.product} />
              {review ? (
                <>
                  <Field
                    title={copy("Approved kg/ha")}
                    name="rate"
                    type="number"
                    value={item && 'rate' in item ? item.rate : undefined}
                  />
                  <Field
                    title={copy("ETB/kg")}
                    name="price"
                    type="number"
                    value={item && 'price' in item ? item.price : undefined}
                  />
                </>
              ) : (
                <Field
                  title={copy(entry === "sale" ? "Delivered kg" : "Total kg")}
                  type="number"
                  name="kg"
                  value={entry === 'order' && item && 'kg' in item ? item.kg : undefined}
                />
              )}
              {keys.length > 1 && (
                <button
                  type="button"
                  onClick={() => setKeys(keys.filter((index) => index !== key))}
                >
                  {translate('Remove')}
                </button>
              )}
            </section>
          );
        })}
      </div>
      {keys.length < 10 && (
        <button
          type="button"
          onClick={() => setKeys([...keys, Math.max(...keys, lines?.length ?? 0) + 1])}
        >
          {translate('+ Add input')}
        </button>
      )}
    </>
  );
}
export function readLines(form: FormData, review = false) {
  return form.getAll('kind').map((kind, index) => ({
    kind,
    product: form.getAll('product')[index],
    ...(review
      ? {
          rate: Number(form.getAll('rate')[index]),
          price: Number(form.getAll('price')[index]),
        }
      : { kg: Number(form.getAll('kg')[index]) }),
  }));
}
export function deliveryLines(form: FormData) {
  const result = receiptSchema.shape.lines.safeParse(readLines(form));
  return result.success ? result.data : null;
}
export type Submit = (body: unknown) => Promise<void>;
