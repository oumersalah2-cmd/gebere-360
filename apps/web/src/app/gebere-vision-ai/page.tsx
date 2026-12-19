"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import NextImage from "next/image";
import {
  Sparkles,
  Upload,
  Camera,
  CheckCircle2,
  AlertTriangle,
  ShieldAlert,
  ShieldCheck,
  Send,
  Clock,
  ExternalLink,
  ChevronRight,
  RefreshCw,
  Image as ImageIcon,
  Trash2,
  ScanLine,
  Check,
} from "lucide-react";
import { apiClient, DiagnosisHistoryItem } from "@/lib/api-client";
import { useApp } from "@/context/AppContext";
import { EthiopiaRegionSummary, ZoneItem, DiagnosisResult, CropProtectionGuidanceResult } from "@gebere/shared";
import { translations } from "@/lib/i18n";

interface SampleImage {
  id: string;
  label: string;
  crop: string;
  imageUrl: string;
  symptoms: string;
}

const SAMPLE_FIELD_IMAGES: SampleImage[] = [
  {
    id: "sample-coffee-rust",
    label: "Coffee: Leaf Rust Symptoms",
    crop: "Coffee",
    imageUrl: "/images/crops/coffee.jpg",
    symptoms: "Yellow-orange powdery pustules under leaves with chlorosis",
  },
  {
    id: "sample-wheat-rust",
    label: "Wheat: Stem Rust Pustules",
    crop: "Wheat",
    imageUrl: "/images/crops/wheat.jpg",
    symptoms: "Elongated brick-red powdery pustules tearing stem epidermis",
  },
  {
    id: "sample-teff-rust",
    label: "Teff: Foliar Leaf Spots",
    crop: "Teff",
    imageUrl: "/images/crops/teff.jpg",
    symptoms: "Tiny cinnamon brown uredinia pustules on leaf blades",
  },
  {
    id: "sample-barley-blotch",
    label: "Barley: Net Blotch Streaks",
    crop: "Barley",
    imageUrl: "/images/crops/barley.jpg",
    symptoms: "Dark brown reticulated net-like criss-cross streaks",
  },
  {
    id: "sample-healthy-coffee",
    label: "Coffee: Healthy Stand",
    crop: "Coffee",
    imageUrl: "/images/crops/coffee.jpg",
    symptoms: "Clean glossy dark green leaves, no chlorosis or pustules",
  },
];

