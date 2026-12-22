
import { useLabels } from './labels';
import {Counter, Report, usePilotText} from './pilot';
import { useCopy } from "@/lib/use-copy";
import { useEffect, useRef, useState } from 'react';
import { districtKey, type Demand, type PlanningView } from '@gebere/shared';
import { Field, Lines, readLines, type Submit } from './fields';
import 'leaflet/dist/leaflet.css';
import { apiRequest } from '@/lib/api-client';

function DistrictMap({ rows }: { rows: Demand[] }) {
  const container = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let active = true;
    let cleanup: () => void;
    void import('leaflet').then((maplib) => {
      if (!active || !container.current) return;
      const map = maplib.map(container.current).setView([9, 39], 6);
      cleanup = () => map.remove();
      maplib
        .tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
          attribution: '© OpenStreetMap contributors',
        })
        .addTo(map);
      const points = new Map<
        string,
        { center: [number, number]; labels: string[]; short: boolean }
      >();
      for (const row of rows) {
        if (!row.center) continue;
        const key = row.center.join(',');
        const point = points.get(key) ?? {
          center: row.center,
          labels: [] as string[],
          short: false,
        };
        point.labels.push(row.woreda + ' ' + row.product + ' ' + row.forecast.toFixed(1) + ' kg');
        point.short ||= row.forecast > row.stock;
        points.set(key, point);
      }
      for (const point of points.values()) {
        const label = document.createElement('span');
        label.textContent = point.labels.join(' · ');
        maplib
          .circleMarker(point.center, {
            radius: 11,
            color: point.short ? '#c34b27' : '#176546',
            fillOpacity: 0.7,
          })
          .bindPopup(label)
          .addTo(map);
      }
      if (points.size)
        map.fitBounds(
          [...points.values()].map((point) => point.center),
          { maxZoom: 9, padding: [24, 24] },
        );
    });
    return () => {
      active = false;
      cleanup?.();
    };
  }, [rows]);
  return <div ref={container} style={{ height: 300, zIndex: 0 }} />;
}
function download(rows: Demand[]) {
  const values = rows.map(({ center, ...row }) => ({
    ...row,
    latitude: center?.[0] ?? '',
    longitude: center?.[1] ?? '',
    balance: row.stock - row.forecast,
  }));
  const csv = [Object.keys(values[0]), ...values.map((row) => Object.values(row))]
    .map((row) =>
      row
        .map(
          (value) =>
            '"' +
            (typeof value === 'string'
              ? value.replace(/^\s*[=+@-]/, "'$&")
              : String(value)
            ).replaceAll('"', '""') +
            '"',
        )
        .join(','),
    )
    .join('\r\n');
  const link = document.createElement('a');
  link.href = URL.createObjectURL(new Blob(['\ufeff', csv], { type: 'text/csv' }));
  link.download = 'district-demand.csv';
  link.click();
  URL.revokeObjectURL(link.href);
}
export function Operations({ view, submit }: { view: PlanningView; submit: Submit }) {
  const copy = useCopy();
  const t=usePilotText();
  const translate = useLabels();
  const [filter, setFilter] = useState('');
  const rows = (view.demand ?? []).filter((row) =>
    districtKey(row).includes(filter.toLowerCase().trim()),
  );
  const peak = Math.max(1, ...rows.map((row) => row.forecast));
  const [reviewing, setReviewing] = useState(!view.demand);
  return (
    <>
      {view.demand && (
        <button onClick={() => setReviewing(!reviewing)}>
          {copy(reviewing ? 'EABC operations' : 'Agronomist workspace')}
        </button>
      )}
      {!reviewing && (
        <>
          {view.pilot && <Report data={view.pilot}/>}
          <h2>{copy("Input orders")}</h2>
          {view.requests?.map((order) => {
            const decide = (status: string) => {
              if (
                window.confirm(
                  'Change order to ' + status + '? Fulfillment deducts allocated stock.',
                )
              )
                void submit({ action: 'decide', id: order.id, revision: order.revision, status });
            };
            return (
              <article key={order.id}>
                <strong>
                  {order.woreda} / {order.kebele} · {copy(order.crop)} · {copy(order.season)} {order.year}
                </strong>
                <p>
                  {translate(order.status ?? 'Pre-order requested')} · {order.area} ha
                  {order.receipt && <> · #{order.receipt.reference}</>}
                </p>
                <p>{order.lines.map((line) => line.product + ' ' + line.kg + ' kg').join(' · ')}</p>
                <section>
                  {!order.status && (!order.soil || !!order.review) && <button onClick={() => decide('approved')}>{copy("Approve")}</button>}
                  {!view.supportsPilot && order.status === 'approved' && (
                    <button onClick={() => decide('fulfilled')}>{copy("Fulfill & deduct stock")}</button>
                  )}
                  {(!order.status || order.status === 'approved') && (
                    <button onClick={() => decide('rejected')}>{copy("Reject")}</button>
                  )}
                </section>
                {view.supportsPilot && <Counter plan={order} submit={submit}/>}
              </article>
            );
          })}
          <h2>{copy("District demand · kg")}</h2>
          <p>
            {copy("Open orders plus tentative demand scaled by past conversion. Three or more years use linear regression, otherwise the prior ratio or 100% without history. Stock is allocated per crop, product and season.")}
          </p>
          <label>
            {copy("Search district, crop, product or season")}
            <input
              type="search"
              value={filter}
              onChange={(event) => setFilter(event.target.value)}
            />
          </label>
          {rows.length ? (
            <button onClick={() => download(rows)}>{copy("Download CSV")}</button>
          ) : (
            <p>{copy("No matching demand.")}</p>
          )}
          <p>
            {copy("Set district centers below to map demand. Orange indicates a stock gap. Missing stock defaults to zero.")}
          </p>
          {rows.some((row) => row.center) && <DistrictMap rows={rows} />}
          {rows.map((row) => (
            <article key={districtKey(row)}>
              <strong>
                {copy(row.region)} / {row.zone} / {row.woreda} · {copy(row.season)} {row.year}
              </strong>
              <h2>
                {copy(row.crop)} · {row.kind} / {row.product}
              </h2>
              <p>
                {row.plots} {copy("plots · Tentative")} {row.intent} {copy("· Confirmed")} {row.orders} {copy("· Forecast")}{' '}
                {row.forecast.toFixed(2)} kg
              </p>
              <meter min={0} max={peak} value={row.forecast} style={{ width: '100%' }} />
              <p>
                {copy("Stock")} {row.stock} kg · {copy(row.stock >= row.forecast ? 'Surplus' : 'Shortage')}{' '}
                {Math.abs(row.stock - row.forecast).toFixed(2)} kg
              </p>
              <details>
                <summary>{copy("Update allocation, history and map")}</summary>
                <p>{copy("Forecast method:")} {copy(row.method)}</p>
                {view.services?.includes('inventory') && (
                  <button
                    onClick={async () => {
                      const result = await apiRequest<
                        Pick<Demand, 'stock' | 'priorSales' | 'priorIntent' | 'center'>
                      >('/planning/partner', {
                        method: 'POST',
                        body: JSON.stringify({ service: 'inventory', stock: row }),
                      });
                      if (!result.data) return window.alert(result.error?.message);
                      if (
                        window.confirm(
                          'Replace allocation with ' +
                            result.data.stock +
                            ' kg and import conversion history?',
                        )
                      )
                        void submit({
                          action: 'stock',
                          expected: row.stock,
                          stock: { ...row, ...result.data },
                        });
                    }}
                  >
                    {copy("Import EABC allocation")}
                  </button>
                )}
                <form
                  key={row.stock}
                  onSubmit={(event) => {
                    event.preventDefault();
                    const form = new FormData(event.currentTarget);
                    const center =
                      form.get('lat') || form.get('lng')
                        ? [Number(form.get('lat') || NaN), Number(form.get('lng') || NaN)]
                        : undefined;
                    void submit({
                      action: 'stock',
                      expected: row.stock,
                      stock: {
                        ...row,
                        stock: Number(form.get('stock')),
                        priorIntent: Number(form.get('priorIntent')),
                        priorSales: Number(form.get('priorSales')),
                        center,
                      },
                    });
                  }}
                >
                  <section>
                    {(['stock', 'priorIntent', 'priorSales'] as const).map((key, index) => (
                      <Field
                        key={key}
                        name={key}
                        type="number"
                        title={
                          [
                            'Allocated kg',
                            'Prior tentative kg',
                            'Sales from those intentions (kg)',
                          ][index]
                        }
                        value={row[key]}
                      />
                    ))}
                    <Field optional name="lat" title={copy("District latitude")} value={row.center?.[0]} />
                    <Field optional name="lng" title={copy("District longitude")} value={row.center?.[1]} />
                  </section>
                  <button>{copy("Update district")}</button>
                </form>
              </details>
            </article>
          ))}
        </>
      )}
      {reviewing && (
        <>
          <h2>{copy("Soil review queue")}</h2>
          <p>
            {copy("Only transcribe verified agronomist guidance. Confirm sample, units and local recommendations first.")}
          </p>
          {view.queue?.map((plan) => (
            <article key={plan.revision}>
              <details>
                <summary>
                  {plan.woreda} · {plan.kebele} · {copy(plan.crop)} · {copy(plan.season)} {plan.year} /{' '}
                  {copy(plan.review ? 'Reviewed' : 'Pending')}
                </summary>
                <p>
                  {copy(plan.region)} / {plan.zone} · {plan.area} {copy("ha · Previous:")} {plan.previous}
                </p>
                {plan.soil && plan.soil.ph < 5.5 && <strong>{t('Check lime need against the test and local guidance.','Qorannoo fi qajeelfama naannootiin barbaachisummaa nooraa mirkaneessi.','በምርመራና በአካባቢው መመሪያ የኖራ ፍላጎትን ያረጋግጡ።')}</strong>}
                {Object.entries(plan.soil ?? {}).map(([key, value]) => (
                  <p key={key}>
                    {key}: {value}
                  </p>
                ))}
                <form
                  onSubmit={(event) => {
                    event.preventDefault();
                    const form = new FormData(event.currentTarget);
                    void submit({
                      action: 'review',
                      review: {
                        ...Object.fromEntries(form),
                        id: plan.id,
                        revision: plan.revision,
                        items: readLines(form, true),
                      },
                    });
                  }}
                >
                  <section>
                    {(['expert', 'reference', 'health', 'suitable', 'timing'] as const).map(
                      (key, index) => (
                        <Field
                          key={key}
                          name={key}
                          title={
                            [
                              'Agronomist',
                              'Guideline / report ID',
                              'Soil health interpretation',
                              'Suitable crops',
                              'Application timing',
                            ][index]
                          }
                          value={plan.review?.[key]}
                        />
                      ),
                    )}
                  </section>
                  <Lines pilot={view.supportsPilot} review lines={plan.review?.items} />
                  <button>{copy("Publish verified advice")}</button>
                </form>
              </details>
            </article>
          ))}
        </>
      )}
    </>
  );
}
