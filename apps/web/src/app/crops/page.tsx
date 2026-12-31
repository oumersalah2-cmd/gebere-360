"use client";
import { useApp } from "@/context/AppContext";
import { useCopy } from "@/lib/use-copy";
import { useState, useEffect } from "react";
import Link from "next/link";
import Image from "next/image";
import { Sprout, Mountain, TrendingUp, ShieldCheck, X } from "lucide-react";
import { CropProfile } from "@gebere/shared";
import { apiClient } from "@/lib/api-client";

export default function CropsCatalogPage() {
  const copy = useCopy();
  const { language } = useApp();
  const cropName = (crop: CropProfile) =>
    (language === "am" ? crop.nameAmharic : language === "om" ? crop.nameAfaanOromoo : crop.nameEnglish) || crop.nameEnglish;
  const [loadFailed,setLoadFailed] = useState(false);
  const [crops, setCrops] = useState<CropProfile[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeSubTabs, setActiveSubTabs] = useState<Record<string, string>>({
    coffee: "Overview",
    teff: "Overview",
    wheat: "Overview",
    barley: "Overview",
  });
  const [selectedCropModal, setSelectedCropModal] = useState<CropProfile | null>(null);

  useEffect(() => {
    async function loadCrops() {
      try {
        const data = await apiClient.getCrops();
        if (data && data.length > 0) {
          setCrops(data);
        }
      } catch (err) {
        setLoadFailed(true);
        console.error("Failed to load crop catalogue from API", err);
      } finally {
        setLoading(false);
      }
    }
    loadCrops();
  }, []);

  const subNavItems = [
    "Overview",
    "Farming Activities",
    "Seasonal Calendar",
    "Expenses",
    "Harvest Records",
    "Market Info",
    "Crop Health",
  ];

  const handleSubTabChange = (cropId: string, tab: string) => {
    setActiveSubTabs((prev) => ({
      ...prev,
      [cropId]: tab,
    }));
  };

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-[#1A1A2E] tracking-tight">
            {copy("Crop guide")}
          </h1>
          <p className="text-xs text-gray-500 mt-1">
            {copy("Explore growing seasons, varieties and care for coffee, teff, wheat and barley.")}
          </p>
        </div>

        <Link
          href="/gebere-vision-ai"
          className="inline-flex items-center gap-2 bg-[#2D6A4F] hover:bg-[#1B4332] text-white px-4 py-2 rounded-xl text-xs font-semibold transition-all shadow-sm self-start sm:self-auto"
        >
          <Sprout className="h-4 w-4" />
          <span>{copy("Check crop health")}</span>
        </Link>
      </div>

      <p className="rounded-xl bg-amber-50 p-4 text-amber-950">{copy("These are examples. Prices, costs and crop stages are not live farm records.")}</p>
      {loadFailed ? <div role="alert"><p>{copy("Could not load the crop guide.")}</p><button className="rounded-xl bg-[#174c38] px-4 text-white" onClick={()=>window.location.reload()}>{copy("Retry Connection")}</button></div> : loading ? (
        <div className="py-20 text-center space-y-3">
          <div className="animate-spin h-8 w-8 border-4 border-[#2D6A4F] border-t-transparent rounded-full mx-auto"></div>
          <p className="text-xs text-gray-500">{copy("Loading crops…")}</p>
        </div>
      ) : (
        /* 2x2 Grid matching Image 3 */
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 items-start">
          {crops.map((crop) => {
            const currentTab = activeSubTabs[crop.id] || "Overview";

            return (
              <div
                key={crop.id}
                className="bg-white rounded-3xl shadow-sm border border-[#E5DFD3] overflow-hidden flex flex-col justify-between transition-all hover:shadow-md"
              >
                {/* Crop Hero Photo with Title Overlay */}
                <div className="relative h-56 sm:h-64 w-full overflow-hidden bg-emerald-950">
                  <Image
                    src={crop.imageUrl}
                    alt={cropName(crop)}
                    fill
                    className="object-cover object-center"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent"></div>
                  <div className="absolute bottom-4 left-6 right-6">
                    <h2 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight drop-shadow-md">
                      {cropName(crop)}
                    </h2>
                    <p className="text-xs text-white/80 italic font-serif">
                      {crop.scientificName}
                    </p>
                  </div>
                </div>

                {/* Card Body */}
                <div className="p-6 sm:p-7 space-y-5">
                  
                  {/* Secondary Subnav Pills */}
                  <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none text-[11px]">
                    {subNavItems.map((tab) => {
                      const isActive = currentTab === tab;
                      return (
                        <button
                          key={tab}
                          type="button"
                          onClick={() => handleSubTabChange(crop.id, tab)}
                          className={`px-3 py-1.5 rounded-lg whitespace-nowrap font-medium transition-colors ${
                            isActive
                              ? "bg-[#1B4332] text-white shadow-sm font-semibold"
                              : "bg-[#F5F0E8] text-gray-700 hover:bg-[#EAE4D9]"
                          }`}
                        >
                          {copy(tab)}
                        </button>
                      );
                    })}
                  </div>

                  {/* Dynamic Content Panel by Subtab */}
                  {currentTab === "Overview" && (
                    <div className="space-y-4 animate-fade-in">
                      <p className="text-xs sm:text-sm text-gray-600 leading-relaxed min-h-[48px]">
                        {copy(crop.description)}
                      </p>

                      {/* 2 Earthy Brown Badges from Image 3 */}
                      <div className="grid grid-cols-2 gap-3">
                        <div className="bg-[#8B5E3C] text-white rounded-xl p-3 flex items-center gap-3 shadow-sm">
                          <Sprout className="h-5 w-5 text-amber-200 flex-shrink-0" />
                          <div>
                            <div className="text-[10px] text-amber-100 font-medium">{copy("Growing Season")}</div>
                            <div className="text-xs sm:text-sm font-bold">{copy(crop.growingSeasonMonths)}</div>
                          </div>
                        </div>

                        <div className="bg-[#8B5E3C] text-white rounded-xl p-3 flex items-center gap-3 shadow-sm">
                          <Mountain className="h-5 w-5 text-amber-200 flex-shrink-0" />
                          <div>
                            <div className="text-[10px] text-amber-100 font-medium">{copy("Ideal Elevation")}</div>
                            <div className="text-xs sm:text-sm font-bold">{crop.idealElevationMeters}</div>
                          </div>
                        </div>
                      </div>

                      {/* Stage Progress Bar from Image 3 */}
                      <div className="space-y-1.5 pt-1">
                        <div className="flex justify-between items-center text-xs">
                          <span className="font-semibold text-gray-800">{copy(crop.currentGrowthStage)}</span>
                          <span className="text-gray-500 font-medium">{crop.progressPercent}%</span>
                        </div>
                        <div className="w-full bg-gray-100 h-2.5 rounded-full overflow-hidden border border-gray-200">
                          <div
                            className="bg-[#2D6A4F] h-full rounded-full transition-all duration-500"
                            style={{ width: `${crop.progressPercent}%` }}
                          ></div>
                        </div>
                      </div>

                      {/* Common Uses Pills */}
                      <div className="space-y-1">
                        <span className="text-[11px] font-semibold text-gray-700">{copy("Common Uses")}</span>
                        <div className="flex flex-wrap gap-2 pt-0.5">
                          {crop.commonUses.map((use) => (
                            <span
                              key={use}
                              className="bg-[#F5F0E8] text-[#1B4332] text-xs font-semibold px-3 py-1 rounded-lg border border-[#E5DFD3]"
                            >
                              {copy(use)}
                            </span>
                          ))}
                        </div>
                      </div>
                    </div>
                  )}

                  {currentTab === "Farming Activities" && (
                    <div className="space-y-3 animate-fade-in min-h-[180px]">
                      <span className="text-xs font-bold text-gray-800">{copy("Growth stages")}</span>
                      <div className="space-y-2">
                        {crop.farmingActivities.map((act, i) => (
                          <div key={i} className="bg-[#F5F0E8] rounded-xl p-3 text-xs border border-[#E5DFD3]">
                            <div className="flex items-center justify-between font-bold text-[#1B4332]">
                              <span>{copy(act.phase)}</span>
                              <span className="text-[10px] bg-white px-2 py-0.5 rounded-md text-gray-600 border border-gray-200">{copy(act.timing)}</span>
                            </div>
                            <p className="text-gray-600 mt-1 leading-relaxed">{copy(act.description)}</p>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {currentTab === "Seasonal Calendar" && (
                    <div className="space-y-3 animate-fade-in min-h-[180px]">
                      <span className="text-xs font-bold text-gray-800">{copy("Oromia Agricultural Calendar")}</span>
                      <div className="bg-[#F5F0E8] rounded-xl p-4 border border-[#E5DFD3] space-y-2.5 text-xs">
                        <div className="flex justify-between items-center">
                          <span className="text-gray-500">{copy("Main Season:")}</span>
                          <span className="font-semibold text-gray-800">{copy("Meher (Kiremt Rains)")}</span>
                        </div>
                        <div className="flex justify-between items-center">
                          <span className="text-gray-500">{copy("Sowing Window:")}</span>
                          <span className="font-semibold text-gray-800">{copy("June – July")}</span>
                        </div>
                        <div className="flex justify-between items-center">
                          <span className="text-gray-500">{copy("Harvest Window:")}</span>
                          <span className="font-semibold text-gray-800">{copy("November – January")}</span>
                        </div>
                        <div className="flex justify-between items-center">
                          <span className="text-gray-500">{copy("Target Zones:")}</span>
                          <span className="font-semibold text-[#1B4332] text-right truncate max-w-[200px]">
                            {crop.primaryGrowingZones.map(zone => copy(zone)).join(", ")}
                          </span>
                        </div>
                      </div>
                    </div>
                  )}

                  {currentTab === "Expenses" && (
                    <div className="space-y-3 animate-fade-in min-h-[180px]">
                      <span className="text-xs font-bold text-gray-800">{copy("Baseline Production Expense Guide")}</span>
                      <div className="bg-[#F5F0E8] rounded-xl p-4 border border-[#E5DFD3] space-y-2 text-xs">
                        <div className="flex justify-between items-center font-bold text-gray-900 pb-2 border-b border-gray-200">
                          <span>{copy("Estimated Cost per Hectare:")}</span>
                          <span className="text-base text-[#1B4332]">{crop.benchmarkExpensePerHaETB.toLocaleString()} {copy("ETB")}</span>
                        </div>
                        <p className="text-[11px] text-gray-500 leading-relaxed pt-1">
                          {copy("Calculated based on standard input costs (certified seed, basal/top-dress fertilizer, plowing passes, and seasonal harvesting labor) across Oromia highland zones.")}
                        </p>
                      </div>
                    </div>
                  )}

                  {currentTab === "Harvest Records" && (
                    <div className="space-y-3 animate-fade-in min-h-[180px]">
                      <span className="text-xs font-bold text-gray-800">{copy("Yield Benchmarks by Variety")}</span>
                      <div className="space-y-2">
                        {crop.varieties.map((v, i) => (
                          <div key={i} className="bg-[#F5F0E8] rounded-xl p-3 text-xs border border-[#E5DFD3] flex justify-between items-center">
                            <div>
                              <div className="font-bold text-gray-900">{copy(v.name)}</div>
                              <div className="text-[10px] text-gray-500">{copy("Maturity:")} {copy(v.maturityDays)}</div>
                            </div>
                            <div className="text-right font-semibold text-[#2D6A4F]">
                              {copy(v.yieldPotentialQuintalsPerHa)}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {currentTab === "Market Info" && (
                    <div className="space-y-3 animate-fade-in min-h-[180px]">
                      <span className="text-xs font-bold text-gray-800">{copy("Local prices")}</span>
                      <div className="bg-[#F5F0E8] rounded-xl p-4 border border-[#E5DFD3] space-y-2.5 text-xs">
                        <div className="flex justify-between items-center">
                          <span className="text-gray-500">{copy("Benchmark Price:")}</span>
                          <span className="font-bold text-base text-[#2D6A4F]">{crop.benchmarkMarketPriceETBPerKg} {copy("ETB/kg")}</span>
                        </div>
                        <div className="flex justify-between items-center">
                          <span className="text-gray-500">{copy("Price Trend:")}</span>
                          <span className="inline-flex items-center gap-1 font-semibold text-emerald-800 bg-emerald-100 px-2 py-0.5 rounded-md text-[11px]">
                            <TrendingUp className="h-3 w-3" />
                            <span>{copy(crop.marketTrend)}</span>
                          </span>
                        </div>
                        <p className="text-[10px] text-gray-500 pt-1">
                          {copy("Reported from Oromia regional agricultural cooperative exchanges and terminal markets.")}
                        </p>
                      </div>
                    </div>
                  )}

                  {currentTab === "Crop Health" && (
                    <div className="space-y-3 animate-fade-in min-h-[180px]">
                      <span className="text-xs font-bold text-gray-800">{copy("Pathology & Extension Guidance")}</span>
                      <div className="bg-[#F5F0E8] rounded-xl p-3.5 border border-[#E5DFD3] text-xs space-y-2">
                        <p className="text-gray-600 leading-relaxed">
                          {copy("Check a photo or describe symptoms for a preliminary assessment.")}
                        </p>
                        <Link
                          href="/gebere-vision-ai"
                          className="inline-flex items-center gap-1.5 text-xs font-bold text-[#2D6A4F] hover:underline pt-1"
                        >
                          <ShieldCheck className="h-3.5 w-3.5" />
                          <span>{copy("Open Gebere Vision AI →")}</span>
                        </Link>
                      </div>
                    </div>
                  )}

                  {/* Financial Summary & Market Indicator Bar */}
                  <div className="grid grid-cols-2 gap-4 pt-2 border-t border-gray-100">
                    <div>
                      <span className="text-[10px] text-gray-500 block">{copy("Expense Summary")}</span>
                      <span className="text-sm font-bold text-gray-900">{crop.benchmarkExpensePerHaETB.toLocaleString()} {copy("ETB")}</span>
                    </div>
                    <div>
                      <span className="text-[10px] text-gray-500 block">{copy("Market Price Indicator")}</span>
                      <span className="text-xs sm:text-sm font-bold text-[#2D6A4F]">
                        {crop.benchmarkMarketPriceETBPerKg} {copy("ETB/kg -")} {copy(crop.marketTrend)}
                      </span>
                    </div>
                  </div>

                  {/* View Full Profile Button from Image 3 */}
                  <div className="pt-2">
                    <button
                      type="button"
                      onClick={() => setSelectedCropModal(crop)}
                      className="w-full bg-[#40916C] hover:bg-[#2D6A4F] text-white font-medium py-3 rounded-xl text-xs sm:text-sm transition-all shadow-md shadow-[#2D6A4F]/20 text-center block"
                    >
                      {copy("View Full Profile")}
                    </button>
                  </div>

                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Full Profile Modal */}
      {selectedCropModal && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-2xl w-full p-6 sm:p-8 space-y-6 max-h-[90vh] overflow-y-auto relative shadow-2xl animate-fade-in">
            <button
              onClick={() => setSelectedCropModal(null)}
              className="absolute top-6 right-6 p-2 rounded-full hover:bg-gray-100 text-gray-500"
            >
              <X className="h-5 w-5" />
            </button>

            <div className="flex items-center gap-4">
              <Image
                src={selectedCropModal.imageUrl}
                alt={cropName(selectedCropModal)}
                width={80}
                height={80}
                className="w-20 h-20 rounded-2xl object-cover shadow-sm"
              />
              <div>
                <h3 className="text-2xl font-bold text-gray-900">
                  {cropName(selectedCropModal)}
                </h3>
                <p className="text-xs text-gray-500 italic">
                  {selectedCropModal.scientificName}
                </p>
                <div className="flex gap-2 mt-1">
                  <span className="bg-emerald-100 text-[#1B4332] text-[10px] font-bold px-2.5 py-0.5 rounded-full">
                    {copy(selectedCropModal.growingSeasonMonths)}
                  </span>
                  <span className="bg-amber-100 text-amber-900 text-[10px] font-bold px-2.5 py-0.5 rounded-full">
                    {selectedCropModal.idealElevationMeters}
                  </span>
                </div>
              </div>
            </div>

            <p className="text-xs sm:text-sm text-gray-700 leading-relaxed">
              {copy(selectedCropModal.description)}
            </p>

            <div className="space-y-3">
              <h4 className="text-sm font-bold text-gray-900">{copy("Recommended Agricultural Zones in Oromia")}</h4>
              <div className="flex flex-wrap gap-2">
                {selectedCropModal.primaryGrowingZones.map((z) => (
                  <span key={z} className="bg-[#F5F0E8] text-[#1B4332] border border-[#E5DFD3] text-xs font-semibold px-3 py-1 rounded-xl">
                    📍 {copy(z)}
                  </span>
                ))}
              </div>
            </div>

            <div className="space-y-3">
              <h4 className="text-sm font-bold text-gray-900">{copy("Varieties and expected yield")}</h4>
              <div className="space-y-2">
                {selectedCropModal.varieties.map((v, i) => (
                  <div key={i} className="bg-[#F5F0E8] rounded-xl p-3 text-xs border border-[#E5DFD3] space-y-1">
                    <div className="flex justify-between items-center font-bold text-gray-900">
                      <span>{copy(v.name)}</span>
                      <span className="text-[#2D6A4F]">{copy(v.yieldPotentialQuintalsPerHa)}</span>
                    </div>
                    <div className="text-gray-500 text-[11px]">
                      {copy("Days to maturity:")} {copy(v.maturityDays)} {copy("• Zones:")} {v.recommendedZones.map(zone => copy(zone)).join(", ")}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="pt-2 flex justify-end">
              <button
                type="button"
                onClick={() => setSelectedCropModal(null)}
                className="bg-[#1B4332] hover:bg-[#2D6A4F] text-white px-6 py-2.5 rounded-xl text-xs font-bold transition-all"
              >
                {copy("Close Profile")}
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}
