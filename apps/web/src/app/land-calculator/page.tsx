'use client';
import { FieldBanner } from '@/components/FieldBanner';
import { useDiagnosisSessionScope } from '@/lib/use-session';
import s from './land.module.css';
import { useCopy } from '@/lib/use-copy';
import { useState, useEffect } from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import {
  Compass,
  Save,
  CheckCircle2,
  Ruler,
  Layers,
  Sprout,
  Trash2,
  Edit2,
  AlertCircle,
  ExternalLink,
  X,
} from 'lucide-react';
import {
  calculateRectangularArea,
  LandAreaResult,
  MeasurementUnit,
  PolygonCoordinates,
  Farm,
  LandRecord,
} from '@gebere/shared';
import { apiClient } from '@/lib/api-client';
import { useApp } from '@/context/AppContext';
import { platformTranslations } from '@/lib/i18n';

// Dynamically load Leaflet GPS map drawer to avoid SSR issues
const PlotMapDrawer = dynamic(() => import('@/components/PlotMapDrawer'), {
  ssr: false,
  loading: () => (
    <div className="h-96 w-full rounded-2xl bg-white border border-[#E5DFD3] flex items-center justify-center text-gray-500 text-sm">
      Loading OpenStreetMap GPS Plot Drawer...
    </div>
  ),
});

const PRIORITY_CROPS = [
  { id: 'Maize', name: 'Maize', icon: '🌽' },
  { id: 'Coffee', name: 'Coffee (Buna)', icon: '☕' },
  { id: 'Teff', name: 'Teff (Xaafii)', icon: '🌾' },
  { id: 'Wheat', name: 'Wheat (Qamadii)', icon: '🌾' },
  { id: 'Barley', name: 'Barley (Garbuu)', icon: '🌾' },
];

