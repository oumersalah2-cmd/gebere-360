"use client";
import CropCheckSummary from "@/components/CropCheckSummary";
import { FieldBanner } from "@/components/FieldBanner";
import styles from "./vision.module.css";
import { diagnosisText, maizeLookalikes } from "@/lib/diagnosis-text";
import { cameraFailure, captureFrame, prepareMaizeFrame, requestCamera, stopCamera, supportsNativeCamera, watchCameraStartup } from "@/lib/camera";
import { needsLeafRetake, plainJpeg } from "@/lib/photo";
import { useCopy } from "@/lib/use-copy";
import { useState, useEffect, useRef } from "react";
import NextImage from "next/image";
import {
  Sparkles,
  Upload, Leaf, Scan, Sprout,
  Camera,
  CheckCircle2,
  AlertTriangle,
  ShieldCheck,

  Clock,

  RefreshCw,

  Trash2,
  ScanLine,

} from "lucide-react";
import { flushSync, preload } from "react-dom";
import { regionsUrl, apiClient, DiagnosisHistoryItem, getAuthToken, prepareGuestDiagnosis } from "@/lib/api-client";
import { useApp } from "@/context/AppContext";
import { ETHIOPIA_REGIONS_CATALOGUE, EthiopiaRegionSummary, ZoneItem, DiagnosisResult, PendingDiagnosisReview } from "@gebere/shared";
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
    label: "Coffee: Orange marks under leaves",
    crop: "Coffee",
    symptoms: "Orange powdery spots under leaves and yellow patches above",
  },
  {
    id: "sample-wheat-rust",
    label: "Wheat: Red spots on stems",
    crop: "Wheat",
    symptoms: "Long reddish spots on the stem that rub off like powder",
  },
  {
    id: "sample-teff-rust",
    label: "Teff: Spots on leaves",
    crop: "Teff",
    symptoms: "Tiny raised rust-colored spots on the leaves",
  },
  {
    id: "sample-barley-blotch",
    label: "Barley: Crossing lines on leaves",
    crop: "Barley",
    symptoms: "Brown streaks on leaves that cross like a net",
  },
  {
    id: "sample-healthy-coffee",
    label: "Coffee: Green leaves",
    crop: "Coffee",
    symptoms: "Green leaves with no yellow marks or raised spots",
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
  const possibleCause = (crop: string | undefined, name: string) =>
    maizeLookalikes(crop, name, language) ?? localize(name);
  // Cascading Location (All Ethiopia)
  const [regions, setRegions] = useState<EthiopiaRegionSummary[]>(ETHIOPIA_REGIONS_CATALOGUE);
  const [selectedRegion, setSelectedRegion] = useState("");
  const [zones, setZones] = useState<ZoneItem[]>([]);
  const [selectedZone, setSelectedZone] = useState("");

  // Diagnosis Input
  const [selectedCrop, setSelectedCrop] = useState("");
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
  const [slowCheck, setSlowCheck] = useState(false);
  useEffect(() => {
    if (!analyzing) return;
    const timer = window.setTimeout(() => setSlowCheck(true), 5000);
    return () => window.clearTimeout(timer);
  }, [analyzing]);

  const [diagnosisResult, setDiagnosisResult] = useState<DiagnosisResult | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [historyError, setHistoryError] = useState(false);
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
    void prepareGuestDiagnosis();
    if (getAuthToken()) apiClient.getDiagnosisHistory().then(list => {
      if (active) setHistory(previous => mergeRecentChecks(previous, list));
    }).catch(() => { if (active) setHistoryError(true); });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    let active = true;
    if (!selectedRegion) return;
    apiClient.getZones(selectedRegion).then(list => {
      if (!active) return;
      setZones(list);
      setSelectedZone("");
    }).catch(() => {});
    return () => { active = false; };
  }, [selectedRegion]);

  // Client-Side Image Resizer & Optimizer (Converts any camera/upload photo to lightweight JPEG Data URL)
  const imageRequest = useRef(0);
  const camera = useRef<MediaStream | null>(null);
  const photoPicker = useRef<HTMLInputElement>(null);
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
    if (!cameraOpen || cameraReady) return;
    const request = imageRequest.current;
    return watchCameraStartup(hasStream, () => {
      if (request !== imageRequest.current) return;
      closeCamera();
      setUploadError(hasStream ? "Camera unavailable. Connect a camera or choose a photo." : "permission-timeout");
    });
  }, [cameraOpen, hasStream, cameraReady]);

  const acceptPhoto = (dataUrl: string, name: string) => {
    clearResult();
    setReviewEnabled(false);
    setUploadedImagePreview(dataUrl);
    setSelectedSample("");
    setIsCustomPhoto(true);
    setPhotoName(name);
    setObservedSymptoms("");
    setUploadError(null);
  };

  const preparePhoto = () => { void prepareGuestDiagnosis(); };
  const choosePhoto = (
    <button type="button" onClick={() => {
      if (cameraOpen) closeCamera();
      preparePhoto();
      photoPicker.current?.click();
    }}>
      <Upload size={17}/>{tr("Choose photo","Suuraa filadhu","ፎቶ ይምረጡ")}
    </button>
  );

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

  const rejectLowDetail = () => {
    clearInput();
    setUploadError("leaf-detail");
  };

  const takePhoto = () => {
    try {
      const frame = document.createElement("canvas");
      const jpeg = video.current && captureFrame(video.current, frame, selectedCrop);
      if (jpeg && needsLeafRetake(frame)) return rejectLowDetail();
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
    if (file.size > 20 * 1024 * 1024) {
      setUploadError("This photo is too large. Choose a photo under 20 MB.");
      return;
    }
    if (!/^image\/(jpeg|jpg|png|webp)$/i.test(file.type) && !(fromCamera && /^image\/hei[cf]$/i.test(file.type))) {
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
        try {
          if (needsLeafRetake(canvas)) return rejectLowDetail();
        } catch {
          setUploadError("Could not process image on canvas.");
          return;
        }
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
    setReviewEnabled(false);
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
    if (!selectedCrop || (!isCustomPhoto && !observedSymptoms.trim())) {
      setUploadError("Describe the symptoms or upload a leaf photo first.");
      return;
    }

    submitting.current = true;
    const request = diagnosisRequest.current.start();
    setSlowCheck(false);
    setAnalyzing(true);
    setErrorMessage(null);
    setDiagnosisResult(null);


    try {
      const res = await apiClient.diagnoseCrop({
        language,
        crop: selectedCrop,
        region: selectedRegion || undefined,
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

        // Dispatch real notification to header bell
        addNotification({
          title: copy("Crop assessment"),
          message: [copy(selectedCrop), copy(enrichedResult.method === "image" ? "Photo analysis" : "Symptom reference"), copy(selectedZone), copy(selectedRegion)].filter(Boolean).join(" · "),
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

            {!selectedCrop && <p className="rounded-xl bg-amber-50 p-3 text-amber-950" role="status">{copy("Choose a crop first.")}</p>}
            {photoMode ? <>
              <input hidden ref={photoPicker} type="file" accept="image/jpeg,image/png,image/webp"
                onChange={e => { const file = e.target.files?.[0]; e.target.value = ""; if (file) processImageFile(file); }}/>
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
                    {cameraReady ? <button type="button" onClick={takePhoto}>
                      <Camera size={17}/>{copy("Capture photo")}
                    </button> : choosePhoto}
                    <button type="button" onClick={closeCamera}>{copy("Cancel")}</button>
                  </div>
                </div>
              ) :
              <div onDragOver={handleDragOver} onDragLeave={handleDragLeave} onDrop={handleDrop}
                className={isDragging ? "photo-drop dragging" : "photo-drop"}>
                <span className={styles.scan} aria-hidden="true"><Scan size={54} strokeWidth={1.3}/><Leaf size={25}/></span>
                <strong>{tr("Add a crop photo","Suuraa midhaanii dabali","የሰብል ፎቶ ያክሉ")}</strong>
                <p>{tr("Show one leaf clearly in daylight.","Ifa guyyaatiin baala tokko dhiheessii kaasi.","በቀን ብርሃን አንድ ቅጠል በቅርብ ያንሱ።")}</p>
                <div>
                  {choosePhoto}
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
              {uploadError === "leaf-detail" ? (
                <p role="alert" className="rounded-xl bg-amber-50 p-4 font-medium text-amber-950">
                  {tr(
                    "We need more leaf detail. Take a close photo of one leaf in daylight. Avoid maps, drawings and screenshots.",
                    "Baalli sirriitti hin mul’atu. Ifa guyyaatiin baala tokko dhiheessii suuraa kaasi. Kaartaa, fakkii ykn suuraa iskiriinii hin ergin.",
                    "ቅጠሉ በግልጽ አይታይም። በቀን ብርሃን አንድ ቅጠል በቅርብ ያንሱ። ካርታ፣ ስዕል ወይም የስክሪን ምስል አይላኩ።",
                  )}
                </p>
              ) : uploadError === "permission-timeout" ? (
                <aside role="alert" className="rounded-2xl border border-amber-200 bg-amber-50 p-4 leading-relaxed text-amber-950">
                  <strong>{tr("The camera didn’t open.", "Kaameraan hin banamne.", "ካሜራው አልተከፈተም።")}</strong>
                  <p>{tr("Tap Choose photo to use a saved picture. To take a new one, open this page in Chrome or Safari and allow camera access.",
                    "Suuraa bilbila kee keessa jiru fayyadamuuf Suuraa filadhu tuqi. Suuraa haaraa kaasuuf fuula kana Chrome ykn Safari keessatti baniitii kaameraaf hayyama kenni.",
                    "የተቀመጠ ፎቶ ለመጠቀም ፎቶ ይምረጡን ይጫኑ። አዲስ ፎቶ ለማንሳት ይህን ገጽ በChrome ወይም Safari ይክፈቱና ካሜራውን ይፍቀዱ።")}</p>
                </aside>
              ) : uploadError === "permission" ? (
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
                      <div className="text-sm text-gray-700">{copy(s.symptoms)}</div>
                    </div>
                  </button>
                ))}
              </div>
            </div>

            </details>
            </>}
            <details>
              <summary className="flex items-center gap-2 text-sm font-semibold">{copy("Add location (optional)")} · {copy(selectedRegion) || "+"}</summary>
            {/* Cascading Region & Zone Selector (All Ethiopia) */}
            <div className="grid sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-gray-700">{copy("Region")}</label>
                <select aria-label={copy("Region")}
                  value={selectedRegion}
                  onChange={(e) => { clearResult(); setZones([]); setSelectedZone(""); setSelectedRegion(e.target.value); }}
                  className="w-full bg-[#f7faf7] border border-[#ceded4] rounded-xl px-3.5 py-2.5 text-xs font-medium text-gray-900 focus:outline-none focus:border-[#2D6A4F]"
                >
                  <option value="">{copy("Choose a region")}</option>
                  {regions.map((r) => (
                    <option key={r.id} value={r.name}>
                      {copy(r.name)}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-bold text-gray-700">{copy("Zone")}</label>
                <select aria-label={copy("Zone")} disabled={!selectedRegion || !zones.length}
                  value={selectedZone}
                  onChange={(e) => { clearResult(); setSelectedZone(e.target.value); }}
                  className="w-full bg-[#f7faf7] border border-[#ceded4] rounded-xl px-3.5 py-2.5 text-xs font-medium text-gray-900 focus:outline-none focus:border-[#2D6A4F]"
                >
                  <option value="">{copy("No zone selected")}</option>
                  {zones.map((z) => (
                    <option key={z.id} value={z.name}>
                      {copy(z.name)}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            </details>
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
              <p className="text-sm text-gray-600">{copy("Google Gemini may check your photo and crop name. Keep faces and personal details out of the photo.")}</p>
              <label className="flex gap-2 rounded-xl border border-[#dbe4da] bg-[#f1f7ef] p-3 text-sm text-gray-800">
                <input type="checkbox" className="mt-1 accent-[#2D6A4F]" checked={reviewEnabled} onChange={e=>setReviewEnabled(e.target.checked)}/>
                <span><strong>{copy("Allow private review if the answer is unclear.")}</strong>
                  <span className="mt-1 block">{copy("An administrator can see your photo, notes and location. We remove the photo and notes after review or expiry cleanup after 30 days.")}</span>
                </span>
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
              disabled={analyzing || !selectedCrop || (photoMode ? !isCustomPhoto : !observedSymptoms.trim())}
              className="w-full flex items-center justify-center gap-2 bg-[#2D6A4F] hover:bg-[#1B4332] text-white font-bold py-3.5 rounded-2xl text-sm transition-all shadow-md shadow-[#2D6A4F]/20 active:scale-[0.99] disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {analyzing ? (
                <>
                  <RefreshCw className="h-4 w-4 animate-spin" />
                  <span role="status">{copy("Checking crop…")}</span>
                </>
              ) : (
                <>
                  <Sparkles className="h-4 w-4" />
                  <span>{photoMode ? tr("Analyze photo","Suuraa sakatta’i","ፎቶ ይተንትኑ") : tr("Check symptoms","Mallattoolee sakatta’i","ምልክቶችን ይፈትሹ")}</span>
                </>
              )}
            </button>}
            {analyzing && slowCheck && <p role="status" className="rounded-xl bg-[#f4f9ef] p-3 text-base text-[#193f2e]">
              {tr("Still checking. Keep this page open. You only need to send once.",
                "Amma iyyuu sakatta’aa jirra. Fuula kana hin cufin. Yeroo tokko erguun ga’a.",
                "አሁንም እየተመረመረ ነው። ይህን ገጽ አይዝጉ። አንድ ጊዜ መላክ በቂ ነው።")}
            </p>}
          </fieldset>
        </div>

        {/* Right Column (5 cols): AI Diagnostic Result */}
        <div ref={resultRef} tabIndex={-1} aria-label={copy("Crop assessment")} className="min-w-0 lg:col-span-5 space-y-6 scroll-mt-20">
          {currentReview && <ReviewSubmitted key={currentReview.id} review={currentReview}/>}
          {diagnosisResult ? (
            <div className="bg-white rounded-3xl shadow-md border border-[#E5DFD3] p-6 sm:p-7 space-y-5 animate-fade-in">
              
              <p className="text-sm font-semibold text-[#306044]">{copy(diagnosisResult.crop)} · {copy(diagnosisResult.method === "image" ? "Photo analysis" : "Symptom reference")}{selectedRegion ? " · " + [copy(selectedZone), copy(selectedRegion)].filter(Boolean).join(", ") : ""}</p>
              <h3 className="text-xl font-bold text-[#143e31]">
                {diagnosisResult.status === "healthy" ? copy(photoMode ? "No visible disease signs" : "No signs reported") :
                  <>{copy("Possible cause")} · {possibleCause(diagnosisResult.crop, diagnosisResult.diseaseName)}</>}
              </h3>

              <CropCheckSummary result={diagnosisResult} />

              <details className="space-y-4 rounded-xl border border-emerald-100 p-3">
                <summary className="min-h-9 cursor-pointer text-sm font-semibold">
                  {tr("Details for a farm adviser", "Odeeffannoo ogeessa qonnaaf", "ለእርሻ ባለሙያ ዝርዝር መረጃ")}
                </summary>
                  <p className="text-xs text-gray-500 italic">
                    {maizeLookalikes(diagnosisResult.crop, diagnosisResult.diseaseName, language) &&
                      <span className="block not-italic">{tr("First estimate", "Tilmaama jalqabaa", "የመጀመሪያ ግምት")} · {localize(diagnosisResult.diseaseName)}</span>}
                    {diagnosisResult.scientificName === "N/A" ? "—" : diagnosisResult.scientificName}
                    {diagnosisResult.sourceAuthority === "PlantVillage MobileNetV2" && (
                      <span className="block not-italic">{copy("Maize screening model")} · MobileNetV2</span>
                    )}
                  </p>
                <p className="text-sm">{copy("A single photo or description cannot confirm a disease. This check does not measure severity.")}</p>
              </details>
            </div>
          ) : currentReview ? null : (
            <section className="vision-guide">
              <div className="guide-image"><NextImage fill sizes="(max-width: 1024px) 100vw, 36vw" src={!selectedCrop || selectedCrop === "Maize" ? "/images/ethiopian_farmer_terrace.jpg" : `/images/crops/${selectedCrop.toLowerCase()}.jpg`} alt=""/>{selectedCrop && <span className={styles.tag}><Leaf size={16}/>{copy(selectedCrop)}</span>}</div>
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

      <DiagnosisReviews key={latestReview?.id ?? "initial"} latest={latestReview}/>

      {historyError && <p role="alert">{copy("Could not load recent checks.")}</p>}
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
                    {item.status === "healthy" ? copy("No signs reported") : copy("Possible cause") + " · " + possibleCause(item.crop, item.diseaseName || item.diseaseIdentified || "Diagnostic Scan")}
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
