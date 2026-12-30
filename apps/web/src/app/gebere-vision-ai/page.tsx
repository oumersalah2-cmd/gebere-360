"use client";
import CropCheckSummary from "@/components/CropCheckSummary";
import { FieldBanner } from "@/components/FieldBanner";
import styles from "./vision.module.css";
import { diagnosisText } from "@/lib/diagnosis-text";
import { cameraFailure, captureFrame, prepareMaizeFrame, requestCamera, stopCamera, supportsNativeCamera } from "@/lib/camera";
import { plainJpeg } from "@/lib/photo";
import { useCopy } from "@/lib/use-copy";
import { useState, useEffect, useRef } from "react";
import Link from "next/link";
import NextImage from "next/image";
import {
  Sparkles,
  Upload, Leaf, Scan, Sprout,
  Camera,
  CheckCircle2,
  AlertTriangle,
  ShieldAlert,
  ShieldCheck,

  Clock,

  ChevronRight,
  RefreshCw,

  Trash2,
  ScanLine,

} from "lucide-react";
import { flushSync, preload } from "react-dom";
import { regionsUrl, apiClient, DiagnosisHistoryItem, getAuthToken, prepareGuestDiagnosis } from "@/lib/api-client";
import { useApp } from "@/context/AppContext";
import { ETHIOPIA_REGIONS_CATALOGUE, EthiopiaRegionSummary, ZoneItem, DiagnosisResult, CropProtectionGuidanceResult, PendingDiagnosisReview } from "@gebere/shared";
import { translations } from "@/lib/i18n";
import { createDiagnosisRequestTracker, mergeRecentChecks } from "@/lib/diagnosis-flow";
import { useDiagnosisSessionScope } from "@/lib/use-session";
import DiagnosisReviews, { ReviewSubmitted } from "@/components/DiagnosisReviews";

interface SymptomExample {
  id: string;
  label: string;
  crop: string;
  symptoms: string;
}

const SYMPTOM_EXAMPLES: SymptomExample[] = [
  {
    id: "sample-coffee-rust",
    label: "Coffee: Leaf Rust Symptoms",
    crop: "Coffee",
    symptoms: "Yellow-orange powdery pustules under leaves with chlorosis",
  },
  {
    id: "sample-wheat-rust",
    label: "Wheat: Stem Rust Pustules",
    crop: "Wheat",
    symptoms: "Elongated brick-red powdery pustules tearing stem epidermis",
  },
  {
    id: "sample-teff-rust",
    label: "Teff: Foliar Leaf Spots",
    crop: "Teff",
    symptoms: "Tiny cinnamon brown uredinia pustules on leaf blades",
  },
  {
    id: "sample-barley-blotch",
    label: "Barley: Net Blotch Streaks",
    crop: "Barley",
    symptoms: "Dark brown reticulated net-like criss-cross streaks",
  },
  {
    id: "sample-healthy-coffee",
    label: "Coffee: Healthy Stand",
    crop: "Coffee",
    symptoms: "Clean glossy dark green leaves, no chlorosis or pustules",
  },
];

export default function GebereVisionAIPage() {
  const scope = useDiagnosisSessionScope();
  // Discard private UI state on logout or account changes, not token refresh.
  return <DiagnosisPage key={scope} />;
}

