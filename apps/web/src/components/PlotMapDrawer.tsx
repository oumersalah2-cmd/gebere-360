'use client';

import { useEffect, useRef, useState } from 'react';
import { PolygonCoordinates, LandAreaResult } from '@gebere/shared';
import { calculatePolygonArea } from '@gebere/shared';
import { useApp } from '@/context/AppContext';
import { Trash2, MapPin, Calculator } from 'lucide-react';

interface PlotMapDrawerProps {
  onReset: () => void;
  onAreaCalculated?: (result: LandAreaResult, coordinates: PolygonCoordinates[]) => void;
}

export default function PlotMapDrawer({ onAreaCalculated, onReset }: PlotMapDrawerProps) {
  const mapContainerRef = useRef<HTMLDivElement>(null);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const mapInstanceRef = useRef<any>(null);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const polygonLayerRef = useRef<any>(null);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const markersRef = useRef<any[]>([]);

  const [points, setPoints] = useState<PolygonCoordinates[]>([]);
  const { language } = useApp();
  const t = (en: string, om: string, am: string) => ({ en, om, am })[language];
  const [failed, error] = useState(false);
  const reset = useRef(onReset);
  useEffect(() => {
    reset.current = onReset;
  }, [onReset]);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const updatePolygonLayer = async (pts: PolygonCoordinates[], LInstance?: any, mapInst?: any) => {
    const L = LInstance || (await import('leaflet')).default;
    const map = mapInst || mapInstanceRef.current;
    if (!map) return;

    // Clear previous markers
    markersRef.current.forEach((m) => map.removeLayer(m));
    markersRef.current = [];

    // Add marker for each vertex
    pts.forEach((pt, index) => {
      const marker = L.circleMarker([pt.lat, pt.lng], {
        radius: 6,
        color: '#10b981',
        fillColor: '#065f46',
        fillOpacity: 0.9,
        weight: 2,
      }).addTo(map);
      marker.bindTooltip(`Point ${index + 1}`, { permanent: false });
      markersRef.current.push(marker);
    });

    // Update polygon boundary
    if (polygonLayerRef.current) {
      map.removeLayer(polygonLayerRef.current);
      polygonLayerRef.current = null;
    }

    if (pts.length >= 3) {
      const latlngs = pts.map((p) => [p.lat, p.lng]);
      polygonLayerRef.current = L.polygon(latlngs, {
        color: '#10b981',
        weight: 2.5,
        fillColor: '#10b981',
        fillOpacity: 0.25,
      }).addTo(map);
    }
  };

  useEffect(() => {
    // Dynamic load leaflet in browser
    let isMounted = true;

    async function initMap() {
      if (typeof window === 'undefined' || !mapContainerRef.current) return;

      const L = (await import('leaflet')).default;

      if (!mapInstanceRef.current && isMounted) {
        // Center on East Shewa / Ada'a agricultural plains (Ethiopia)
        const map = L.map(mapContainerRef.current).setView([8.75, 38.98], 14);

        L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
          attribution:
            '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
          maxZoom: 19,
        }).addTo(map);

        map.on('click', (e: { latlng: { lat: number; lng: number } }) => {
          const newPt: PolygonCoordinates = {
            lat: parseFloat(e.latlng.lat.toFixed(6)),
            lng: parseFloat(e.latlng.lng.toFixed(6)),
          };

          reset.current();
          error(false);
          setPoints((prev) => {
            const updated = [...prev, newPt];
            updatePolygonLayer(updated, L, map);
            return updated;
          });
        });

        mapInstanceRef.current = map;
      }
    }

    initMap();

    return () => {
      isMounted = false;
      if (mapInstanceRef.current) {
        mapInstanceRef.current.remove();
        mapInstanceRef.current = null;
      }
    };
  }, []);
  const handleClear = async () => {
    setPoints([]);
    onReset();
    error(false);
    if (mapInstanceRef.current) {
      markersRef.current.forEach((m) => mapInstanceRef.current.removeLayer(m));
      markersRef.current = [];
      if (polygonLayerRef.current) {
        mapInstanceRef.current.removeLayer(polygonLayerRef.current);
        polygonLayerRef.current = null;
      }
    }
  };

  const handleCalculatePolygon = () => {
    if (points.length < 3) return;
    try {
      const result = calculatePolygonArea(points);
      if (!result.squareMeters) throw Error();
      error(false);
      onAreaCalculated?.(result, points);
    } catch {
      onReset();
      error(true);
    }
  };
  // Preset Ethiopian plots for quick demonstration
  const loadPresetPlot = async () => {
    const presetAdaa: PolygonCoordinates[] = [
      { lat: 8.7502, lng: 38.9801 },
      { lat: 8.7535, lng: 38.9803 },
      { lat: 8.7538, lng: 38.9842 },
      { lat: 8.7505, lng: 38.9839 },
    ];
    onReset();
    error(false);
    setPoints(presetAdaa);
    await updatePolygonLayer(presetAdaa);
    if (mapInstanceRef.current) {
      mapInstanceRef.current.setView([8.752, 38.982], 15);
    }
  };

  return (
    <div className="space-y-4">
      {/* Map Control Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-emerald-50 p-3 rounded-2xl border border-border">
        <div className="flex flex-wrap items-center gap-2">
          <MapPin className="h-4 w-4 text-emerald-green" />
          <span className="text-xs font-semibold text-emerald-950">
            {t('Points', 'Qabxiilee', 'ነጥቦች')}{' '}
            <span className="text-emerald-900 font-bold">{points.length}</span>
          </span>
          <span className="text-[11px] text-zinc-700">
            {points.length < 3
              ? t(
                  'Mark at least 3 corners',
                  'Golee sadii fi isaa ol mallatteessi',
                  'ቢያንስ 3 ማዕዘኖችን ይምረጡ',
                )
              : t('Boundary drawn', 'Daangaan kaafame', 'ወሰን ተሳሏል')}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={loadPresetPlot}
            className="text-xs px-3 py-1.5 rounded-xl border border-forest-light bg-white text-emerald-900 hover:bg-forest-green/50 transition-colors"
          >
            {t('Ada’a example', 'Fakkeenya Ada’aa', 'የአዳዓ ምሳሌ')}
          </button>
          <button
            type="button"
            onClick={handleClear}
            disabled={points.length === 0}
            className="flex items-center gap-1 text-xs px-3 py-1.5 rounded-xl border border-border text-zinc-700 hover:text-red-400 hover:border-red-900/50 disabled:opacity-40 transition-colors"
          >
            <Trash2 className="h-3.5 w-3.5" />
            <span>{t('Reset map', 'Kaartaa qulqulleessi', 'ካርታውን አጽዳ')}</span>
          </button>
          <button
            type="button"
            onClick={handleCalculatePolygon}
            disabled={points.length < 3}
            className="flex items-center gap-1 text-xs px-4 py-1.5 rounded-xl bg-emerald-800 text-white font-bold hover:bg-emerald-green/90 disabled:opacity-40 transition-all shadow-md"
          >
            <Calculator className="h-3.5 w-3.5" />
            <span>{t('Estimate area', 'Bal’ina tilmaami', 'ስፋት ይገምቱ')}</span>
          </button>
        </div>
      </div>

      {/* Map Canvas */}
      <div className="relative rounded-2xl overflow-hidden border border-border h-96 w-full">
        <div ref={mapContainerRef} className="h-full w-full z-0" />
      </div>

      {failed && (
        <p role="alert">
          {t('Check the boundary points.', 'Qabxiilee daangaa mirkaneessi.', 'የወሰን ነጥቦቹን ያረጋግጡ።')}
        </p>
      )}
    </div>
  );
}
