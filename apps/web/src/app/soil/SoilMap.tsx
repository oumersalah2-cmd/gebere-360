"use client";
import { useEffect, useRef, useState } from "react";
import type { Map as LeafletMap, LayerGroup } from "leaflet";
import "leaflet/dist/leaflet.css";
import { useApp } from "@/context/AppContext";
import type { Point } from "@/lib/ethiosis";
import s from "./soil.module.css";

export default function SoilMap({
  point,
  readOnly,
  polygon,
  onPick,
  value,
  state,
}: {
  point: Point | null;
  readOnly: boolean;
  polygon: Point[];
  onPick: (p: Point) => void;
  value: string;
  state: string;
}) {
  const { language } = useApp();
  const t = (en: string, om: string, am: string) => ({ en, om, am })[language];
  const el = useRef<HTMLDivElement>(null);
  const pick = useRef(onPick);
  useEffect(() => {
    pick.current = readOnly ? () => {} : onPick;
  }, [onPick, readOnly]);
  const [map, setMap] = useState<LeafletMap | null>(null);
  const [lat, setLat] = useState(""),
    [lng, setLng] = useState("");
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let cancelled = false,
      instance: LeafletMap | undefined;
    import("leaflet")
      .then((L) => {
        if (cancelled || !el.current) return;
        const m = (instance = L.map(el.current, {
          scrollWheelZoom: false,
          minZoom: 5,
          maxZoom: 18,
          maxBounds: [
            [1, 30],
            [18, 51],
          ],
        }));
        m.fitBounds([
          [3, 32],
          [15.5, 49],
        ]);
        const base = L.tileLayer(
          "https://tile.openstreetmap.org/{z}/{x}/{y}.png",
          {
            attribution:
              '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
          },
        ).addTo(m);
        const overlay = L.imageOverlay(
          "/ethiosis/overview.png",
          [
            [3, 32],
            [15.5, 49],
          ],
          { opacity: 0.52, attribution: "MoA-ATI 2019" },
        ).addTo(m);
        const update = () => {
          if (m.getZoom() > 9) overlay.remove();
          else if (!m.hasLayer(overlay)) overlay.addTo(m);
        };
        m.on("zoomend", update);
        base.on("tileerror", () => {
          if (!cancelled) setFailed(true);
        });
        m.on("click", (e) =>
          pick.current({ lat: e.latlng.lat, lng: e.latlng.lng }),
        );
        setMap(m);
      })
      .catch(() => {
        if (!cancelled) setFailed(true);
      });
    return () => {
      cancelled = true;
      instance?.remove();
    };
  }, []);
  useEffect(() => {
    if (!map) return;
    let active = true,
      group: LayerGroup | undefined;
    import("leaflet").then((L) => {
      if (!active) return;
      group = L.layerGroup().addTo(map);
      if (point) {
        if (polygon.length > 2) {
          const shape = L.polygon(polygon, {
            color: "#185233",
            weight: 2,
          }).addTo(group);
          map.fitBounds(shape.getBounds(), { padding: [18, 18], maxZoom: 17 });
        } else map.setView(point, Math.max(10, map.getZoom()));
        L.circleMarker(point, {
          radius: 8,
          weight: 3,
          color: "#fff",
          fillColor: "#103e30",
          fillOpacity: 1,
        }).addTo(group);
      } else
        map.fitBounds([
          [3, 32],
          [15.5, 49],
        ]);
    });
    return () => {
      active = false;
      group?.remove();
    };
  }, [map, point, polygon]);
  const valid =
    lat.trim() &&
    lng.trim() &&
    +lat >= 3 &&
    +lat <= 15.5 &&
    +lng >= 32 &&
    +lng <= 49;
  return (
    <div className={s.lookup}>
      <p>
        {readOnly
          ? t(
              "The pin samples one 250 m cell inside the example plot.",
              "Tuqaan kun seelii 250 m tokko maasii fakkeenyaa keessaa agarsiisa.",
              "ምልክቱ በምሳሌው ማሳ ውስጥ አንድ የ250 ሜትር ክፍል ያሳያል።",
            )
          : t(
              "Zoom in and tap inside your plot, or enter GPS coordinates. The pin samples one 250 m cell.",
              "Kaartaa guddiftii maasii kee tuqi yookaan GPS galchi. Tuqaan kun seelii 250 m tokko agarsiisa.",
              "ካርታውን አጉልተው ማሳዎን ይንኩ ወይም የGPS መገኛ ያስገቡ። ምልክቱ አንድ የ250 ሜትር ክፍል ያሳያል።",
            )}
      </p>
      <div
        ref={el}
        className={s.canvas}
        aria-label={t("Soil map", "Kaartaa biyyee", "የአፈር ካርታ")}
      />
      <div className={s.key}>
        pH{" "}
        {["<5.5", "5.5–6.49", "6.5–7.5", ">7.5"].map((label, i) => (
          <span key={label}>
            <i
              style={{
                background: ["#be4f24", "#dca431", "#2e8656", "#4667a6"][i],
              }}
            />
            {label}
          </span>
        ))}
      </div>
      {!readOnly && (
        <>
          {failed && (
            <p>
              {t(
                "Base map unavailable. Use coordinates.",
                "Kaartaan hin banamne. GPS galchi.",
                "ካርታው አልተከፈተም። GPS ይጠቀሙ።",
              )}
            </p>
          )}
          <div className={s.fields}>
            <label>
              {t("Latitude", "Laatituudii", "ኬክሮስ")}
              <input
                type="number"
                step="any"
                value={lat}
                placeholder="7.67000"
                onChange={(e) => setLat(e.target.value)}
              />
            </label>
            <label>
              {t("Longitude", "Loongituudii", "ኬንትሮስ")}
              <input
                type="number"
                step="any"
                value={lng}
                placeholder="36.83000"
                onChange={(e) => setLng(e.target.value)}
              />
            </label>
          </div>
          <button
            type="button"
            disabled={!valid}
            onClick={() => onPick({ lat: +lat, lng: +lng })}
          >
            {t("Use coordinates", "GPS fayyadami", "መገኛውን ተጠቀም")}
          </button>
        </>
      )}
      {point && (
        <div className={s.tip} role="status">
          <b>
            {point.lat.toFixed(5)}, {point.lng.toFixed(5)}
          </b>
          <br />
          {state === "loading" ? (
            t("Reading soil map…", "Kaartaa dubbisaa jira…", "ካርታውን በማንበብ ላይ…")
          ) : state === "error" ? (
            t(
              "Map lookup failed. Select again or enter a test below.",
              "Kaartaan hin banamne. Irra deebi’i yookaan qorannoo galchi.",
              "ካርታው አልተነበበም። እንደገና ይምረጡ ወይም የምርመራ ውጤት ያስገቡ።",
            )
          ) : value ? (
            <>
              <strong>
                {t("Estimated pH", "Tilmaama pH", "ግምታዊ pH")} {value}
              </strong>{" "}
              · 0–20 cm
              <br />
              {+value < 5.5
                ? t(
                    "Possible acidity. Test this plot and ask about lime before choosing fertilizer.",
                    "Biyyeen asiidii ta’uu danda’a. Qorachiisi, xaa’oo filachuu dura waa’ee nooraa gaafadhu.",
                    "አፈሩ አሲዳማ ሊሆን ይችላል። ማዳበሪያ ከመምረጥ በፊት አፈሩን ያስመርምሩ፣ ስለ ኖራ ይጠይቁ።",
                  )
                : +value > 7.5
                  ? t(
                      "Possible alkalinity. Check salinity and nutrient availability with an advisor.",
                      "Alkaalii ta’uu danda’a. Soogiddaa fi soorata biyyee ogeessa waliin ilaali.",
                      "አፈሩ አልካላይን ሊሆን ይችላል። ጨዋማነትንና ንጥረ ምግብን ከባለሙያ ጋር ይፈትሹ።",
                    )
                  : t(
                      "Check nitrogen, phosphorus and potassium in a plot test before buying.",
                      "Osoo hin bitin naayitiroojiinii, foosfarasii fi pootaasiyeemii qorachiisi.",
                      "ከግዢ በፊት ናይትሮጅን፣ ፎስፈረስና ፖታሲየም ያስመርምሩ።",
                    )}
            </>
          ) : (
            t(
              "No national data here. Use a plot test.",
              "Asitti ragaan hin jiru. Qorannoo maasii fayyadami.",
              "በዚህ ቦታ መረጃ የለም። የማሳ ምርመራ ይጠቀሙ።",
            )
          )}
        </div>
      )}
      <small>
        <a
          href="https://ethionsis.moa.gov.et/catalogue/#/dataset/264"
          target="_blank"
          rel="noreferrer"
        >
          EthioSIS · 0–20 cm ↗
        </a>
        MoA-ATI, 2019. Topsoil nutrient and property map of Ethiopia at 250m
        resolution, Ministry of Agriculture, Addis Ababa, Ethiopia
      </small>
    </div>
  );
}