export default function GebereVisionAIPage() {
  const { language, addNotification } = useApp();
  const t = translations[language] || translations.en;
  // Cascading Location (All Ethiopia)
  const [regions, setRegions] = useState<EthiopiaRegionSummary[]>([]);
  const [selectedRegion, setSelectedRegion] = useState("Oromia");
  const [zones, setZones] = useState<ZoneItem[]>([]);
  const [selectedZone, setSelectedZone] = useState("Jimma");

  // Diagnosis Input
  const [selectedCrop, setSelectedCrop] = useState("Coffee");
  const [observedSymptoms, setObservedSymptoms] = useState(
    "Yellow-orange powdery pustules under leaves with chlorosis"
  );
  const [selectedSample, setSelectedSample] = useState<string>("sample-coffee-rust");
  const [uploadedImagePreview, setUploadedImagePreview] = useState<string>("/images/crops/coffee.jpg");

  // Custom Photo Upload State & Metadata
  const [isCustomPhoto, setIsCustomPhoto] = useState(false);
  const [photoMetadata, setPhotoMetadata] = useState<{
    name: string;
    size: string;
    dimensions: string;
    source: "camera" | "upload";
  } | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);

  // State & Results
  const [analyzing, setAnalyzing] = useState(false);
  const [analysisPhase, setAnalysisPhase] = useState<string>("");
  const [diagnosisResult, setDiagnosisResult] = useState<DiagnosisResult | null>(null);
  const [cropProtectionGuidance, setCropProtectionGuidance] = useState<CropProtectionGuidanceResult | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [history, setHistory] = useState<DiagnosisHistoryItem[]>([]);

  // Load All-Ethiopia Regions on Mount
  useEffect(() => {
    async function initData() {
      try {
        const [regList, hist] = await Promise.all([
          apiClient.getRegions(),
          apiClient.getDiagnosisHistory(),
        ]);
        if (regList && regList.length > 0) {
          setRegions(regList);
        }
        if (hist && hist.length > 0) {
          setHistory(hist);
        }
      } catch (err) {
        console.error("Failed to load initial diagnostic context", err);
      }
    }
    initData();
  }, []);

  // Update Zones when Region changes
  useEffect(() => {
    async function updateZones() {
      if (!selectedRegion) return;
      try {
        const zoneList = await apiClient.getZones(selectedRegion);
        setZones(zoneList);
        if (zoneList.length > 0) {
          setSelectedZone(zoneList[0].name);
        }
      } catch (err) {
        console.error("Failed to load zones for region", err);
      }
    }
    updateZones();
  }, [selectedRegion]);

  // Client-Side Image Resizer & Optimizer (Converts any camera/upload photo to lightweight JPEG Data URL)
  const processImageFile = (file: File, source: "camera" | "upload") => {
    setUploadError(null);
    setErrorMessage(null);

    if (!file.type.startsWith("image/")) {
      setUploadError("Please provide a valid image file (JPEG, PNG, or WEBP).");
      return;
    }

    const reader = new FileReader();
    reader.onerror = () => {
      setUploadError("Failed to read image file. Please try again.");
    };
    reader.onload = (e) => {
      const img = new Image();
      img.onerror = () => {
        setUploadError("Unable to decode image. Please choose another photo.");
      };
      img.onload = () => {
        const maxDim = 1280;
        let width = img.width;
        let height = img.height;

        if (width > maxDim || height > maxDim) {
          if (width > height) {
            height = Math.round((height * maxDim) / width);
            width = maxDim;
          } else {
            width = Math.round((width * maxDim) / height);
            height = maxDim;
          }
        }

        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          setUploadError("Could not process image on canvas.");
          return;
        }

        ctx.drawImage(img, 0, 0, width, height);
        const dataUrl = canvas.toDataURL("image/jpeg", 0.85);

        const sizeInKb = Math.round((dataUrl.length * 0.75) / 1024);

        setDiagnosisResult(null);
        setUploadedImagePreview(dataUrl);
        setSelectedSample("");
        setIsCustomPhoto(true);
        setPhotoMetadata({
          name: file.name || "Camera_Snapshot.jpg",
          size: `${sizeInKb} KB`,
          dimensions: `${width} × ${height} px`,
          source,
        });

        setObservedSymptoms("");
      };
      img.src = e.target?.result as string;
    };
    reader.readAsDataURL(file);
  };

  const handleSelectSample = (sample: SampleImage) => {
    setIsCustomPhoto(false);
    setPhotoMetadata(null);
    setErrorMessage(null);
    setUploadError(null);
    setDiagnosisResult(null);
    setSelectedSample(sample.id);
    setSelectedCrop(sample.crop);
    setObservedSymptoms(sample.symptoms);
    setUploadedImagePreview(sample.imageUrl);
  };

  const showCropExample = (crop: string) => {
    const sample = SAMPLE_FIELD_IMAGES.find((s) => s.crop.toLowerCase() === crop.toLowerCase());
    setSelectedSample(sample?.id ?? "");
    setUploadedImagePreview(sample?.imageUrl ?? "");
    setObservedSymptoms(sample?.symptoms ?? "");
  };

  const handleClearCustomPhoto = () => {
    setIsCustomPhoto(false);
    setPhotoMetadata(null);
    setErrorMessage(null);
    setUploadError(null);
    setDiagnosisResult(null);
    showCropExample(selectedCrop);
  };

  const handleCropChange = (crop: string) => {
    setDiagnosisResult(null);
    setErrorMessage(null);
    setSelectedCrop(crop);
    if (!isCustomPhoto) showCropExample(crop);
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      processImageFile(file, "upload");
    }
  };

  const handleRunDiagnosis = async () => {
    if (!isCustomPhoto && !observedSymptoms.trim()) {
      setUploadError("Describe the symptoms or upload a leaf photo first.");
      return;
    }

    setAnalyzing(true);
    setErrorMessage(null);
    setDiagnosisResult(null);
    setCropProtectionGuidance(null);

    setAnalysisPhase(isCustomPhoto ? "Requesting photo analysis…" : "Checking reported symptoms…");
    try {
      const res = await apiClient.diagnoseCrop({
        crop: selectedCrop,
        region: selectedRegion,
        zone: selectedZone,
        imageUrl: isCustomPhoto ? uploadedImagePreview : undefined,
        observedSymptoms,
      });

      if (res) {
        const enrichedResult: DiagnosisResult = {
          ...res,
          imageUrl: uploadedImagePreview,
        };
        setDiagnosisResult(enrichedResult);
        setHistory((prev) => [enrichedResult, ...prev.slice(0, 9)]);

        // Fetch verified MoA-registered crop protection products matching this crop & disease
        if (enrichedResult.method === "image" && enrichedResult.status !== "healthy") {
          apiClient
            .getCropProtectionGuidance(enrichedResult.crop, enrichedResult.diseaseName)
            .then((guidance) => setCropProtectionGuidance(guidance))
            .catch((err) => console.error("Error loading crop protection guidance:", err));
        }

        // Dispatch real notification to header bell
        addNotification({
          title: `Crop check: ${enrichedResult.diseaseName}`,
          message: `${selectedCrop} · ${enrichedResult.method === "image" ? "Photo analysis" : "Symptom reference"} · ${selectedZone}, ${selectedRegion}`,
          type: "diagnosis",
          link: "/gebere-vision-ai",
        });
      } else {
        setErrorMessage("AI diagnostic service returned an empty response. Please verify the API connection.");
      }
    } catch (err: unknown) {
      console.error("Diagnosis error", err);
      setErrorMessage(err instanceof Error ? err.message : "Failed to complete AI diagnosis. Please check network connection.");
    } finally {
      setAnalyzing(false);
      setAnalysisPhase("");
    }
  };

  return (
    <div className="max-w-7xl mx-auto space-y-8 pb-12">
      
      {/* Hero Header */}
      <div className="bg-gradient-to-r from-[#1B4332] via-[#23533E] to-[#2D6A4F] rounded-3xl p-6 sm:p-8 text-white shadow-xl relative overflow-hidden">
        <div className="relative z-10 space-y-3.5 max-w-3xl">
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex items-center gap-2 bg-white/10 border border-white/20 backdrop-blur-md px-3 py-1 rounded-full text-xs font-semibold text-emerald-200">
              <Sparkles className="h-3.5 w-3.5 text-emerald-300" />
              <span>AI Agricultural Diagnostic Assistant</span>
            </div>
            <span className="bg-amber-400/20 text-amber-200 border border-amber-300/30 px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider">
              Pilot Advisory Tool (Experimental)
            </span>
          </div>

          <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight">
            Gebere Vision AI
          </h1>
          <p className="text-sm sm:text-base text-emerald-100/90 leading-relaxed font-sans">
            Choose a symptom example for reference guidance. Uploaded photos require a connected vision provider.
            Confirm any suspected disease with a local agricultural expert.
          </p>

          {/* Safety & Non-Prescription Advisory */}
          <div className="bg-white/10 border border-white/20 backdrop-blur-sm rounded-xl p-3 text-xs text-emerald-100 flex items-start gap-2.5">
            <AlertTriangle className="h-4 w-4 text-amber-300 shrink-0 mt-0.5" />
            <p className="leading-relaxed text-[11px]">
              <strong>Official Non-Prescription Notice:</strong> All AI diagnoses are advisory and preliminary. They do not replace agronomic inspection or constitute chemical prescriptions. Always confirm economic damage thresholds with your local Kebele Agricultural Development Agent (DA) before purchasing or applying any crop protection products.
            </p>
          </div>

          <div className="flex flex-wrap gap-2 pt-1 text-xs">
            <span className="bg-white/15 px-3 py-1 rounded-xl">✓ Coffee (Buna)</span>
            <span className="bg-white/15 px-3 py-1 rounded-xl">✓ Teff (Xaafii)</span>
            <span className="bg-white/15 px-3 py-1 rounded-xl">✓ Wheat (Qamadii)</span>
            <span className="bg-white/15 px-3 py-1 rounded-xl">✓ Barley (Garbuu)</span>
            <span className="bg-white/15 px-3 py-1 rounded-xl">✓ Maize</span>
          </div>
        </div>

        <div className="absolute right-6 -bottom-6 opacity-10 pointer-events-none hidden lg:block">
          <Sparkles className="h-72 w-72 text-white" />
        </div>
      </div>

      {/* Main Grid: Input Form on Left (7 cols), Diagnostic Analysis Output on Right (5 cols) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        
        {/* Left Column (7 cols): Input & Leaf Image Selection */}
        <div className="lg:col-span-7 space-y-6">
          <div className="bg-white rounded-3xl shadow-sm border border-[#E5DFD3] p-6 sm:p-7 space-y-5">
            <h2 className="text-lg font-bold text-gray-900 flex items-center gap-2">
              <Camera className="h-5 w-5 text-[#2D6A4F]" />
              <span>Step 1: Crop & Location Context (All of Ethiopia)</span>
            </h2>

            {/* Crop Selector */}
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-gray-700">Crop Under Inspection</label>
              <div className="grid grid-cols-3 sm:grid-cols-5 gap-2">
                {["Coffee", "Teff", "Wheat", "Barley", "Maize"].map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => handleCropChange(c)}
                    className={`py-2 px-3 rounded-xl text-xs font-bold transition-all border ${
                      selectedCrop === c
                        ? "bg-[#1B4332] text-white border-[#1B4332] shadow-sm"
                        : "bg-[#F5F0E8] text-gray-800 border-[#E5DFD3] hover:bg-gray-100"
                    }`}
                  >
                    {c}
                  </button>
                ))}
              </div>
            </div>

            {/* Cascading Region & Zone Selector (All Ethiopia) */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-gray-700">Region (All Ethiopia)</label>
                <select
                  value={selectedRegion}
                  onChange={(e) => setSelectedRegion(e.target.value)}
                  className="w-full bg-[#F5F0E8] border border-[#D8D2C4] rounded-xl px-3.5 py-2.5 text-xs font-medium text-gray-900 focus:outline-none focus:border-[#2D6A4F]"
                >
                  {regions.map((r) => (
                    <option key={r.id} value={r.name}>
                      {r.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-bold text-gray-700">Agricultural Zone</label>
                <select
                  value={selectedZone}
                  onChange={(e) => setSelectedZone(e.target.value)}
                  className="w-full bg-[#F5F0E8] border border-[#D8D2C4] rounded-xl px-3.5 py-2.5 text-xs font-medium text-gray-900 focus:outline-none focus:border-[#2D6A4F]"
                >
                  {zones.map((z) => (
                    <option key={z.id} value={z.name}>
                      {z.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Field Photo Quality Guide */}
            <div className="bg-[#F5F0E8] border border-[#E5DFD3] rounded-2xl p-3 text-xs space-y-1">
              <span className="font-bold text-[#1B4332] flex items-center gap-1.5">
                <CheckCircle2 className="h-3.5 w-3.5 text-[#2D6A4F]" />
                Photo Quality Guidelines for Accurate Field Scouting:
              </span>
              <p className="text-[11px] text-gray-600 leading-relaxed">
                ☀️ Clear natural daylight • 🌿 Close-up of single infected leaf • 🔍 Sharp focus on pustules or lesions • 🚫 Avoid blurry or shadowed photos
              </p>
            </div>

            {/* Specimen Preview & AI Scanner Visualizer */}
            <div className="space-y-2 pt-2">
              <div className="flex items-center justify-between">
                <label className="text-xs font-bold text-gray-800 flex items-center gap-1.5">
                  <ImageIcon className="h-4 w-4 text-[#2D6A4F]" />
                  <span>Crop preview</span>
                </label>
                {isCustomPhoto && (
                  <button
                    type="button"
                    onClick={handleClearCustomPhoto}
                    className="text-[11px] font-semibold text-red-600 hover:text-red-700 flex items-center gap-1"
                  >
                    <Trash2 className="h-3 w-3" />
                    <span>Reset Specimen</span>
                  </button>
                )}
              </div>

              <div className="relative rounded-2xl overflow-hidden border-2 border-[#D8D2C4] bg-[#1A1A2E] aspect-[16/9] sm:aspect-[21/9] flex items-center justify-center group shadow-inner">
                {(uploadedImagePreview) ? (
                  <NextImage unoptimized width={960} height={600}
                    src={uploadedImagePreview}
                    alt="Selected crop leaf for AI inspection"
                    className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                  />
                ) : (
                  <span className="text-sm text-white">No photo selected</span>
                )}

                {/* Laser Scanning Animation Overlay when Analyzing */}
                {analyzing && (
                  <div className="absolute inset-0 pointer-events-none z-20">
                    <div className="absolute inset-x-0 h-1 bg-gradient-to-r from-transparent via-emerald-400 to-transparent shadow-[0_0_15px_#10B981] animate-laser-scan"></div>
                    <div className="absolute inset-0 bg-emerald-950/30 backdrop-blur-[1px] flex flex-col items-center justify-center p-4 text-center">
                      <div className="bg-black/80 border border-emerald-500/50 text-emerald-300 px-4 py-2.5 rounded-2xl backdrop-blur-md shadow-2xl flex items-center gap-3">
                        <RefreshCw className="h-5 w-5 animate-spin text-emerald-400" />
                        <div className="text-left">
                          <div className="text-xs font-extrabold tracking-wide uppercase text-white">
                            Checking crop
                          </div>
                          <div className="text-[11px] text-emerald-300 font-mono">
                            {analysisPhase || "Scanning foliar tissue..."}
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {/* Specimen Tag Overlay */}
                <div className="absolute top-3 left-3 z-10">
                  <span className="inline-flex items-center gap-1.5 bg-black/70 backdrop-blur-md text-white text-[11px] font-bold px-3 py-1 rounded-full border border-white/20">
                    <ScanLine className="h-3.5 w-3.5 text-emerald-400" />
                    <span>{selectedCrop} Leaf Specimen</span>
                  </span>
                </div>

                {isCustomPhoto && (
                  <div className="absolute top-3 right-3 z-10">
                    <span className="inline-flex items-center gap-1 bg-emerald-600/90 text-white text-[10px] font-extrabold px-2.5 py-0.5 rounded-full shadow-sm">
                      <Check className="h-3 w-3" />
                      <span>Custom Photo Loaded</span>
                    </span>
                  </div>
                )}

                {photoMetadata && (
                  <div className="absolute bottom-3 left-3 right-3 z-10 flex items-center justify-between text-[11px] bg-black/75 backdrop-blur-md text-emerald-100 px-3 py-1.5 rounded-xl border border-white/10">
                    <span className="truncate max-w-[200px] font-mono">{photoMetadata.name}</span>
                    <span className="font-mono">{photoMetadata.dimensions} • {photoMetadata.size}</span>
                  </div>
                )}
              </div>
            </div>

            {/* Custom Photo Upload & Camera Capture Zone */}
            <div className="space-y-2 pt-2">
              <div className="flex items-center justify-between">
                <label className="text-xs font-bold text-gray-700 block">
                  Upload or Take Photo with Camera
                </label>
                <span className="text-[10px] text-emerald-800 font-semibold bg-emerald-50 px-2 py-0.5 rounded-md border border-emerald-200">
                  Auto-Optimized (JPEG/PNG/WEBP)
                </span>
              </div>

              <div
                onDragOver={handleDragOver}
                onDragLeave={handleDragLeave}
                onDrop={handleDrop}
                className={`border-2 border-dashed rounded-2xl p-5 text-center transition-all ${
                  isDragging
                    ? "border-emerald-600 bg-emerald-50/80 shadow-md scale-[1.01]"
                    : "border-[#D8D2C4] hover:border-[#2D6A4F] hover:bg-emerald-50/20 bg-[#FAF7F2]"
                }`}
              >
                <div className="flex flex-col items-center justify-center space-y-2">
                  <div className="h-10 w-10 rounded-full bg-emerald-100/70 text-[#2D6A4F] flex items-center justify-center">
                    <Upload className="h-5 w-5" />
                  </div>
                  <div>
                    <span className="text-xs font-bold text-gray-800 block">
                      Drag & drop crop leaf photo here, or use options below:
                    </span>
                    <span className="text-[11px] text-gray-500 block mt-0.5">
                      Accepts all resolutions. Automatically downscaled for fast rural cellular transmission.
                    </span>
                  </div>

                  {/* Dual Action Buttons */}
                  <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1.5">
                    {/* Camera Button (Mobile/Tablet Native Camera) */}
                    <label className="cursor-pointer inline-flex items-center gap-1.5 bg-[#1B4332] hover:bg-[#2D6A4F] text-white text-xs font-bold px-4 py-2.5 rounded-xl transition-all shadow-sm active:scale-95">
                      <Camera className="h-4 w-4" />
                      <span>Take Camera Photo</span>
                      <input
                        type="file"
                        accept="image/*"
                        capture="environment"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          e.target.value = "";
                          if (file) processImageFile(file, "camera");
                        }}
                        className="hidden"
                      />
                    </label>

                    {/* File Browser Button */}
                    <label className="cursor-pointer inline-flex items-center gap-1.5 bg-white hover:bg-gray-50 text-[#1B4332] border border-[#D8D2C4] text-xs font-bold px-4 py-2.5 rounded-xl transition-all shadow-sm active:scale-95">
                      <ImageIcon className="h-4 w-4" />
                      <span>Choose From Files</span>
                      <input
                        type="file"
                        accept="image/*"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          e.target.value = "";
                          if (file) processImageFile(file, "upload");
                        }}
                        className="hidden"
                      />
                    </label>
                  </div>

                  {uploadError && (
                    <div className="text-[11px] font-bold text-red-600 bg-red-50 border border-red-200 px-3 py-1.5 rounded-xl mt-2">
                      {uploadError}
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Quick-Pick Sample Leaf Images */}
            <div className="space-y-2 pt-2">
              <label className="text-xs font-bold text-gray-700 block">
                Symptom examples · photos are illustrative
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {SAMPLE_FIELD_IMAGES.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => handleSelectSample(s)}
                    className={`flex items-center gap-3 p-2.5 rounded-2xl border text-left transition-all ${
                      selectedSample === s.id && !isCustomPhoto
                        ? "border-[#2D6A4F] bg-emerald-50/70 shadow-sm"
                        : "border-[#E5DFD3] hover:bg-gray-50 bg-white"
                    }`}
                  >
                    <NextImage
                      src={s.imageUrl}
                      alt={s.label}
                      width={48}
                      height={48}
                      className="w-12 h-12 rounded-xl object-cover flex-shrink-0"
                    />
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-gray-900 truncate">{s.label}</div>
                      <div className="text-[10px] text-gray-500 truncate">{s.symptoms}</div>
                    </div>
                  </button>
                ))}
              </div>
            </div>

            {isCustomPhoto && <p className="text-xs text-gray-700">Analyze photo sends your image, crop, region and symptom notes to Google Gemini. Use only plant photos without personal details. For a text-only check, choose a symptom example and edit its description.</p>}
            {/* Observed Visual Symptoms */}
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-gray-700">Observed Leaf / Stem Symptoms</label>
              <textarea
                value={observedSymptoms}
                onChange={(e) => { setDiagnosisResult(null); setObservedSymptoms(e.target.value); }}
                rows={2}
                placeholder="Describe visible pustules, leaf color changes, spots, or wilting..."
                className="w-full bg-[#F5F0E8] border border-[#D8D2C4] rounded-xl p-3 text-xs text-gray-900 focus:outline-none focus:border-[#2D6A4F] resize-none"
              ></textarea>
            </div>

            {/* Error Message Alert */}
            {errorMessage && (
              <div className="bg-red-50 border border-red-200 rounded-2xl p-3 flex items-start gap-2.5 text-red-900 text-xs">
                <AlertTriangle className="h-4 w-4 text-red-600 flex-shrink-0 mt-0.5" />
                <div className="flex-1">
                  <span className="font-bold block">Crop check unavailable</span>
                  <span>{errorMessage}</span>
                </div>
              </div>
            )}

            {/* Run Analysis Action Button */}
            <button
              type="button"
              onClick={handleRunDiagnosis}
              disabled={analyzing}
              className="w-full flex items-center justify-center gap-2 bg-[#2D6A4F] hover:bg-[#1B4332] text-white font-bold py-3.5 rounded-2xl text-sm transition-all shadow-md shadow-[#2D6A4F]/20 active:scale-[0.99] disabled:opacity-75"
            >
              {analyzing ? (
                <>
                  <RefreshCw className="h-4 w-4 animate-spin" />
                  <span>Checking crop…</span>
                </>
              ) : (
                <>
                  <Sparkles className="h-4 w-4" />
                  <span>{isCustomPhoto ? "Analyze photo" : "Check symptoms"}</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* Right Column (5 cols): AI Diagnostic Result */}
        <div className="lg:col-span-5 space-y-6">
          {diagnosisResult ? (
            <div className="bg-white rounded-3xl shadow-md border border-[#E5DFD3] p-6 sm:p-7 space-y-5 animate-fade-in">
              
              {/* Diagnosed Specimen Photo Card */}
              <div className="relative rounded-2xl overflow-hidden aspect-[16/10] bg-gray-900 border border-[#E5DFD3] shadow-sm">
                {(diagnosisResult.imageUrl || uploadedImagePreview) ? (
                  <NextImage unoptimized width={960} height={600}
                    src={diagnosisResult.imageUrl || uploadedImagePreview}
                    alt="Analyzed Crop Specimen"
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <span className="text-sm text-white">No photo selected</span>
                )}
                <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/25 to-transparent flex flex-col justify-between p-3.5">
                  <div className="flex items-center justify-between">
                    <span className="bg-black/60 backdrop-blur-md text-white text-[10px] font-bold px-2.5 py-1 rounded-lg border border-white/20">
                      Crop: {diagnosisResult.crop}
                    </span>
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-[10px] font-extrabold shadow-sm ${
                        diagnosisResult.status === "healthy"
                          ? "bg-emerald-500 text-white"
                          : diagnosisResult.severity === "Critical"
                          ? "bg-red-500 text-white"
                          : "bg-amber-500 text-white"
                      }`}
                    >
                      {diagnosisResult.status === "healthy" ? "Healthy Foliage" : `${diagnosisResult.severity} Severity`}
                    </span>
                  </div>

                  <div className="text-white">
                    <div className="text-xs font-bold flex items-center gap-1.5">
                      {diagnosisResult.status === "healthy" ? (
                        <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                      ) : (
                        <AlertTriangle className="h-4 w-4 text-amber-400" />
                      )}
                      <span>{diagnosisResult.diseaseName}</span>
                    </div>
                    <div className="text-[10px] text-gray-300 font-mono mt-0.5">
                      {diagnosisResult.method === "image" ? "Photo analysis" : "Symptom reference"} • {selectedZone}, {selectedRegion}
                    </div>
                  </div>
                </div>
              </div>

              {/* Status Header */}
              <div className="flex items-start justify-between">
                <div>
                  <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">
                    Diagnostic Pathology Report
                  </span>
                  <h3 className="text-xl font-extrabold text-[#1A1A2E] mt-0.5">
                    {diagnosisResult.diseaseName}
                  </h3>
                  <p className="text-xs text-gray-500 italic">
                    {diagnosisResult.scientificName}
                  </p>
                </div>

                <span
                  className={`px-3 py-1 rounded-full text-xs font-extrabold ${
                    diagnosisResult.status === "healthy"
                      ? "bg-emerald-100 text-emerald-800"
                      : diagnosisResult.severity === "Critical"
                      ? "bg-red-100 text-red-800"
                      : "bg-amber-100 text-amber-800"
                  }`}
                >
                  {diagnosisResult.severity} Severity
                </span>
              </div>

              <div role="status" className="rounded-2xl bg-[#F5F0E8] p-4 text-sm">
                {diagnosisResult.method === "image"
                  ? "Preliminary AI photo assessment. Confirm with a local agronomist."
                  : "Possible symptom match only. No photograph was analyzed. Confirm with a local agronomist."}
              </div>

              {/* Quarantine Alert Warning if Critical */}
              {diagnosisResult.quarantineWarning && (
                <div className="bg-red-50 border border-red-200 rounded-2xl p-3.5 flex items-start gap-3">
                  <ShieldAlert className="h-5 w-5 text-red-600 flex-shrink-0 mt-0.5" />
                  <div className="text-xs text-red-900 leading-relaxed">
                    <span className="font-bold block mb-0.5">Suggested precautions:</span>
                    {diagnosisResult.quarantineWarning}
                  </div>
                </div>
              )}

              {/* Reference indicators */}
              <div className="space-y-2">
                <h4 className="text-xs font-bold text-gray-800 uppercase tracking-wide">
                  Pathological Indicators Detected
                </h4>
                <ul className="space-y-1.5 text-xs text-gray-700">
                  {diagnosisResult.diagnosticIndicators.map((ind, i) => (
                    <li key={i} className="flex items-start gap-2">
                      <CheckCircle2 className="h-3.5 w-3.5 text-[#2D6A4F] flex-shrink-0 mt-0.5" />
                      <span>{ind}</span>
                    </li>
                  ))}
                </ul>
              </div>

              {/* Approved Management Advice */}
              <div className="space-y-2 pt-2 border-t border-gray-100">
                <h4 className="text-xs font-bold text-gray-800 uppercase tracking-wide">
                  Recommended Cultural Management
                </h4>
                <ul className="space-y-2 text-xs text-gray-600">
                  {diagnosisResult.approvedManagementAdvice.map((adv, i) => (
                    <li key={i} className="bg-[#F5F0E8] p-2.5 rounded-xl border border-[#E5DFD3] leading-relaxed">
                      {adv}
                    </li>
                  ))}
                </ul>
              </div>

              {/* Organic Remedies */}
              {diagnosisResult.organicTreatments && diagnosisResult.organicTreatments.length > 0 && (
                <div className="space-y-2 pt-2 border-t border-gray-100">
                  <h4 className="text-xs font-bold text-gray-800 uppercase tracking-wide">
                    Organic / Biological Treatments
                  </h4>
                  <ul className="space-y-1.5 text-xs text-emerald-800">
                    {diagnosisResult.organicTreatments.map((tr, i) => (
                      <li key={i} className="bg-emerald-50 p-2 rounded-xl border border-emerald-100 leading-relaxed">
                        🌱 {tr}
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Verified Agricultural Medicines & Crop Protection Integration */}
              {diagnosisResult.method === "image" && diagnosisResult.status !== "healthy" && (
                <div className="space-y-3 pt-3 border-t border-gray-100">
                  <div className="flex items-center justify-between">
                    <h4 className="text-xs font-bold text-gray-900 uppercase tracking-wide flex items-center gap-1.5">
                      <ShieldCheck className="h-4 w-4 text-emerald-700" />
                      <span>{t.aiIntegrationTitle}</span>
                    </h4>
                    <Link
                      href={`/crop-protection?crop=${encodeURIComponent(diagnosisResult.crop)}`}
                      className="text-[10px] font-bold text-[#2D6A4F] hover:underline flex items-center gap-0.5"
                    >
                      <span>{t.aiExploreCatalog}</span>
                      <ChevronRight className="h-3 w-3" />
                    </Link>
                  </div>

                  {/* Strict Safety Policy Warning */}
                  <div className="bg-amber-50 border border-amber-200 rounded-xl p-3 text-[11px] text-amber-950 space-y-1">
                    <div className="font-bold flex items-center gap-1 text-amber-900">
                      <AlertTriangle className="h-3.5 w-3.5 text-amber-700 flex-shrink-0" />
                      <span>{t.aiSafetyWarningTitle}</span>
                    </div>
                    <p className="leading-relaxed opacity-90">
                      {t.aiSafetyWarningBody}
                    </p>
                  </div>

                  {/* Matching Registered Products */}
                  {cropProtectionGuidance && cropProtectionGuidance.registeredProducts.length > 0 ? (
                    <div className="space-y-2">
                      <div className="text-[11px] font-semibold text-gray-600">
                        {language === "om"
                          ? `Qorichoota eeyyamaman ${diagnosisResult.crop} tiif:`
                          : language === "am"
                          ? `ለ${diagnosisResult.crop} የተፈቀዱ መድኃኒቶች:`
                          : `MoA Registered Products for ${diagnosisResult.crop}:`}
                      </div>
                      {cropProtectionGuidance.registeredProducts.map((prod) => (
                        <div
                          key={prod.id}
                          className="bg-white p-2.5 rounded-xl border border-[#E5DFD3] hover:border-emerald-300 transition-all text-xs flex items-center justify-between gap-2 shadow-2xs"
                        >
                          <div className="space-y-0.5">
                            <div className="font-bold text-gray-900">{prod.tradeName}</div>
                            <div className="text-[10px] text-gray-500 font-mono">
                              {prod.activeIngredient.split("(")[0]}
                            </div>
                            <div className="text-[10px] text-emerald-800 font-medium font-mono">
                              Reg: {prod.registrationNumber} • PHI: {prod.withholdingPeriodDays}d
                            </div>
                          </div>

                          <Link
                            href={`/crop-protection?crop=${encodeURIComponent(
                              diagnosisResult.crop
                            )}&query=${encodeURIComponent(prod.tradeName)}`}
                            className="bg-[#2D6A4F] hover:bg-[#1B4332] text-white px-2.5 py-1.5 rounded-lg text-[10px] font-bold transition-colors whitespace-nowrap"
                          >
                            {t.aiFindDealers}
                          </Link>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="bg-gray-50 p-2.5 rounded-xl border border-gray-100 text-[11px] text-gray-600">
                      {language === "om"
                        ? "Sadarkaa kanatti to'annoo uumamaa fi qulqullina maasiitiin fayyadamuun gorfama. Ogeessa DA mariisisaa."
                        : language === "am"
                        ? "በዚህ ደረጃ ተፈጥሯዊና የግብርና አያያዝ ዘዴዎችን መጠቀም ይመረጣል። ኬሚካል ከመጠቀምዎ በፊት የልማት ጣቢያ ሠራተኛን ያማክሩ።"
                        : "Non-chemical biological and cultural management recommended for this growth stage. Check with woreda agronomist before considering chemical inputs."}
                    </div>
                  )}
                </div>
              )}

              {/* Action Buttons */}
              <div className="pt-2 space-y-2.5">
                <p className="text-sm">Contact your local Woreda extension office directly for a field visit.</p>
                <a
                  href="https://t.me/gebere_vision_bot"
                  target="_blank"
                  rel="noreferrer"
                  className="w-full flex items-center justify-center gap-2 bg-[#F5F0E8] hover:bg-[#EAE4D9] text-[#1B4332] border border-[#E5DFD3] font-bold py-2.5 rounded-xl text-xs transition-all text-center"
                >
                  <Send className="h-3.5 w-3.5" />
                  <span>Open in Telegram Bot (@gebere_vision_bot)</span>
                </a>
              </div>

            </div>
          ) : (
            /* Standby Card */
            <div className="bg-white rounded-3xl shadow-sm border border-[#E5DFD3] p-8 text-center space-y-4">
              <div className="h-16 w-16 rounded-full bg-emerald-50 text-[#2D6A4F] flex items-center justify-center mx-auto">
                <Sparkles className="h-8 w-8" />
              </div>
              <h3 className="text-base font-bold text-gray-900">
                Review your crop
              </h3>
              <p className="text-sm text-gray-600">Select a crop and enter symptoms, or upload a photo for image analysis when available.</p>
            </div>
          )}

          {/* Telegram Bot Sync Card */}
          <div className="bg-[#1B4332] rounded-3xl p-6 text-white space-y-3 shadow-md">
            <div className="flex items-center gap-2 text-emerald-300 text-xs font-bold">
              <Send className="h-4 w-4" />
              <span>Telegram Bot Integration</span>
            </div>
            <h4 className="text-sm font-bold text-white">
              Already have field photos in Telegram?
            </h4>
            <p className="text-xs text-emerald-100/80 leading-relaxed">
              Gebere Vision AI connects directly to our Telegram Bot (@gebere_vision_bot).
              Field scouts can send photos via 2G/3G low-bandwidth connections.
            </p>
            <a
              href="https://t.me/gebere_vision_bot"
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-2 text-xs font-bold text-emerald-300 hover:text-white transition-colors"
            >
              <span>Connect with @gebere_vision_bot</span>
              <ExternalLink className="h-3 w-3" />
            </a>
          </div>
        </div>

      </div>

      {/* Recent Diagnostic History */}
      {history && history.length > 0 && (
        <div className="bg-white rounded-3xl border border-[#E5DFD3] p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-gray-900 flex items-center gap-2">
              <Clock className="h-4 w-4 text-[#2D6A4F]" />
              <span>Recent crop checks ({history.length})</span>
            </h3>
            <span className="text-xs text-gray-400 font-sans">Synced with Regional Field Database</span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {history.slice(0, 6).map((item, idx) => (
              <div
                key={item.id || idx}
                className="p-3.5 rounded-2xl bg-[#FAF7F2] border border-[#E5DFD3] flex items-center gap-3"
              >
                {item.imageUrl ? (
                  <NextImage unoptimized width={48} height={48}
                    src={item.imageUrl}
                    alt={item.crop || "Crop"}
                    className="w-12 h-12 rounded-xl object-cover flex-shrink-0 border border-gray-200"
                  />
                ) : (
                  <div className="w-12 h-12 rounded-xl bg-emerald-100 text-[#1B4332] flex items-center justify-center font-bold text-xs flex-shrink-0">
                    🌱
                  </div>
                )}
                <div className="min-w-0 flex-1">
                  <div className="text-xs font-bold text-gray-900 truncate">
                    {item.diseaseName || item.diseaseIdentified || "Diagnostic Scan"}
                  </div>
                  <div className="text-[10px] text-gray-500">
                    {item.crop} • {item.region || "Ethiopia"}
                  </div>
                </div>
                <span
                  className={`px-2 py-0.5 rounded-full text-[9px] font-bold ${
                    item.status === "healthy"
                      ? "bg-emerald-100 text-emerald-800"
                      : "bg-amber-100 text-amber-800"
                  }`}
                >
                  {item.status === "healthy" ? "No signs reported" : "Review"}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

    </div>
  );
}