export default function LandCalculatorPage() {
  const scope = useDiagnosisSessionScope();
  return <Calculator key={scope} signedIn={scope !== 'guest' && scope !== 'invalid-session'} />;
}
function Calculator({ signedIn }: { signedIn: boolean }) {
  const copy = useCopy();
  const { language } = useApp();
  const t = (en: string, om: string, am: string) => ({ en, om, am })[language];
  const tLand = platformTranslations[language].land;
  const [activeTab, setActiveTab] = useState<'rectangular' | 'map'>('rectangular');

  const [lengthInput, setLengthInput] = useState<string>('');
  const [widthInput, setWidthInput] = useState<string>('');
  const [lengthUnit, setLengthUnit] = useState<MeasurementUnit>('meters');
  const [widthUnit, setWidthUnit] = useState<MeasurementUnit>('meters');

  const [calculationResult, setCalculationResult] = useState<LandAreaResult | null>(null);
  const [loadError, setLoadError] = useState(false);
  const [mapResult, setMapResult] = useState<{
    result: LandAreaResult;
    coordinates: PolygonCoordinates[];
  } | null>(null);

  // Plot save form state
  const [plotName, setPlotName] = useState<string>('');
  const [selectedFarmId, setSelectedFarmId] = useState<string>('');
  const [selectedCrop, setSelectedCrop] = useState<string>('Teff');
  const [farms, setFarms] = useState<Farm[]>([]);
  const [savedPlots, setSavedPlots] = useState<LandRecord[]>([]);
  const [loadingPlots, setLoadingPlots] = useState<boolean>(true);
  const [saveLoading, setSaveLoading] = useState<boolean>(false);
  const [savedSuccess, setSavedSuccess] = useState<boolean>(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  // Edit plot modal state
  const [editingPlot, setEditingPlot] = useState<LandRecord | null>(null);
  const [editName, setEditName] = useState<string>('');
  const [editCrop, setEditCrop] = useState<string>('');
  const [editFarmId, setEditFarmId] = useState<string>('');
  const [editNotes, setEditNotes] = useState<string>('');
  const [editLoading, setEditLoading] = useState<boolean>(false);

  // Load farms and existing plots on mount
  useEffect(() => {
    if (!signedIn) return;
    async function loadData() {
      setLoadingPlots(true);
      try {
        const [farmList, plotList] = await Promise.all([
          apiClient.getFarms(true),
          apiClient.getLandRecords(undefined, true),
        ]);
        setFarms(farmList);
        if (farmList.length > 0) {
          setSelectedFarmId((prev) => prev || farmList[0].id);
        }
        setSavedPlots(plotList);
      } catch (err: unknown) {
        setLoadError(true);
        console.error('Failed to load farms or plots:', err);
      } finally {
        setLoadingPlots(false);
      }
    }
    loadData();
  }, [signedIn]);

  const handleCalculate = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const l = parseFloat(lengthInput);
    const w = parseFloat(widthInput);

    if (isNaN(l) || l <= 0 || isNaN(w) || w <= 0) {
      alert(copy('Please enter positive, valid length and width dimensions.'));
      return;
    }

    try {
      const res = calculateRectangularArea({
        length: l,
        width: w,
        lengthUnit,
        widthUnit,
      });
      setCalculationResult(res);
      setSaveError(null);
    } catch (err: unknown) {
      alert(copy(err instanceof Error ? err.message : 'Calculation failed'));
    }
  };

  const handleSavePlot = async () => {
    const areaSqM =
      activeTab === 'rectangular'
        ? calculationResult?.squareMeters
        : mapResult?.result?.squareMeters;

    if (!areaSqM) {
      setSaveError('Please calculate area dimensions first.');
      return;
    }

    setSaveLoading(true);
    setSaveError(null);

    try {
      const saved = await apiClient.saveLandRecord({
        farmId: selectedFarmId || undefined,
        plotName: plotName.trim() || 'Registered Plot',
        crop: selectedCrop,
        calculationMethod: activeTab === 'rectangular' ? 'rectangular' : 'polygon',
        length: activeTab === 'rectangular' ? parseFloat(lengthInput) : undefined,
        width: activeTab === 'rectangular' ? parseFloat(widthInput) : undefined,
        lengthUnit: activeTab === 'rectangular' ? lengthUnit : undefined,
        widthUnit: activeTab === 'rectangular' ? widthUnit : undefined,
        coordinates: activeTab === 'map' ? mapResult?.coordinates : undefined,
        notes: `Recorded via Gebere 360 Land Calculator (${activeTab}). Crop: ${selectedCrop}.`,
      });

      if (saved) {
        setSavedPlots((prev) => [saved, ...prev]);
        setSavedSuccess(true);
        setTimeout(() => setSavedSuccess(false), 4000);
      } else {
        setSaveError('Backend could not save the plot record. Please check inputs.');
      }
    } catch (err: unknown) {
      console.error('Failed to save plot:', err);
      setSaveError(err instanceof Error ? err.message : 'Could not save this plot.');
    } finally {
      setSaveLoading(false);
    }
  };

  const handleDeletePlot = async (id: string, name: string) => {
    if (!confirm(`${copy('Delete plot')} "${name}"? ${copy('This cannot be undone.')}`)) {
      return;
    }
    try {
      const success = await apiClient.deleteLandRecord(id);
      if (success) {
        setSavedPlots((prev) => prev.filter((p) => p.id !== id));
      } else {
        alert(copy('Could not delete plot. Please try again.'));
      }
    } catch (err: unknown) {
      alert(copy(err instanceof Error ? err.message : 'Failed to delete plot.'));
    }
  };

  const openEditModal = (plot: LandRecord) => {
    setEditingPlot(plot);
    setEditName(plot.plotName);
    setEditCrop(plot.crop || 'Teff');
    setEditFarmId(plot.farmId || '');
    setEditNotes(plot.notes || '');
  };

  const handleUpdatePlot = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingPlot) return;
    setEditLoading(true);
    try {
      const updated = await apiClient.updateLandRecord(editingPlot.id, {
        plotName: editName.trim(),
        crop: editCrop,
        farmId: editFarmId || null,
        notes: editNotes,
      });
      if (updated) {
        setSavedPlots((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
        setEditingPlot(null);
      } else {
        alert(copy('Could not update plot.'));
      }
    } catch (err: unknown) {
      alert(copy(err instanceof Error ? err.message : 'Failed to update plot.'));
    } finally {
      setEditLoading(false);
    }
  };

  const result = activeTab === 'rectangular' ? calculationResult : mapResult?.result;
  const units = { meters: 'm', feet: 'ft', kilometers: 'km' };
  return (
    <div className={s.root}>
      <FieldBanner title={copy(tLand.title)} description={copy(tLand.subtitle)} />
      <div className={s.card}>
        <div className={s.tabs}>
          {(['rectangular', 'map'] as const).map((method) => (
            <button
              key={method}
              type="button"
              aria-pressed={activeTab === method}
              onClick={() => {
                if (activeTab !== method) {
                  setMapResult(null);
                  setActiveTab(method);
                  setSaveError(null);
                  setSavedSuccess(false);
                }
              }}
            >
              {method === 'map' ? (
                <>
                  <Compass size={18} />
                  {t('Measure on map', 'Kaartaa irratti safari', 'በካርታ ይለኩ')}
                </>
              ) : (
                <>
                  <Ruler size={18} />
                  {t('Length & width', 'Dheerinaa fi dalgee', 'ርዝመትና ስፋት')}
                </>
              )}
            </button>
          ))}
        </div>
        <div className={s.work}>
          {activeTab === 'rectangular' ? (
            <form
              onSubmit={handleCalculate}
              onChange={() => {
                setCalculationResult(null);
                setSavedSuccess(false);
                setSaveError(null);
              }}
            >
              {(
                [
                  ['Length', lengthInput, setLengthInput, lengthUnit, setLengthUnit],
                  ['Width', widthInput, setWidthInput, widthUnit, setWidthUnit],
                ] as const
              ).map(([label, value, change, unit, unitChange]) => (
                <div key={label}>
                  <label htmlFor={label}>{copy(label)}</label>
                  <div className={s.inputPair}>
                    <input
                      id={label}
                      type="number"
                      min="0"
                      step="any"
                      required
                      value={value}
                      placeholder={copy('e.g. 100')}
                      onChange={(e) => change(e.target.value)}
                    />
                    <select
                      aria-label={copy(label) + ' · ' + t('Unit', 'Safartuu', 'መለኪያ')}
                      value={unit}
                      onChange={(e) => unitChange(e.target.value as MeasurementUnit)}
                    >
                      <option value="meters">{copy('Meters')}</option>
                      <option value="feet">{copy('Feet')}</option>
                      <option value="kilometers">{copy('Kilometers')}</option>
                    </select>
                  </div>
                </div>
              ))}
              <button type="submit">{copy('Calculate')}</button>
            </form>
          ) : (
            <PlotMapDrawer
              onReset={() => {
                setMapResult(null);
                setSavedSuccess(false);
              }}
              onAreaCalculated={(res, coordinates) => setMapResult({ result: res, coordinates })}
            />
          )}
          <div className={s.result} role="status">
            <div className={s.topline}>
              <span>{t('Estimated area', 'Bal’ina tilmaamame', 'የተገመተ ስፋት')}</span>
              <Layers size={20} />
            </div>
            <strong>
              {result ? result.hectares.toFixed(4) : '—'} <small>ha</small>
            </strong>
            <dl>
              <div>
                <dt>{copy('Square Meters')}</dt>
                <dd>
                  {result
                    ? result.squareMeters.toLocaleString('en-US', { maximumFractionDigits: 2 })
                    : '—'}
                </dd>
              </div>
              <div>
                <dt>{copy('Acres')}</dt>
                <dd>{result ? result.acres.toFixed(3) : '—'}</dd>
              </div>
            </dl>
            {result && activeTab === 'rectangular' && (
              <b>
                {lengthInput} {units[lengthUnit]} × {widthInput} {units[widthUnit]}
              </b>
            )}
            <p>
              {t(
                'For farm planning only. A certified survey is required for legal boundaries.',
                'Karoora qonnaaf qofa. Daangaa seeraaf safartuu mirkanaa’e barbaachisa.',
                'ለእርሻ ዕቅድ ብቻ። ሕጋዊ ወሰን ለመወሰን የተረጋገጠ ቅየሳ ያስፈልጋል።',
              )}
            </p>
          </div>
        </div>
        {signedIn ? (
          <>
            {/* Save to Farm Registry Bar */}
            <div className={s.save}>
              {saveError && (
                <div className="flex items-center gap-2 p-3 bg-red-50 border border-red-200 rounded-xl text-xs text-red-700">
                  <AlertCircle className="h-4 w-4 text-red-500 flex-shrink-0" />
                  <span>{copy(saveError)}</span>
                </div>
              )}

              {savedSuccess && (
                <div className="flex items-center justify-between p-3 bg-emerald-50 border border-emerald-200 rounded-xl text-xs text-[#1B4332]">
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="h-4 w-4 text-[#2D6A4F] flex-shrink-0" />
                    <span className="font-semibold">
                      {copy('Plot saved successfully to your farm registry!')}
                    </span>
                  </div>
                  <Link
                    href="/farms"
                    className="font-medium text-[#2D6A4F] hover:underline flex items-center gap-1"
                  >
                    <span>{copy('View on My Farm')}</span>
                    <ExternalLink className="h-3 w-3" />
                  </Link>
                </div>
              )}

              <div className={s.fields}>
                {/* Plot Name */}
                <div className="sm:col-span-4 space-y-1">
                  <label htmlFor="plotName" className="text-xs font-semibold text-gray-700">
                    {copy('Plot Name')}
                  </label>
                  <input
                    type="text"
                    id="plotName"
                    value={plotName}
                    onChange={(e) => setPlotName(e.target.value)}
                    placeholder={copy('e.g. Bale North Field')}
                    className="w-full bg-[#F5F0E8] border border-[#D8D2C4] rounded-xl px-3 py-2 text-xs text-gray-900 focus:outline-none focus:border-[#2D6A4F]"
                  />
                </div>

                {/* Farm Selector */}
                <div className="sm:col-span-3 space-y-1">
                  <label htmlFor="selectedFarmId" className="text-xs font-semibold text-gray-700">
                    {copy('Assign to Farm')}
                  </label>
                  <select
                    id="selectedFarmId"
                    value={selectedFarmId}
                    onChange={(e) => setSelectedFarmId(e.target.value)}
                    className="w-full bg-[#F5F0E8] border border-[#D8D2C4] rounded-xl px-2.5 py-2 text-xs text-gray-800 focus:outline-none focus:border-[#2D6A4F]"
                  >
                    <option value="">{copy('General (No Farm Selected)')}</option>
                    {farms.map((f) => (
                      <option key={f.id} value={f.id}>
                        {f.name} ({copy(f.region)})
                      </option>
                    ))}
                  </select>
                </div>

                {/* Crop Selector */}
                <div className="sm:col-span-3 space-y-1">
                  <label htmlFor="selectedCrop" className="text-xs font-semibold text-gray-700">
                    {copy('Crop Cultivated')}
                  </label>
                  <select
                    id="selectedCrop"
                    value={selectedCrop}
                    onChange={(e) => setSelectedCrop(e.target.value)}
                    className="w-full bg-[#F5F0E8] border border-[#D8D2C4] rounded-xl px-2.5 py-2 text-xs text-gray-800 focus:outline-none focus:border-[#2D6A4F]"
                  >
                    {PRIORITY_CROPS.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.icon} {copy(c.name)}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Save Button */}
                <div className="sm:col-span-2">
                  <button
                    type="button"
                    onClick={handleSavePlot}
                    disabled={saveLoading || !result || !plotName.trim()}
                    className="w-full inline-flex items-center justify-center gap-1.5 bg-[#1B4332] hover:bg-[#2D6A4F] text-white px-4 py-2 rounded-xl text-xs font-semibold transition-all shadow-sm active:scale-[0.98] disabled:opacity-60"
                  >
                    <Save className="h-3.5 w-3.5" />
                    <span>{copy(saveLoading ? 'Saving...' : 'Save Plot')}</span>
                  </button>
                </div>
              </div>
            </div>
          </>
        ) : (
          <Link className={s.login} href="/auth/login">
            {t('Sign in to save your plot', 'Maasii kee olkaa’uuf seeni', 'ማሳዎን ለማስቀመጥ ይግቡ')} →
          </Link>
        )}
      </div>
      {signedIn && (
        <div className={s.registry}>
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-lg font-bold text-gray-900 flex items-center gap-2">
                <Layers className="h-5 w-5 text-[#2D6A4F]" />
                <span>
                  {t('Saved plots', 'Maasiiwwan galmaa’an', 'የተቀመጡ ማሳዎች')} ({savedPlots.length})
                </span>
              </h3>
              <p className="text-xs text-gray-500 mt-0.5">
                {t(
                  'Select a plot to open its soil guide.',
                  'Gorsa biyyee banuuf maasii filadhu.',
                  'የአፈር መመሪያውን ለማየት ማሳ ይምረጡ።',
                )}
              </p>
            </div>

            <Link
              href="/farms"
              className="text-xs font-semibold text-[#2D6A4F] hover:underline flex items-center gap-1"
            >
              <span>{copy('Go to My Farm')}</span>
              <ExternalLink className="h-3.5 w-3.5" />
            </Link>
          </div>

          {loadError ? (
            <p role="alert">
              {t(
                'Unable to load plots. Refresh to retry.',
                'Maasii fe’uun hin danda’amne. Irra deebi’i.',
                'ማሳዎችን ማምጣት አልተቻለም። እንደገና ይሞክሩ።',
              )}
            </p>
          ) : loadingPlots ? (
            <div className="py-8 text-center text-xs text-gray-500">{copy('Loading plots…')}</div>
          ) : savedPlots.length === 0 ? (
            <div className="py-10 text-center rounded-xl bg-[#F5F0E8]/50 border border-dashed border-[#D8D2C4] space-y-2">
              <Sprout className="h-8 w-8 text-[#2D6A4F] mx-auto opacity-70" />
              <p className="text-sm font-semibold text-gray-700">{copy('No plots recorded yet')}</p>
              <p className="text-xs text-gray-500 max-w-sm mx-auto">
                {copy(
                  'Enter field dimensions above and click "Save Plot" to register your first measured plot.',
                )}
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-[#E5DFD3] text-gray-500 font-semibold">
                    <th className="pb-3 pr-4">{copy('Plot Name')}</th>
                    <th className="pb-3 px-4">{copy('Farm')}</th>
                    <th className="pb-3 px-4">{copy('Crop')}</th>
                    <th className="pb-3 px-4">{copy('Method')}</th>
                    <th className="pb-3 px-4">{copy('Dimensions / Area')}</th>
                    <th className="pb-3 px-4">{copy('Hectares')}</th>
                    <th className="pb-3 pl-4 text-right">{copy('Actions')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E5DFD3]/60 text-gray-800">
                  {savedPlots.map((plot) => {
                    const assignedFarm = farms.find((f) => f.id === plot.farmId);
                    const cropObj = PRIORITY_CROPS.find(
                      (c) => c.id.toLowerCase() === (plot.crop || '').toLowerCase(),
                    );
                    return (
                      <tr key={plot.id} className="hover:bg-[#F5F0E8]/30 transition-colors">
                        <td className="py-3 pr-4 font-semibold text-gray-900">
                          <Link
                            className={s.plotLink}
                            href={'/soil?plot=' + encodeURIComponent(plot.id)}
                          >
                            {plot.plotName} ↗
                          </Link>
                        </td>
                        <td className="py-3 px-4 text-gray-600">
                          {copy(assignedFarm ? assignedFarm.name : 'Unassigned')}
                        </td>
                        <td className="py-3 px-4">
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-emerald-50 text-[#1B4332] border border-emerald-200">
                            {cropObj?.icon || '🌱'} {copy(plot.crop || 'Teff')}
                          </span>
                        </td>
                        <td className="py-3 px-4 capitalize text-gray-600">
                          {plot.calculationMethod === 'rectangular'
                            ? t('Rectangle', 'Reektaangilii', 'አራት ማዕዘን')
                            : t('Map', 'Kaartaa', 'ካርታ')}
                        </td>
                        <td className="py-3 px-4 font-medium">
                          {plot.calculationMethod === 'rectangular' && plot.length && plot.width
                            ? `${plot.length} ${plot.lengthUnit ? units[plot.lengthUnit] : 'm'} × ${plot.width} ${plot.widthUnit ? units[plot.widthUnit] : 'm'}`
                            : `${plot.areaSquareMeters.toLocaleString()} m²`}
                        </td>
                        <td className="py-3 px-4 font-semibold text-[#1B4332]">
                          {plot.areaHectares.toFixed(3)} ha
                        </td>
                        <td className="py-3 pl-4 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => openEditModal(plot)}
                              title={copy('Edit Plot')}
                              className="p-1.5 text-gray-500 hover:text-[#2D6A4F] hover:bg-emerald-50 rounded-lg transition-colors"
                            >
                              <Edit2 className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeletePlot(plot.id, plot.plotName)}
                              title={copy('Delete Plot')}
                              className="p-1.5 text-gray-500 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
          <Link className={s.login} href="/planning">
            {t('Plan inputs', 'Galtee karoorfadhu', 'ግብዓት ያቅዱ')} →
          </Link>
        </div>
      )}

      {/* Edit Plot Modal */}
      {editingPlot && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-xl border border-[#E5DFD3] space-y-4 animate-scale-in">
            <div className="flex items-center justify-between border-b border-gray-100 pb-3">
              <h3 className="text-base font-bold text-gray-900 flex items-center gap-2">
                <Edit2 className="h-4 w-4 text-[#2D6A4F]" />
                <span>{copy('Edit Plot Details')}</span>
              </h3>
              <button
                type="button"
                onClick={() => setEditingPlot(null)}
                className="p-1 text-gray-400 hover:text-gray-600 rounded-lg"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleUpdatePlot} className="space-y-4 text-xs">
              <div className="space-y-1">
                <label className="font-semibold text-gray-700">{copy('Plot Name')}</label>
                <input
                  type="text"
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  className="w-full bg-[#F5F0E8] border border-[#D8D2C4] rounded-xl px-3 py-2 text-xs text-gray-900 focus:outline-none focus:border-[#2D6A4F]"
                  required
                />
              </div>

              <div className="space-y-1">
                <label className="font-semibold text-gray-700">{copy('Farm Assignment')}</label>
                <select
                  value={editFarmId}
                  onChange={(e) => setEditFarmId(e.target.value)}
                  className="w-full bg-[#F5F0E8] border border-[#D8D2C4] rounded-xl px-3 py-2 text-xs text-gray-800 focus:outline-none focus:border-[#2D6A4F]"
                >
                  <option value="">{copy('General (No Farm Selected)')}</option>
                  {farms.map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.name} ({copy(f.region)})
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1">
                <label className="font-semibold text-gray-700">{copy('Crop Cultivated')}</label>
                <select
                  value={editCrop}
                  onChange={(e) => setEditCrop(e.target.value)}
                  className="w-full bg-[#F5F0E8] border border-[#D8D2C4] rounded-xl px-3 py-2 text-xs text-gray-800 focus:outline-none focus:border-[#2D6A4F]"
                >
                  {PRIORITY_CROPS.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.icon} {copy(c.name)}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1">
                <label className="font-semibold text-gray-700">
                  {copy('Notes / Survey Details')}
                </label>
                <textarea
                  value={editNotes}
                  onChange={(e) => setEditNotes(e.target.value)}
                  rows={2}
                  className="w-full bg-[#F5F0E8] border border-[#D8D2C4] rounded-xl px-3 py-2 text-xs text-gray-900 focus:outline-none focus:border-[#2D6A4F]"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-gray-100">
                <button
                  type="button"
                  onClick={() => setEditingPlot(null)}
                  className="px-4 py-2 rounded-xl text-xs font-semibold text-gray-600 hover:bg-gray-100"
                >
                  {copy('Cancel')}
                </button>
                <button
                  type="submit"
                  disabled={editLoading}
                  className="px-4 py-2 rounded-xl text-xs font-semibold bg-[#2D6A4F] hover:bg-[#1B4332] text-white shadow-sm"
                >
                  {copy(editLoading ? 'Updating...' : 'Save Changes')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