function DiagnosisPage() {
  preload(regionsUrl, { as: "fetch", crossOrigin: "anonymous" });
  const copy = useCopy();
  const { language, addNotification } = useApp();
  const localize = (value: string) => diagnosisText(copy(value), language);
  const t = translations[language] || translations.en;
  // Cascading Location (All Ethiopia)
  const [regions, setRegions] = useState<EthiopiaRegionSummary[]>(ETHIOPIA_REGIONS_CATALOGUE);
  const [selectedRegion, setSelectedRegion] = useState("Oromia");
  const [zones, setZones] = useState<ZoneItem[]>([]);
  const [selectedZone, setSelectedZone] = useState("Jimma");

  // Diagnosis Input
  const [selectedCrop, setSelectedCrop] = useState("Coffee");
  const [observedSymptoms, setObservedSymptoms] = useState("");
  const [selectedSample, setSelectedSample] = useState("");
  const [uploadedImagePreview, setUploadedImagePreview] = useState("");
  const [photoMode, setPhotoMode] = useState(true);
  const inputRef = useRef<HTMLFieldSetElement>(null);
  const resultRef = useRef<HTMLDivElement>(null);
  const tr = (en: string, om: string, am: string) => ({en, om, am})[language];

  // Custom Photo Upload State & Metadata
  const [isCustomPhoto, setIsCustomPhoto] = useState(false);
  const [photoName, setPhotoName] = useState("");
  const [isDragging, setIsDragging] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);

  // State & Results
  const [analyzing, setAnalyzing] = useState(false);

  const [diagnosisResult, setDiagnosisResult] = useState<DiagnosisResult | null>(null);
  const [cropProtectionGuidance, setCropProtectionGuidance] = useState<CropProtectionGuidanceResult | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [history, setHistory] = useState<DiagnosisHistoryItem[]>([]);
  const [currentReview, setCurrentReview] = useState<PendingDiagnosisReview | null>(null);
  const [latestReview, setLatestReview] = useState<PendingDiagnosisReview | null>(null);
  const [reviewEnabled, setReviewEnabled] = useState(false);
  const diagnosisRequest = useRef(createDiagnosisRequestTracker());
  const submitting = useRef(false);

  const clearResult = () => {
    diagnosisRequest.current.invalidate();
    setCurrentReview(null);
    setDiagnosisResult(null);
    setCropProtectionGuidance(null);
  };

  useEffect(() => () => { diagnosisRequest.current.invalidate(); }, []);

  useEffect(() => {
    if (diagnosisResult || currentReview) {
      resultRef.current?.focus({ preventScroll: true });
      resultRef.current?.scrollIntoView({ block: "start" });
    }
  }, [diagnosisResult, currentReview]);

  // Location options and optional history load independently.
  useEffect(() => {
    let active = true;
    apiClient.getRegions().then(list => { if (active && list.length) setRegions(list); }).catch(() => {});
    if (!getAuthToken()) prepareGuestDiagnosis();
    else apiClient.getDiagnosisHistory().then(list => {
      if (active) setHistory(previous => mergeRecentChecks(previous, list));
    }).catch(() => {});
    return () => { active = false; };
  }, []);

  useEffect(() => {
    let active = true;
    apiClient.getZones(selectedRegion).then(list => {
      if (!active) return;
      setZones(list);
      setSelectedZone(list[0]?.name ?? "");
    }).catch(() => {});
    return () => { active = false; };
  }, [selectedRegion]);

  // Client-Side Image Resizer & Optimizer (Converts any camera/upload photo to lightweight JPEG Data URL)
  const imageRequest = useRef(0);
  const camera = useRef<MediaStream | null>(null);
  const nativeCamera = useRef<HTMLInputElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const [cameraOpen, setCameraOpen] = useState(false);
  const [hasStream, setHasStream] = useState(false);
  const [cameraReady, setCameraReady] = useState(false);

  const closeCamera = () => {
    imageRequest.current++;
    stopCamera(camera.current);
    camera.current = null;
    setHasStream(false);
    setCameraReady(false);
    setCameraOpen(false);
  };

  useEffect(() => () => {
    imageRequest.current++;
    stopCamera(camera.current);
  }, []);

  useEffect(() => {
    if (!cameraOpen) return;
    const hide = () => { if (document.hidden) closeCamera(); };
    document.addEventListener("visibilitychange", hide);
    window.addEventListener("pagehide", closeCamera);
    return () => {
      document.removeEventListener("visibilitychange", hide);
      window.removeEventListener("pagehide", closeCamera);
    };
  }, [cameraOpen]);

  useEffect(() => {
    // A permission prompt can take longer than the stream startup timeout.
    if (!cameraOpen || !hasStream || cameraReady) return;
    const request = imageRequest.current;
    const timeout = window.setTimeout(() => {
      if (request !== imageRequest.current) return;
      closeCamera();
      setUploadError("Camera unavailable. Connect a camera or choose a photo.");
    }, 15000);
    return () => window.clearTimeout(timeout);
  }, [cameraOpen, hasStream, cameraReady]);

  const acceptPhoto = (dataUrl: string, name: string) => {
    clearResult();
    setUploadedImagePreview(dataUrl);
    setSelectedSample("");
    setIsCustomPhoto(true);
    setPhotoName(name);
    setObservedSymptoms("");
    setUploadError(null);
  };

  const preparePhoto = () => { if (!getAuthToken()) prepareGuestDiagnosis(); };

  const openCamera = async () => {
    preparePhoto();
    const request = ++imageRequest.current;
    setUploadError(null);
    setErrorMessage(null);
    const input = nativeCamera.current;
    if (input && supportsNativeCamera(input, navigator.userAgent, navigator.maxTouchPoints)) {
      // Keep the system camera launch inside the original tap.
      input.click();
      return;
    }
    // Mount the preview before an already-authorized camera can resolve.
    flushSync(() => setCameraOpen(true));
    try {
      const stream = await requestCamera(navigator.mediaDevices, navigator.maxTouchPoints > 0);
      if (request !== imageRequest.current) {
        stopCamera(stream);
        return;
      }
      camera.current = stream;
      setHasStream(true);
      const player = video.current;
      if (!player) throw new Error("Camera unavailable");
      stream.getVideoTracks()[0]?.addEventListener("ended", () => {
        if (request === imageRequest.current) {
          closeCamera();
          setUploadError("Camera unavailable. Connect a camera or choose a photo.");
        }
      }, { once: true });
      player.srcObject = stream;
      await player.play();
    } catch (error) {
      if (request !== imageRequest.current) return;
      closeCamera();
      const failure = cameraFailure(error);
      setUploadError(failure === "unavailable"
        ? "Camera unavailable. Connect a camera or choose a photo."
        : failure);
    }
  };

  const takePhoto = () => {
    try {
      const jpeg = video.current && captureFrame(video.current, document.createElement("canvas"), selectedCrop);
      if (jpeg) acceptPhoto(jpeg, "Camera photo");
      else setUploadError("Could not process image on canvas.");
    } catch {
      setUploadError("Could not process image on canvas.");
    } finally {
      closeCamera();
    }
  };

  const processImageFile = (file: File, fromCamera = false) => {
    preparePhoto();
    setUploadError(null);
    setErrorMessage(null);

    const request = ++imageRequest.current;
    if (!file.type.startsWith("image/")) {
      setUploadError("Please provide a valid image file (JPEG, PNG, or WEBP).");
      return;
    }

    const reader = new FileReader();
    reader.onerror = () => {
      if (request !== imageRequest.current) return;
      setUploadError("Failed to read image file. Please try again.");
    };
    reader.onload = (e) => {
      if (request !== imageRequest.current) return;
      const img = new Image();
      img.onerror = () => {
        if (request !== imageRequest.current) return;
        setUploadError("Unable to decode image. Please choose another photo.");
      };
      img.onload = () => {
        if (request !== imageRequest.current) return;
        const maxDim = 1280;
        let width = img.width;
        let height = img.height;

        if (width > maxDim || height > maxDim) {
          if (width > height) {
            height = Math.max(1, Math.round((height * maxDim) / width));
            width = maxDim;
          } else {
            width = Math.max(1, Math.round((width * maxDim) / height));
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
        const original = reader.result;
        const focused = selectedCrop === "Maize" && prepareMaizeFrame(canvas);
        const dataUrl = !focused && !fromCamera && typeof original === "string" && img.width === width &&
          img.height === height && plainJpeg(original)
          ? original : canvas.toDataURL("image/jpeg", focused ? 0.90 : 0.93);
        if (!dataUrl.startsWith("data:image/jpeg;base64,")) {
          setUploadError("Could not process image on canvas.");
          return;
        }



        acceptPhoto(dataUrl, fromCamera ? "Camera photo" : file.name || "Crop photo");
      };
      img.src = e.target?.result as string;
    };
    reader.readAsDataURL(file);
  };

  const handleSelectSample = (sample: SymptomExample) => {
    setIsCustomPhoto(false);
    setReviewEnabled(false);
    setPhotoName("");
    setErrorMessage(null);
    setUploadError(null);
    clearResult();
    setSelectedSample(sample.id);
    setSelectedCrop(sample.crop);
    setObservedSymptoms(sample.symptoms);
    setUploadedImagePreview("");
  };

  const clearInput = () => {
    closeCamera();
    setIsCustomPhoto(false);
    setReviewEnabled(false);
    setPhotoName("");
    setUploadedImagePreview("");
    setSelectedSample("");
    setErrorMessage(null);
    setUploadError(null);
    clearResult();
    setObservedSymptoms("");
  };

  const handleCropChange = (crop: string) => {
    if (crop === selectedCrop) return;
    // A photo being decoded for the previous crop must not arrive later.
    closeCamera();
    clearResult();
    setErrorMessage(null);
    setSelectedCrop(crop);
    if (selectedSample) {
      setSelectedSample("");
      setObservedSymptoms("");
    }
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
      processImageFile(file);
    }
  };

  const handleRunDiagnosis = async () => {
    if (submitting.current || currentReview || diagnosisResult) return;
    if (!isCustomPhoto && !observedSymptoms.trim()) {
      setUploadError("Describe the symptoms or upload a leaf photo first.");
      return;
    }

    submitting.current = true;
    const request = diagnosisRequest.current.start();
    setAnalyzing(true);
    setErrorMessage(null);
    setDiagnosisResult(null);
    setCropProtectionGuidance(null);


    try {
      const res = await apiClient.diagnoseCrop({
        language,
        crop: selectedCrop,
        region: selectedRegion,
        zone: selectedZone || undefined,
        imageUrl: isCustomPhoto ? uploadedImagePreview : undefined,
        observedSymptoms,
        reviewIfUncertain: isCustomPhoto && reviewEnabled,
      });

      if (!diagnosisRequest.current.isCurrent(request)) return;
      if (res?.status === 'pending_review') {
        setCurrentReview(res);
        setLatestReview(res);
        return;
      }
      if (res) {
        const enrichedResult: DiagnosisResult = {
          ...res,
          localizedName: copy(res.diseaseName) !== res.diseaseName
            ? copy(res.diseaseName) : res.localizedName,
          imageUrl: uploadedImagePreview,
        };
        setDiagnosisResult(enrichedResult);
        if (getAuthToken()) setHistory(prev => mergeRecentChecks<DiagnosisHistoryItem>([{ ...enrichedResult, region: selectedRegion }], prev));

        // Fetch verified MoA-registered crop protection products matching this crop & disease
        if (enrichedResult.method === "image" && enrichedResult.status !== "healthy") {
          apiClient
            .getCropProtectionGuidance(enrichedResult.crop, enrichedResult.diseaseName)
            .then(guidance => {
              if (diagnosisRequest.current.isCurrent(request)) setCropProtectionGuidance(guidance);
            })
            .catch((err) => console.error("Error loading crop protection guidance:", err));
        }

        // Dispatch real notification to header bell
        addNotification({
          title: `${copy("Crop assessment")}: ${localize(enrichedResult.localizedName || enrichedResult.diseaseName)}`,
          message: `${copy(selectedCrop)} · ${copy(enrichedResult.method === "image" ? "Photo analysis" : "Symptom reference")} · ${[copy(selectedZone), copy(selectedRegion)].filter(Boolean).join(", ")}`,
          type: "diagnosis",
          link: "/gebere-vision-ai",
        });
      } else {
        setErrorMessage("No result came back. Please try again.");
      }
    } catch (err: unknown) {
      if (!diagnosisRequest.current.isCurrent(request)) return;
      console.error("Diagnosis error", err);
      setErrorMessage(err instanceof Error ? err.message : "Failed to complete AI diagnosis. Please check network connection.");
    } finally {
      submitting.current = false;
      setAnalyzing(false);
    }
  };

  return (
    <div className={styles.page}>
      
      <FieldBanner title="Gebere Vision AI" description={tr("Check a plant photo or describe symptoms for a preliminary assessment.","Suuraa biqiltuu sakatta’i ykn mallattoolee ibsi.","ለመጀመሪያ ግምገማ የሰብል ፎቶ ይስቀሉ ወይም ምልክቶችን ይግለጹ።")} />

      {/* Main Grid: Input Form on Left (7 cols), Diagnostic Analysis Output on Right (5 cols) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        
        {/* Left Column (7 cols): Input & Leaf Image Selection */}
        <div className="min-w-0 lg:col-span-7 space-y-6">
          <fieldset ref={inputRef} tabIndex={-1} disabled={analyzing} className="scroll-mt-20 vision-form min-w-0 bg-white rounded-3xl border border-[#dbe4da] p-4 sm:p-6 space-y-5">
            <div className="method-switch">
              {[true,false].map(photo => <button key={String(photo)} type="button" aria-pressed={photoMode === photo}
                onClick={() => { if (photoMode !== photo) {clearInput(); setPhotoMode(photo);} }}>
                {photo ? <><ScanLine size={18}/>{tr("Photo check","Suuraa","ፎቶ")}</> : <><ShieldCheck size={18}/>{tr("Symptoms","Mallattoolee","ምልክቶች")}</>}
              </button>)}
            </div>

            {/* Crop Selector */}
            <div className="space-y-1.5">
              <h2 className={styles.crop}><Sprout size={18}/>{tr("Choose a crop","Midhaan filadhu","ሰብል ይምረጡ")}</h2>
              <div className="flex flex-wrap gap-2">
                {["Coffee", "Teff", "Wheat", "Barley", "Maize"].map((c) => (
                  <button
                    key={c} aria-pressed={selectedCrop === c}
                    type="button"
                    onClick={() => handleCropChange(c)}
                    className={`grow py-2 px-3 rounded-xl text-sm font-semibold transition-colors border ${
                      selectedCrop === c
                        ? "bg-[#1B4332] text-white border-[#1B4332] shadow-sm"
                        : "bg-white text-[#254e40] border-[#d7e4dc] hover:bg-emerald-50"
                    }`}
                  >
                    {copy(c)}
                  </button>
                ))}
              </div>
            </div>

            {photoMode ? <>
              {isCustomPhoto ? <div className="photo-preview">
                <NextImage unoptimized width={960} height={600} src={uploadedImagePreview} alt={copy("Selected crop for analysis")}/>
                <div><span>{copy(photoName)}</span>
                <button type="button" onClick={clearInput}><Trash2 size={16}/> {tr("Remove","Haqi","አስወግድ")}</button></div>
              </div> : cameraOpen ? (
                <div className="photo-drop">
                  <video ref={video} autoPlay muted playsInline aria-label={copy("Camera preview")}
                    className={selectedCrop === "Maize"
                      ? "mx-auto aspect-square w-full max-w-80 rounded-xl bg-black object-cover"
                      : "w-full max-h-80 rounded-xl bg-black object-contain"}
                    onLoadedData={e => {
                      const player = e.currentTarget;
                      if (player.videoWidth && player.videoHeight && player.readyState >= 2) setCameraReady(true);
                    }}
                    onPlaying={() => setCameraReady(true)} />
                  <p role="status">{!hasStream ? tr("Allow camera access if prompted.", "Yoo gaafatamte kaameraaf hayyama kenni.", "ሲጠየቁ ካሜራውን ይፍቀዱ።") : copy(cameraReady ? "Center the affected leaf in the frame." : "Opening camera…")}</p>
                  <div>
                    <button type="button" disabled={!cameraReady} onClick={takePhoto}>
                      <Camera size={17}/>{copy("Capture photo")}
                    </button>
                    <button type="button" onClick={closeCamera}>{copy("Cancel")}</button>
                  </div>
                </div>
              ) :
              <div onDragOver={handleDragOver} onDragLeave={handleDragLeave} onDrop={handleDrop}
                className={isDragging ? "photo-drop dragging" : "photo-drop"}>
                <span className={styles.scan} aria-hidden="true"><Scan size={54} strokeWidth={1.3}/><Leaf size={25}/></span>
                <strong>{tr("Add a crop photo","Suuraa midhaanii dabali","የሰብል ፎቶ ያክሉ")}</strong>
                <p>{tr("Drop a JPG, PNG or WebP here","Suuraa JPG, PNG ykn WebP as kaa’i","JPG፣ PNG ወይም WebP እዚህ ይጣሉ")}</p>
                <div>
                  <label>
                    <Upload size={17}/>{tr("Choose photo","Suuraa filadhu","ፎቶ ይምረጡ")}
                    <input className="sr-only" onClick={preparePhoto} type="file" accept="image/jpeg,image/png,image/webp"
                      onChange={e => { const file = e.target.files?.[0]; e.target.value = ""; if (file) processImageFile(file); }}/>
                  </label>
                  <input hidden ref={nativeCamera} type="file" accept="image/*" capture="environment"
                    onChange={e => {
                      const file = e.target.files?.[0];
                      e.target.value = "";
                      if (file) processImageFile(file, true);
                    }}/>
                  <button type="button" onClick={openCamera}>
                    <Camera size={17}/>{tr("Take photo","Suuraa kaasi","ፎቶ አንሳ")}
                  </button>
                </div>
              </div>}
              {uploadError === "permission" ? (
                <aside role="alert" className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm leading-relaxed text-amber-950">
                  <strong>{tr("Camera access is blocked", "Kaameraan akka hin banamne dhorkameera", "የካሜራ ፈቃድ ታግዷል")}</strong>
                  <p>{tr(
                    "Open the site settings beside the address bar. Set Camera to Allow, then tap Take photo again. If the setting is missing, open this page in Chrome or Safari and check the browser’s camera permission in device settings.",
                    "Teessoo fuula kanaa biraa qindaa’ina marsariitichaa bani. Kaameraaf hayyama kenni, achiis Suuraa kaasi irra deebi’ii tuqi. Yoo hin mul’anne, fuula kana Chrome ykn Safari keessatti baniitii qindaa’ina meeshaa keetii keessatti hayyama kaameraa mirkaneessi.",
                    "ከአድራሻው አጠገብ የጣቢያውን ቅንብሮች ይክፈቱ። ካሜራውን ይፍቀዱና ፎቶ አንሳ የሚለውን እንደገና ይጫኑ። ቅንብሩ ካልታየ ገጹን በChrome ወይም Safari ይክፈቱና በመሣሪያዎ ቅንብሮች ውስጥ የአሳሹን የካሜራ ፈቃድ ያረጋግጡ።"
                  )}</p>
                  <p className="mt-2 font-medium">{tr("You can also use Choose photo without camera access.", "Hayyama kaameraa malee Suuraa filadhu fayyadamuu dandeessa.", "ያለ ካሜራ ፈቃድ ፎቶ ይምረጡን መጠቀም ይችላሉ።")}</p>
                  <div className="mt-3 hidden items-center gap-3 border-t border-amber-200 pt-3 sm:flex">
                    <NextImage unoptimized width={112} height={112} className="shrink-0 rounded-lg" src="/images/vision-phone.png" alt="gebere-360.vercel.app/gebere-vision-ai"/>
                    <p>{tr("Scan with your phone to open Vision AI. Select your crop and tap Take photo.", "Vision AI banuuf bilbila keetiin koodii kana dubbisi. Midhaan filadhuutii Suuraa kaasi tuqi.", "Vision AI ለመክፈት ኮዱን በስልክዎ ይቃኙ። ሰብልዎን ይምረጡና ፎቶ አንሳን ይጫኑ።")}</p>
                  </div>
                </aside>
              ) : uploadError && <p role="alert" className="text-red-800">{uploadError === "busy" ? tr("Close other apps using the camera, then tap Take photo.", "Appilikeeshinoota kaameraa fayyadamaa jiran cufiitii Suuraa kaasi tuqi.", "ካሜራውን የሚጠቀሙ ሌሎች መተግበሪያዎችን ዝጉና ፎቶ አንሳን ይጫኑ።") : copy(uploadError)}</p>}
            </> : <>
            <details>
            <summary className="font-semibold text-sm">{copy("Use a symptom example")}</summary>
            <div className="space-y-2 pt-2">

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {SYMPTOM_EXAMPLES.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    aria-pressed={selectedSample === s.id} onClick={event => { handleSelectSample(s); event.currentTarget.closest("details")?.removeAttribute("open"); document.getElementById("symptoms")?.focus(); }}
                    className={`flex items-center gap-3 p-2.5 rounded-2xl border text-left transition-all ${
                      selectedSample === s.id && !isCustomPhoto
                        ? "border-[#2D6A4F] bg-emerald-50/70 shadow-sm"
                        : "border-[#E5DFD3] hover:bg-gray-50 bg-white"
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-gray-900">{copy(s.label)}</div>
                      <div className="text-[10px] text-gray-500">{copy(s.symptoms)}</div>
                    </div>
                  </button>
                ))}
              </div>
            </div>

            </details>
            </>}
            {/* Cascading Region & Zone Selector (All Ethiopia) */}
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-gray-700">{copy("Region")}</label>
                <select aria-label={copy("Region")}
                  value={selectedRegion}
                  onChange={(e) => { clearResult(); setZones([]); setSelectedZone(""); setSelectedRegion(e.target.value); }}
                  className="w-full bg-[#f7faf7] border border-[#ceded4] rounded-xl px-3.5 py-2.5 text-xs font-medium text-gray-900 focus:outline-none focus:border-[#2D6A4F]"
                >
                  {!regions.length && <option value={selectedRegion}>{copy(selectedRegion)}</option>}
                  {regions.map((r) => (
                    <option key={r.id} value={r.name}>
                      {copy(r.name)}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-bold text-gray-700">{copy("Zone")}</label>
                <select aria-label={copy("Zone")}
                  value={selectedZone}
                  onChange={(e) => { clearResult(); setSelectedZone(e.target.value); }}
                  className="w-full bg-[#f7faf7] border border-[#ceded4] rounded-xl px-3.5 py-2.5 text-xs font-medium text-gray-900 focus:outline-none focus:border-[#2D6A4F]"
                >
                  {!zones.length && <option value={selectedZone}>{copy(selectedZone || "No zone selected")}</option>}
                  {zones.map((z) => (
                    <option key={z.id} value={z.name}>
                      {copy(z.name)}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {(!photoMode || isCustomPhoto) && <>
            {/* Observed Visual Symptoms */}
            <div className="space-y-1.5">
              <label htmlFor="symptoms" className="text-xs font-bold text-gray-700">{copy(photoMode ? "Notes (optional)" : "Describe the symptoms")}</label>
              <textarea id="symptoms"
                value={selectedSample ? copy(observedSymptoms) : observedSymptoms}
                onChange={(e) => { clearResult(); setSelectedSample(""); setErrorMessage(null); setObservedSymptoms(e.target.value); }}
                rows={2} maxLength={1500}
                placeholder={tr("What color are the spots? Are leaves turning yellow or wilting?", "Tuqaaleen halluu maalii qabu? Baalli keelloo ta’aa moo coollagaa jira?", "ነጠብጣቦቹ ምን ቀለም ናቸው? ቅጠሎቹ እየቢጫ ሄዱ ወይስ እየጠወለጉ ነው?")}
                className="w-full bg-[#f7faf7] border border-[#ceded4] rounded-xl p-3 text-xs text-gray-900 focus:outline-none focus:border-[#2D6A4F] resize-none"
              ></textarea>
            </div>

            </>}
            {isCustomPhoto && <div className="space-y-2">
              <p className="text-sm text-gray-600">{copy("Your photo, crop, location and notes may be sent to Google Gemini. Keep people and personal details out of the photo.")}</p>
              <label className="flex gap-2 rounded-xl border border-[#dbe4da] bg-[#f1f7ef] p-3 text-sm text-gray-800">
                <input type="checkbox" className="mt-1 accent-[#2D6A4F]" checked={reviewEnabled} onChange={e=>setReviewEnabled(e.target.checked)}/>
                <span>{tr("Optional. If the check is unclear, let an authorized reviewer see this photo privately. The photo is removed after a decision or expiry cleanup. Training requires separate permission.", "Filannoo. Bu’aan ifa yoo hin taane, nama eeyyama qabuuf suuraa kana dhuunfaatti agarsiisi. Suuraan murtii ykn yeroo isaa booda haqama. Leenjiif eeyyama addaatu barbaachisa.", "አማራጭ። ምርመራው ግልጽ ካልሆነ፣ ፈቃድ ያለው ገምጋሚ ፎቶውን በግል እንዲያይ ይፍቀዱ። ፎቶው ከውሳኔ ወይም ጊዜው ካበቃ በኋላ ይወገዳል። ለስልጠና የተለየ ፈቃድ ያስፈልጋል።")}</span>
              </label>
            </div>}
            {/* Error Message Alert */}
            {errorMessage && (
              <div role="alert" className="bg-red-50 border border-red-200 rounded-2xl p-3 flex items-start gap-2.5 text-red-900 text-xs">
                <AlertTriangle className="h-4 w-4 text-red-600 flex-shrink-0 mt-0.5" />
                <div className="flex-1">
                  <span className="font-bold block">{copy("Couldn’t complete the check")}</span>
                  <span>{copy(errorMessage)}</span>
                </div>
              </div>
            )}

            {currentReview || diagnosisResult ? (
              <button type="button" className="flex w-full items-center justify-center gap-2 rounded-2xl bg-[#174c38] px-3 py-3 font-semibold text-white"
                onClick={() => {
                  clearInput();
                  inputRef.current?.scrollIntoView({block: "start"});
                  inputRef.current?.focus({preventScroll: true});
                }}>
                <RefreshCw size={17}/>{tr("Start a new check","Sakatta’iinsa haaraa jalqabi","አዲስ ምርመራ ይጀምሩ")}
              </button>
            ) : <button
              type="button"
              onClick={handleRunDiagnosis}
              disabled={analyzing || (photoMode ? !isCustomPhoto : !observedSymptoms.trim())}
              className="w-full flex items-center justify-center gap-2 bg-[#2D6A4F] hover:bg-[#1B4332] text-white font-bold py-3.5 rounded-2xl text-sm transition-all shadow-md shadow-[#2D6A4F]/20 active:scale-[0.99] disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {analyzing ? (
                <>
                  <RefreshCw className="h-4 w-4 animate-spin" />
                  <span>{copy("Checking crop…")}</span>
                </>
              ) : (
                <>
                  <Sparkles className="h-4 w-4" />
                  <span>{photoMode ? tr("Analyze photo","Suuraa sakatta’i","ፎቶ ይተንትኑ") : tr("Check symptoms","Mallattoolee sakatta’i","ምልክቶችን ይፈትሹ")}</span>
                </>
              )}
            </button>}
          </fieldset>
        </div>

        {/* Right Column (5 cols): AI Diagnostic Result */}
        <div ref={resultRef} tabIndex={-1} aria-label={copy("Crop assessment")} className="min-w-0 lg:col-span-5 space-y-6 scroll-mt-20">
          {currentReview && <ReviewSubmitted key={currentReview.id} review={currentReview}/>}
          {diagnosisResult ? (
            <div className="bg-white rounded-3xl shadow-md border border-[#E5DFD3] p-6 sm:p-7 space-y-5 animate-fade-in">
              
              <p className="text-sm font-semibold text-[#306044]">{copy(diagnosisResult.crop)} · {copy(diagnosisResult.method === "image" ? "Photo analysis" : "Symptom reference")} · {[copy(selectedZone), copy(selectedRegion)].filter(Boolean).join(", ")}</p>
              {/* Status Header */}
              <div className="flex items-start justify-between">
                <div>
                  <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">
                    {copy("Preliminary assessment")}
                  </span>
                  <h3 className="text-xl font-extrabold text-[#1A1A2E] mt-0.5">
                    {localize(diagnosisResult.localizedName || diagnosisResult.diseaseName)}
                  </h3>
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
                  {copy("Severity")} · {copy(diagnosisResult.severity)}
                </span>
              </div>

              <CropCheckSummary result={diagnosisResult} />

              <details className="space-y-4 rounded-xl border border-emerald-100 p-3">
                <summary className="min-h-9 cursor-pointer text-sm font-semibold">
                  {tr("Details for a farm adviser", "Odeeffannoo ogeessa qonnaaf", "ለእርሻ ባለሙያ ዝርዝር መረጃ")}
                </summary>
                  <p className="text-xs text-gray-500 italic">
                    {diagnosisResult.scientificName === "N/A" ? "—" : diagnosisResult.scientificName}
                    {diagnosisResult.sourceAuthority === "PlantVillage MobileNetV2" && (
                      <span className="block not-italic">{copy("Maize screening model")} · MobileNetV2</span>
                    )}
                  </p>
              {/* Quarantine Alert Warning if Critical */}
              {diagnosisResult.quarantineWarning && (
                <div className="bg-red-50 border border-red-200 rounded-2xl p-3.5 flex items-start gap-3">
                  <ShieldAlert className="h-5 w-5 text-red-600 flex-shrink-0 mt-0.5" />
                  <div className="text-xs text-red-900 leading-relaxed">
                    <span className="font-bold block mb-0.5">{copy("Suggested precautions:")}</span>
                    {localize(diagnosisResult.quarantineWarning)}
                  </div>
                </div>
              )}

              {/* Reference indicators */}
              <div className="space-y-2">
                <h4 className="text-xs font-bold text-gray-800 uppercase tracking-wide">
                  {copy("What to look for")}
                </h4>
                <ul className="space-y-1.5 text-xs text-gray-700">
                  {diagnosisResult.diagnosticIndicators.map((ind, i) => (
                    <li key={i} className="flex items-start gap-2">
                      <CheckCircle2 className="h-3.5 w-3.5 text-[#2D6A4F] flex-shrink-0 mt-0.5" />
                      <span>{localize(ind)}</span>
                    </li>
                  ))}
                </ul>
              </div>

              {/* Approved Management Advice */}
              <div className="space-y-2 pt-2 border-t border-gray-100">
                <h4 className="text-xs font-bold text-gray-800 uppercase tracking-wide">
                  {copy("Recommended next steps")}
                </h4>
                <ul className="space-y-2 text-xs text-gray-600">
                  {diagnosisResult.approvedManagementAdvice.map((adv, i) => (
                    <li key={i} className="bg-[#F5F0E8] p-2.5 rounded-xl border border-[#E5DFD3] leading-relaxed">
                      {localize(adv)}
                    </li>
                  ))}
                </ul>
              </div>

              {/* Organic Remedies */}
              {diagnosisResult.organicTreatments && diagnosisResult.organicTreatments.length > 0 && (
                <div className="space-y-2 pt-2 border-t border-gray-100">
                  <h4 className="text-xs font-bold text-gray-800 uppercase tracking-wide">
                    {copy("Organic / Biological Treatments")}
                  </h4>
                  <ul className="space-y-1.5 text-xs text-emerald-800">
                    {diagnosisResult.organicTreatments.map((tr, i) => (
                      <li key={i} className="bg-emerald-50 p-2 rounded-xl border border-emerald-100 leading-relaxed">
                        🌱 {localize(tr)}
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
                          ? `Qorichoota eeyyamaman ${copy(diagnosisResult.crop)} tiif:`
                          : language === "am"
                          ? `ለ${copy(diagnosisResult.crop)} የተፈቀዱ መድኃኒቶች:`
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
                              {copy("Reg:")} {prod.registrationNumber} • {copy("Pre-harvest interval")} {prod.withholdingPeriodDays} {copy("days")}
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

              </details>
              <a className="inline-flex gap-2 items-center text-sm underline" href="https://t.me/gebere_vision_bot" target="_blank" rel="noreferrer">{copy("Open Telegram bot")} <ChevronRight size={15}/></a>
            </div>
          ) : currentReview ? null : (
            <section className="vision-guide">
              <div className="guide-image"><NextImage fill sizes="(max-width: 1024px) 100vw, 36vw" src={selectedCrop === "Maize" ? "/images/ethiopian_farmer_terrace.jpg" : `/images/crops/${selectedCrop.toLowerCase()}.jpg`} alt=""/><span className={styles.tag}><Leaf size={16}/>{copy(selectedCrop)}</span></div>
              <div>
                <h2>{copy(photoMode ? tr("For a clearer photo","Suuraa ifa ta’eef","ለተሻለ ፎቶ") : "What to describe")}</h2>
                <ul>{(photoMode ? ["Use natural light and avoid glare.", "Fill the frame with one affected leaf.", "Keep the edges of spots in focus."] : ["Where did the symptoms start?", "What color and shape are the marks?", "Are nearby plants affected?"]).map(line =>
                  <li key={line}><CheckCircle2 size={18}/>{copy(line)}</li>)}</ul>
                <p>{copy("Confirm results with a local agricultural agent before using any crop treatment.")}</p>
              </div>
            </section>
          )}
        </div>
      </div>

      <DiagnosisReviews latest={latestReview}/>

      {/* Recent Diagnostic History */}
      {history && history.length > 0 && (
        <div className="bg-white rounded-3xl border border-[#E5DFD3] p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-gray-900 flex items-center gap-2">
              <Clock className="h-4 w-4 text-[#2D6A4F]" />
              <span>{copy("Recent crop checks")}</span>
            </h3>

          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {history.slice(0, 6).map((item, idx) => (
              <div
                key={item.id || idx}
                className="p-3.5 rounded-2xl bg-[#f4f8f4] border border-[#dbe6db] flex items-center gap-3"
              >
                {item.imageUrl ? (
                  <NextImage unoptimized width={48} height={48}
                    src={item.imageUrl}
                    alt={copy(item.crop || "Crop")}
                    className="w-12 h-12 rounded-xl object-cover flex-shrink-0 border border-gray-200"
                  />
                ) : (
                  <div className="w-12 h-12 rounded-xl bg-emerald-100 text-[#1B4332] flex items-center justify-center font-bold text-xs flex-shrink-0">
                    🌱
                  </div>
                )}
                <div className="min-w-0 flex-1">
                  <div className="text-xs font-bold text-gray-900">
                    {localize(item.localizedName || item.diseaseName || item.diseaseIdentified || "Diagnostic Scan")}
                  </div>
                  <div className="text-[10px] text-gray-500">
                    {copy(item.crop)} • {copy(item.region || "Ethiopia")}
                  </div>
                </div>
                <span
                  className={`px-2 py-0.5 rounded-full text-[9px] font-bold ${
                    item.status === "healthy"
                      ? "bg-emerald-100 text-emerald-800"
                      : "bg-amber-100 text-amber-800"
                  }`}
                >
                  {copy(item.status === "healthy" ? "No signs reported" : "Review")}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

    </div>
  );
}
