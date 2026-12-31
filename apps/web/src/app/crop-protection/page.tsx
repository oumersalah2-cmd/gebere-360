"use client";
import { useCopy } from "@/lib/use-copy";
import { useState, useEffect, useCallback, useRef } from "react";
import Link from "next/link";
import {
  ShieldAlert,
  Search,
  Filter,
  AlertTriangle,
  CheckCircle2,
  PhoneCall,
  MapPin,
  Sparkles,
  X,
  Eye,
  Store,
} from "lucide-react";
import { useSession } from "@/lib/use-session";
import { apiClient } from "@/lib/api-client";
import {
  CropProtectionProduct,
  CropProtectionListing,
} from "@gebere/shared";
import { useApp } from "@/context/AppContext";
import { Language, translations } from "@/lib/i18n";

// Helper to provide natural localized product information in Afaan Oromoo, Amharic, and English
function getLocalizedProductInfo(p: CropProtectionProduct, lang: Language) {
  if (lang === "om") {
    switch (p.id) {
      case "prod-copper-oxychloride":
        return {
          tradeName: "Koppar Oksiikilooraayidii 50% WP",
          brandName: "Cobox 50 WP / Koppar Qonnaa",
          targetPests: [
            "Dhibee Firiilee Bunaa (CBD - Colletotrichum kahawae)",
            "Waagii Baala Bunaa (CLR - Hemileia vastatrix)",
            "Dhibee Baakteeriyaa fi Bulaayitii",
          ],


        };
      case "prod-tilt-propiconazole":
        return {
          tradeName: "Piroopikonaazoolii 250 EC (Tilt 250)",
          brandName: "Tilt 250 EC / Agro-Propico",
          targetPests: [
            "Waagii Qamadii Boraatii/Dilbii (Stripe Rust)",
            "Waagii Hundee Qamadii (Ug99 Lineage)",
            "Dhibee Baala Garbuu (Net Blotch)",
            "Iskaldii Garbuu (Scald)",
          ],


        };
      case "prod-24d-amine-720":
        return {
          tradeName: "2,4-D Amiin 720 SL (Farra Aramaa)",
          brandName: "Weedone / 2,4-D Suupparii",
          targetPests: [
            "Aramaa baala bal’aa (Mech/Guzootiyaa, Qobboo, Raafuu boqqolloo, Amaranthus)",
          ],


        };
      case "prod-mancozeb-80wp":
        return {
          tradeName: "Mankoozebii 80% WP (Diiteen M-45)",
          brandName: "Dithane M-45 / Agro-Mancozeb",
          targetPests: [
            "Waagii Xaafii (Uromyces eragrostidis)",
            "Waagii Baala Garbuu",
            "Dhibee Bulaayitii Baalaa",
          ],


        };
      case "prod-cruiser-seed-protectant":
        return {
          tradeName: "Kiruuzar Pilaas 312.5 FS (Qoricha Sanyii)",
          brandName: "Cruiser Plus Seed Dressing",
          targetPests: [
            "Tisiisa sanyii Xaafii (Shoot fly)",
            "Dhibee buutii sanyii Qamadii fi Garbuu (Smuts)",
            "Dhibee biqiltuu daangoo fi Pythium",
          ],


        };
      case "prod-trichoderma-viride":
        return {
          tradeName: "Tiraayikoodarmaa Viriidii 1% WP (To’annoo Uumamaa)",
          brandName: "Bio-Cure-F / Eko-Faangayii",
          targetPests: [
            "Tortora hidda Bunaa (Root Rot)",
            "Dhibee daangoo biqiltuu bunaa",
            "Dhibee fangaasii biyyee fi midhaanii",
          ],


        };
      case "prod-decis-deltamethrin":
        return {
          tradeName: "Deltameetiriin 25 g/L EC (Decis 2.5)",
          brandName: "Decis 2.5 EC / Agro-Delta",
          targetPests: [
            "Hawaanisa qamadii (Armyworm)",
            "Ilbiisa baala bunaa (Leaf Miner)",
            "Bollworm fi Aafidii midhaanii",
          ],


        };
      case "prod-pallas-pyroxsulam":
        return {
          tradeName: "Paallaas 45 OD (Farra Aramaa Qamadii)",
          brandName: "Pallas 45 OD Wheat Herbicide",
          targetPests: [
            "Sinbila qamadii (Wild Oats - Avena fatua)",
            "Aramaa saardoo (Ryegrass)",
            "Aramaa baala bal’aa qamadii keessaa",
          ],


        };
    }
  } else if (lang === "am") {
    switch (p.id) {
      case "prod-copper-oxychloride":
        return {
          tradeName: "ኮፐር ኦክሲክሎራይድ 50% WP",
          brandName: "ኮቦክስ 50 WP / አግሮ-ኮፐር",
          targetPests: [
            "የቡና ፍሬ በሽታ (ቦረንቲ / Colletotrichum kahawae)",
            "የቡና ቅጠል ዝገት (CLR / Hemileia vastatrix)",
            "የባክቴሪያ ቅርፊት በሽታ",
          ],


        };
      case "prod-tilt-propiconazole":
        return {
          tradeName: "ፕሮፒኮናዞል 250 EC (ቲልት 250)",
          brandName: "Tilt 250 EC / አግሮ-ፕሮፒኮ",
          targetPests: [
            "የስንዴ ቢጫ ዝገት (Stripe Rust)",
            "የስንዴ ግንድ ዝገት (Ug99 ዝርያ)",
            "የገብስ ቅጠል ጥቁረት (Net Blotch)",
            "የገብስ ስካልድ በሽታ",
          ],


        };
      case "prod-24d-amine-720":
        return {
          tradeName: "2,4-D አሚን 720 SL (የአረም ማጥፊያ)",
          brandName: "ዊዶን / 2,4-D ሱፐር",
          targetPests: [
            "ሰፋፊ ቅጠል ያላቸው አረሞች (መጭ፣ ኮመሊና፣ አለብላቢት፣ አሜከላ)",
          ],


        };
      case "prod-mancozeb-80wp":
        return {
          tradeName: "ማንኮዜብ 80% WP (ዳይታይን M-45)",
          brandName: "Dithane M-45 / አግሮ-ማንኮዜብ",
          targetPests: [
            "የጤፍ ዝገት በሽታ (Uromyces eragrostidis)",
            "የገብስ ቅጠል ዝገት",
            "የቅጠል ብላይት በሽታዎች",
          ],


        };
      case "prod-cruiser-seed-protectant":
        return {
          tradeName: "ክሩዘር ፕላስ 312.5 FS (የዘር ማከሚያ)",
          brandName: "Cruiser Plus Seed Dressing",
          targetPests: [
            "የጤፍ ቡቃያ ዝንብ (Shoot fly)",
            "የስንዴና ገብስ የዘር ላይ ጥቁረት (Smut)",
            "የስንዴ ቡቃያ መበስበስ",
          ],


        };
      case "prod-trichoderma-viride":
        return {
          tradeName: "ትራይኮደርማ ቪሪዲ 1% WP (ባዮ-ቁጥጥር)",
          brandName: "Bio-Cure-F / ባዮ-ፈንገስ ጋርድ",
          targetPests: [
            "የቡና ችግኝ ሥር መበስበስ (Root Rot)",
            "የችግኝ መድረቅ በሽታ",
            "የአፈር ውስጥ ፈንገሶች",
          ],


        };
      case "prod-decis-deltamethrin":
        return {
          tradeName: "ዴልታሜትሪን 25 g/L EC (ዴሲስ 2.5)",
          brandName: "Decis 2.5 EC / አግሮ-ዴልታ",
          targetPests: [
            "የስንዴ አሜሪካን ትል (Armyworm)",
            "የቡና ቅጠል ቆርጣጭ ነፍሳት",
            "የስንዴ አፊዶች እና ግንዶች ቆርጣጭ",
          ],


        };
      case "prod-pallas-pyroxsulam":
        return {
          tradeName: "ፓላስ 45 OD (የስንዴ አረም ማጥፊያ)",
          brandName: "Pallas 45 OD Wheat Herbicide",
          targetPests: [
            "የስንዴ አጃ (Wild Oats - Avena fatua)",
            "የስንዴ ጎመንዘር እና ሰፋፊ አረሞች",
          ],


        };
    }
  }

  return {
    tradeName: p.tradeName,
    brandName: p.brandName || "",
    targetPests: p.targetPests,


  };
}

export default function CropProtectionPage() {
  const copy = useCopy();
  const signedIn = useSession();
  const { language, addNotification } = useApp();
  const t = translations[language] || translations.en;

  // State
  const [products, setProducts] = useState<CropProtectionProduct[]>([]);
  const [listings, setListings] = useState<CropProtectionListing[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Filters
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCrop, setSelectedCrop] = useState<string>("all");
  const [selectedCategory, setSelectedCategory] = useState<string>("all");
  const [selectedZone, setSelectedZone] = useState<string>("all");

  // Modals
  const [selectedProduct, setSelectedProduct] = useState<CropProtectionProduct | null>(null);
  const [showAddListingModal, setShowAddListingModal] = useState(false);

  // Add Listing Form State
  const [newListingProductId, setNewListingProductId] = useState("");
  const [newListingSupplierName, setNewListingSupplierName] = useState("");
  const [newListingStoreName, setNewListingStoreName] = useState("");
  const [newListingPackageSize, setNewListingPackageSize] = useState("");
  const [newListingPrice, setNewListingPrice] = useState<number>(0);
  const [newListingZone, setNewListingZone] = useState("");
  const [newListingWoreda, setNewListingWoreda] = useState("");
  const [newListingPhone, setNewListingPhone] = useState("+251 ");
  const [newListingSubmitting, setNewListingSubmitting] = useState(false);
  const [newListingSuccess, setNewListingSuccess] = useState(false);
  const [newListingError, setNewListingError] = useState<string | null>(null);

  // Available Oromia Zones
  const OROMIA_ZONES = [
    t.allZones,
    "East Shewa",
    "Bale",
    "Jimma",
    "Arsi",
    "West Shewa",
    "Southwest Shewa",
    "West Guji",
    "Ilu Aba Bor",
  ];

  // Priority Crops localized
  const PRIORITY_CROPS = [
    { id: "all", label: t.crops.all, badge: language === "om" ? "Hunda" : language === "am" ? "ሁሉም" : "All" },
    { id: "Coffee", label: t.crops.Coffee, badge: language === "om" ? "Buna" : language === "am" ? "ቡና" : "Coffee" },
    { id: "Teff", label: t.crops.Teff, badge: language === "om" ? "Xaafii" : language === "am" ? "ጤፍ" : "Teff" },
    { id: "Wheat", label: t.crops.Wheat, badge: language === "om" ? "Qamadii" : language === "am" ? "ስንዴ" : "Wheat" },
    { id: "Barley", label: t.crops.Barley, badge: language === "om" ? "Garbuu" : language === "am" ? "ገብስ" : "Barley" },
  ];

  const CATEGORIES: { id: string; label: string }[] = [
    { id: "all", label: t.categories.all },
    { id: "fungicide", label: t.categories.fungicide },
    { id: "insecticide", label: t.categories.insecticide },
    { id: "herbicide", label: t.categories.herbicide },
    { id: "seed_treatment", label: t.categories.seed_treatment },
    { id: "biological_control", label: t.categories.biological_control },
  ];

  const currentLoad = useRef(0);
  const loadData = useCallback(async () => {
    const request = ++currentLoad.current;
    setLoading(true);
    setError(null);
    try {
      const [prodRes, listRes] = await Promise.all([
        apiClient.getCropProtectionProducts({
          crop: selectedCrop !== "all" ? selectedCrop : undefined,
          category: selectedCategory !== "all" ? selectedCategory : undefined,
          query: searchQuery || undefined,
        }),
        apiClient.getCropProtectionListings({
          zone: selectedZone !== "all" && selectedZone !== t.allZones ? selectedZone : undefined,
        }),
      ]);

      if (request !== currentLoad.current) return;
      setProducts(prodRes.products);
      setListings(listRes);
    } catch (err: unknown) {
      if (request !== currentLoad.current) return;
      setProducts([]);
      setListings([]);
      console.error("Failed to load crop protection data:", err);
      setError(
        language === "om"
          ? "Odeeffannoo argachuu hin dandeenye. Intarneetii kee ilaali."
          : language === "am"
          ? "የመድኃኒት መረጃ ቋቱን ማግኘት አልተቻለም። እባክዎ የበይነመረብ ግንኙነትዎን ያረጋግጡ።"
          : "Unable to connect to the agricultural database. Please check your connection."
      );
    } finally {
      if (request === currentLoad.current) setLoading(false);
    }
  }, [selectedCrop, selectedCategory, searchQuery, selectedZone, t.allZones, language]);

  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (active) void loadData();
    });
    return () => {
      active = false;
    };
  }, [loadData]);

  // Handle Search Input
  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    loadData();
  };

  // Submit New Listing
  const handleCreateListing = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newListingProductId) {
      setNewListingError(t.selectProductLabel);
      return;
    }

    if (!/^(?:\+251|0)[79]\d{8}$/.test(newListingPhone.replace(/[ ()-]/g, ""))) {
      setNewListingError("No valid phone number");
      return;
    }
    setNewListingSubmitting(true);
    setNewListingError(null);

    try {
      const res = await apiClient.createCropProtectionListing({
        productId: newListingProductId,
        supplierName: newListingSupplierName,
        storeName: newListingStoreName,
        packageSize: newListingPackageSize,
        priceAmount: Number(newListingPrice),
        region: "Oromia",
        zone: newListingZone,
        woreda: newListingWoreda,
        contactPhone: newListingPhone,
        inStock: true,
      });

      if (res.success) {
        setNewListingSuccess(true);
        addNotification({
          title: language === "om" ? "Galteen gabaaf dhiyaate" : language === "am" ? "ምርቱ ለገበያ ቀርቧል" : "Input Listing Published",
          message: `${newListingPackageSize} @ ${newListingPrice} ETB`,
          type: "marketplace",
        });
        loadData();
        setTimeout(() => {
          setNewListingSuccess(false);
          setShowAddListingModal(false);
        }, 1800);
      } else {
        setNewListingError(res.error || "Failed to create listing.");
      }
    } catch (err: unknown) {
      setNewListingError(err instanceof Error ? err.message : "Error submitting listing.");
    } finally {
      setNewListingSubmitting(false);
    }
  };

  // Helper for Category Color
  const getCategoryBadgeClass = (category: string) => {
    switch (category) {
      case "fungicide":
        return "bg-blue-100 text-blue-800 border-blue-200";
      case "insecticide":
        return "bg-purple-100 text-purple-800 border-purple-200";
      case "herbicide":
        return "bg-amber-100 text-amber-800 border-amber-200";
      case "seed_treatment":
        return "bg-orange-100 text-orange-800 border-orange-200";
      case "biological_control":
        return "bg-emerald-100 text-emerald-800 border-emerald-200";
      default:
        return "bg-gray-100 text-gray-800 border-gray-200";
    }
  };

  return (
    <div className="max-w-7xl mx-auto space-y-8 pb-16">
      <div className="rounded-3xl bg-[#103e32] p-6 text-white sm:p-8">
        <div className="relative z-10 max-w-3xl space-y-4">
          <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-white leading-tight">
            {copy(t.title)}
          </h1>
          <p className="text-emerald-100/95 text-sm sm:text-base leading-relaxed">
            {copy(t.subtitle)}
          </p>
          <div className="text-xs text-emerald-200/80 font-medium italic">
            {copy("Check prices and availability directly with the seller.")}
          </div>

          <div className="pt-2 flex flex-wrap items-center gap-3">
            <Link
              href="/gebere-vision-ai"
              className="inline-flex items-center gap-2 bg-white text-[#1B4332] hover:bg-emerald-50 px-4 py-2.5 rounded-xl font-bold text-xs transition-all shadow-md"
            >
              <Sparkles className="h-4 w-4 text-[#2D6A4F]" />
              <span>{t.aiDiagnoseBtn}</span>
            </Link>

            {products.length > 0 && (signedIn ? <button
              onClick={() => setShowAddListingModal(true)}
              className="inline-flex items-center gap-2 bg-white/10 hover:bg-white/20 text-white border border-white/20 px-4 py-2.5 rounded-xl font-semibold text-xs transition-all"
            >
              <Store className="h-4 w-4" />
              <span>{copy("List a product")}</span>
            </button> : <Link href="/auth/login?next=crop-protection" className="inline-flex min-h-12 items-center rounded-xl border px-4 text-sm font-bold text-white">
              {copy("Sign in to list a product")}
            </Link>)}
          </div>
        </div>
      </div>

      <div className="flex gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-amber-950">
        <ShieldAlert className="shrink-0" aria-hidden="true"/>
        <p>{copy("This is a catalogue only. Gebere has not verified sellers or product registration. Ask a farm adviser before buying or spraying.")}</p>
      </div>

      {/* 3. Search and Filtering Bar */}
      <div className="bg-white rounded-3xl p-5 border border-[#E5DFD3] shadow-sm space-y-4">
        {/* Search Input */}
        <form onSubmit={handleSearch} className="flex gap-2">
          <div className="relative flex-1">
            <Search className="h-4 w-4 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder={t.searchPlaceholder}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full bg-[#FAF7F2] border border-[#E5DFD3] rounded-2xl pl-10 pr-4 py-2.5 text-xs text-gray-900 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-[#2D6A4F]"
            />
          </div>
          <button
            type="submit"
            className="bg-[#2D6A4F] hover:bg-[#1B4332] text-white px-5 py-2.5 rounded-2xl text-xs font-bold transition-all shadow-sm flex items-center gap-1.5"
          >
            <Filter className="h-3.5 w-3.5" />
            <span>{t.searchBtn}</span>
          </button>
        </form>

        {/* Priority Crops Pills */}
        <div className="space-y-1.5">
          <span className="text-[11px] font-bold text-gray-500 uppercase tracking-wider">
            {t.filterByCrop}
          </span>
          <div className="flex flex-wrap gap-2">
            {PRIORITY_CROPS.map((crop) => {
              const active = selectedCrop === crop.id;
              return (
                <button
                  key={crop.id}
                  onClick={() => setSelectedCrop(crop.id)}
                  className={`px-3.5 py-1.5 rounded-xl text-xs font-medium transition-all ${
                    active
                      ? "bg-[#1B4332] text-white shadow-sm font-bold"
                      : "bg-[#F5F0E8] text-gray-700 hover:bg-[#EAE4D9]"
                  }`}
                >
                  {copy(crop.label)}
                </button>
              );
            })}
          </div>
        </div>

        {/* Category Tabs & Zone Dropdown */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2 border-t border-gray-100">
          <div className="flex flex-wrap gap-1.5">
            {CATEGORIES.map((cat) => {
              const active = selectedCategory === cat.id;
              return (
                <button
                  key={cat.id}
                  onClick={() => setSelectedCategory(cat.id)}
                  className={`px-3 py-1 rounded-lg text-xs font-medium transition-all ${
                    active
                      ? "bg-[#2D6A4F] text-white font-semibold"
                      : "text-gray-600 hover:bg-gray-100"
                  }`}
                >
                  {copy(cat.label)}
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-2 self-start sm:self-auto">
            <MapPin className="h-3.5 w-3.5 text-gray-400" />
            <select
              value={selectedZone}
              onChange={(e) => setSelectedZone(e.target.value)}
              className="bg-[#FAF7F2] border border-[#E5DFD3] rounded-xl px-3 py-1.5 text-xs text-gray-800 font-medium focus:outline-none focus:ring-1 focus:ring-[#2D6A4F]"
            >
              {OROMIA_ZONES.map((zone) => (
                <option key={zone} value={zone === t.allZones ? "all" : zone}>
                  {zone}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* 4. Products Grid */}
      {loading ? (
        <div className="py-24 text-center space-y-3">
          <div className="animate-spin h-8 w-8 border-4 border-[#2D6A4F] border-t-transparent rounded-full mx-auto"></div>
          <p className="text-xs text-gray-500 font-medium">{t.loadingText}</p>
        </div>
      ) : error ? (
        <div className="bg-red-50 border border-red-200 rounded-3xl p-6 text-center space-y-3">
          <AlertTriangle className="h-8 w-8 text-red-600 mx-auto" />
          <h3 className="text-sm font-bold text-red-900">{copy(error)}</h3>
          <button
            onClick={loadData}
            className="bg-red-600 hover:bg-red-700 text-white px-4 py-2 rounded-xl text-xs font-bold transition-all"
          >
            {copy("Retry Connection")}
          </button>
        </div>
      ) : products.length === 0 ? (
        <div className="bg-white rounded-3xl p-12 text-center border border-[#E5DFD3] space-y-4">
          <div className="h-14 w-14 rounded-full bg-amber-50 text-amber-600 flex items-center justify-center mx-auto">
            <Search className="h-7 w-7" />
          </div>
          <h3 className="text-base font-bold text-gray-900">{t.noProductsMatch}</h3>
          <p className="text-xs text-gray-500 max-w-md mx-auto">
            {t.noProductsAdvice}
          </p>
          <button
            onClick={() => {
              setSearchQuery("");
              setSelectedCrop("all");
              setSelectedCategory("all");
              setSelectedZone("all");
            }}
            className="bg-[#2D6A4F] text-white px-4 py-2 rounded-xl text-xs font-semibold"
          >
            {t.resetFiltersBtn}
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {products.map((product) => {
            const locInfo = getLocalizedProductInfo(product, language);
            const categoryLabel =
              t.categories[product.category as keyof typeof t.categories] || product.category;

            return (
              <div
                key={product.id}
                className="bg-white rounded-3xl border border-[#E5DFD3] hover:border-emerald-300 shadow-sm hover:shadow-md transition-all flex flex-col justify-between overflow-hidden group"
              >
                <div className="p-5 space-y-3.5">
                  {/* Category and Registration Badge */}
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold border uppercase tracking-wider ${getCategoryBadgeClass(
                        product.category
                      )}`}
                    >
                      {categoryLabel}
                    </span>

                    <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-emerald-800 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full font-mono">
                      <span>{product.registrationNumber}</span>
                    </span>
                  </div>

                  {/* Trade Name & Active Ingredient */}
                  <div>
                    <h3 className="text-base font-bold text-[#1A1A2E] group-hover:text-[#2D6A4F] transition-colors leading-snug">
                      {locInfo.tradeName}
                    </h3>
                    {product.tradeName !== locInfo.tradeName && (
                      <div className="text-[11px] text-gray-500 font-medium">
                        {copy("Label:")} {product.tradeName}
                      </div>
                    )}
                    <div className="mt-1 text-xs text-gray-700 font-mono bg-gray-50 px-2.5 py-1 rounded-lg border border-gray-100">
                      🧪 {product.activeIngredient}
                    </div>
                  </div>

                  {/* Supported Crops */}
                  <div className="space-y-1">
                    <span className="text-[10px] uppercase font-bold text-gray-400 tracking-wider">
                      {t.approvedCrops}
                    </span>
                    <div className="flex flex-wrap gap-1">
                      {product.supportedCrops.map((c) => {
                        const cropLabel =
                          t.crops[c as keyof typeof t.crops] || c;
                        return (
                          <span
                            key={c}
                            className="text-[11px] font-semibold bg-[#F5F0E8] text-gray-700 px-2 py-0.5 rounded-md border border-[#E5DFD3]"
                          >
                            {cropLabel}
                          </span>
                        );
                      })}
                    </div>
                  </div>

                  {/* Target Pests Preview */}
                  <div className="space-y-1">
                    <span className="text-[10px] uppercase font-bold text-gray-400 tracking-wider">
                      {t.targetPests}
                    </span>
                    <div className="text-xs text-gray-600 line-clamp-2 leading-relaxed">
                      {locInfo.targetPests.join(" • ")}
                    </div>
                  </div>

               </div>

                {/* Card Footer: Pricing and Action */}
                <div className="bg-[#FAF7F2] px-5 py-3.5 border-t border-[#E5DFD3] flex items-center justify-between gap-2">
                  <div>
                    {product.minPriceAmount ? (
                      <div>
                        <div className="text-xs text-gray-500 font-medium">{t.localOffersFrom}</div>
                        <div className="text-sm font-bold text-[#1B4332]">
                          {product.minPriceAmount.toLocaleString()} {copy("ETB")}
                        </div>
                      </div>
                    ) : (
                      <div className="text-[11px] text-gray-400 italic">{t.dealersOnRequest}</div>
                    )}
                  </div>

                  <button
                    onClick={() => setSelectedProduct(product)}
                    className="inline-flex items-center gap-1.5 bg-[#2D6A4F] hover:bg-[#1B4332] text-white px-3.5 py-2 rounded-xl text-xs font-bold transition-all shadow-sm"
                  >
                    <Eye className="h-3.5 w-3.5" />
                    <span>{t.viewLabelBtn}</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* 5. Integrated Pest Management (IPM) Educational Guidance Box */}
      <div className="bg-emerald-50/70 border border-emerald-200 rounded-3xl p-6 sm:p-8 space-y-4">
        <div className="flex items-center gap-2.5 text-[#1B4332]">
          <ShieldAlert className="h-6 w-6 text-emerald-700 flex-shrink-0" />
          <h3 className="text-base sm:text-lg font-bold">
            {t.ipmTitle}
          </h3>
        </div>

        <p className="text-xs sm:text-sm text-emerald-900/90 leading-relaxed">
          {t.ipmBody}
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 text-xs font-medium text-emerald-900">
          <div className="bg-white/80 p-3 rounded-xl border border-emerald-100 flex items-start gap-2">
            <CheckCircle2 className="h-4 w-4 text-emerald-600 flex-shrink-0 mt-0.5" />
            <span>{t.ipmRule1}</span>
          </div>
          <div className="bg-white/80 p-3 rounded-xl border border-emerald-100 flex items-start gap-2">
            <CheckCircle2 className="h-4 w-4 text-emerald-600 flex-shrink-0 mt-0.5" />
            <span>{t.ipmRule2}</span>
          </div>
          <div className="bg-white/80 p-3 rounded-xl border border-emerald-100 flex items-start gap-2">
            <CheckCircle2 className="h-4 w-4 text-emerald-600 flex-shrink-0 mt-0.5" />
            <span>{t.ipmRule3}</span>
          </div>
        </div>
      </div>

      {/* 6. Product Detail Drawer / Modal */}
      {selectedProduct && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm overflow-y-auto">
          <div className="bg-white rounded-3xl max-w-3xl w-full max-h-[90vh] overflow-y-auto border border-[#E5DFD3] shadow-2xl space-y-6 p-6 sm:p-8">
            {/* Header */}
            <div className="flex items-start justify-between border-b border-gray-100 pb-4">
              <div>
                <div className="flex items-center gap-2 mb-1">
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold border uppercase tracking-wider ${getCategoryBadgeClass(
                      selectedProduct.category
                    )}`}
                  >
                    {t.categories[selectedProduct.category as keyof typeof t.categories] ||
                      selectedProduct.category}
                  </span>
                  <span className="text-xs font-semibold text-emerald-800 bg-emerald-50 px-2 py-0.5 rounded-md border border-emerald-200 font-mono">
                    {copy("Reg:")} {selectedProduct.registrationNumber}
                  </span>
                </div>
                <h2 className="text-2xl font-bold text-gray-900">
                  {getLocalizedProductInfo(selectedProduct, language).tradeName}
                </h2>
                <p className="text-xs text-gray-500 font-medium">
                  {selectedProduct.brandName} {copy("• Formulation:")} {selectedProduct.formulation}
                </p>
              </div>

              <button
                onClick={() => setSelectedProduct(null)}
                className="p-2 rounded-full hover:bg-gray-100 text-gray-400 hover:text-gray-700 transition-colors"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <p className="rounded-xl bg-amber-50 p-4 text-amber-950">{copy("Check the current label with a farm adviser. Never choose a spray from a photo alone.")}</p>

            {/* Supplier contact is initiated by the farmer. */}
            <div className="space-y-3 pt-2 border-t border-gray-100">
              <div className="flex items-center justify-between">
                <h4 className="text-sm font-bold text-gray-900 uppercase tracking-wider">
                  {copy("Seller listings")}
                </h4>
                <span className="text-xs text-gray-500 font-medium">
                  {listings.filter((l) => l.productId === selectedProduct.id).length} {t.offersAvailable}
                </span>
              </div>

              <div className="space-y-2.5">
                {listings
                  .filter((l) => l.productId === selectedProduct.id)
                  .map((dealerOffer) => (
                    <div
                      key={dealerOffer.id}
                      className="bg-white p-3.5 rounded-2xl border border-[#E5DFD3] hover:border-emerald-300 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-xs"
                    >
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-bold text-gray-900">
                            {dealerOffer.supplierName}
                          </span>
                        </div>
                        <div className="text-[11px] text-gray-500 flex items-center gap-2">
                          <MapPin className="h-3 w-3 text-gray-400" />
                          <span>
                            {dealerOffer.woreda}, {dealerOffer.zone}
                          </span>
                          <span>•</span>
                          <span>{dealerOffer.packageSize}</span>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center justify-between sm:justify-end gap-3 self-stretch sm:self-auto">
                        <div className="text-right">
                          <div className="text-sm font-bold text-[#1B4332]">
                            {dealerOffer.priceAmount.toLocaleString()} {dealerOffer.currency}
                          </div>
                          <div className="text-[10px] text-emerald-700 font-medium">{dealerOffer.inStock ? t.inStock : copy("Out of stock")}</div>
                        </div>

                        {/^(?:\+251|0)[79]\d{8}$/.test(dealerOffer.contactPhone.replace(/[ ()-]/g, "")) ?
                          <a href={`tel:${dealerOffer.contactPhone.replace(/[ ()-]/g, "")}`}
                            className="flex min-h-12 items-center gap-2 rounded-xl bg-[#1B4332] px-3 text-sm font-semibold text-white">
                            <PhoneCall size={18}/>{copy("Call seller")} · {dealerOffer.contactPhone}
                          </a> : <span className="text-sm">{copy("No valid phone number")}</span>}
                      </div>
                    </div>
                  ))}

                {listings.filter((l) => l.productId === selectedProduct.id).length === 0 && (
                  <div className="p-4 bg-gray-50 rounded-2xl border border-gray-100 text-center text-xs text-gray-500">
                    {t.noDealersInZone}
                  </div>
                )}
              </div>
            </div>

            {/* Modal Actions */}
            <div className="pt-2 flex justify-end">
              <button
                onClick={() => setSelectedProduct(null)}
                className="bg-gray-100 hover:bg-gray-200 text-gray-800 font-semibold px-5 py-2.5 rounded-xl text-xs transition-colors"
              >
                {t.closeBtn}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 8. Add Supplier Listing Modal (Agro-Dealer Portal) */}
      {showAddListingModal && signedIn && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
          <div className="bg-white rounded-3xl max-w-lg w-full max-h-[90dvh] overflow-y-auto p-5 sm:p-8 border border-[#E5DFD3] shadow-2xl space-y-4">
            <div className="flex items-start justify-between border-b border-gray-100 pb-3">
              <div>
                <h3 className="text-base font-bold text-gray-900">{copy("List a product")}</h3>
                <p className="text-xs text-gray-500">
                  {copy("Your business name, phone number, zone, woreda and offer will be public.")}
                </p>
              </div>
              <button aria-label={t.cancelBtn}
                onClick={() => setShowAddListingModal(false)}
                className="p-1 rounded-full text-gray-400 hover:text-gray-700"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {newListingSuccess ? (
              <div className="py-8 text-center space-y-2">
                <CheckCircle2 className="h-10 w-10 text-emerald-600 mx-auto" />
                <h4 className="text-sm font-bold text-gray-900">{t.publishSuccessTitle}</h4>
                <p className="text-xs text-gray-500">{t.publishSuccessMsg}</p>
              </div>
            ) : (
              <form onSubmit={handleCreateListing} className="space-y-3.5 text-xs">
                {newListingError && (
                  <div className="bg-red-50 text-red-700 p-2.5 rounded-xl border border-red-200">
                    {copy(newListingError)}
                  </div>
                )}

                <div>
                  <label className="block font-semibold text-gray-700 mb-1">
                    {copy("Choose a product")}
                  </label>
                  <select
                    required
                    value={newListingProductId}
                    onChange={(e) => setNewListingProductId(e.target.value)}
                    className="w-full bg-[#FAF7F2] border border-[#E5DFD3] rounded-xl px-3 py-2 text-xs text-gray-900 focus:outline-none focus:ring-1 focus:ring-[#2D6A4F]"
                  >
                    <option value="">{t.selectProductDefault}</option>
                    {products.map((p) => (
                      <option key={p.id} value={p.id}>
                        {getLocalizedProductInfo(p, language).tradeName} ({p.registrationNumber}) - {t.categories[p.category as keyof typeof t.categories] || p.category}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block font-semibold text-gray-700 mb-1">{t.dealerNameLabel}</label>
                    <input
                      type="text"
                      required
                      value={newListingSupplierName}
                      onChange={(e) => setNewListingSupplierName(e.target.value)}
                      placeholder={copy("e.g. Ada'a Union Ag-Inputs")}
                      className="w-full bg-[#FAF7F2] border border-[#E5DFD3] rounded-xl px-3 py-2 text-xs text-gray-900 focus:outline-none focus:ring-1 focus:ring-[#2D6A4F]"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-gray-700 mb-1">{t.storeNameLabel}</label>
                    <input
                      type="text"
                      value={newListingStoreName}
                      onChange={(e) => setNewListingStoreName(e.target.value)}
                      placeholder={copy("e.g. Central Depot #2")}
                      className="w-full bg-[#FAF7F2] border border-[#E5DFD3] rounded-xl px-3 py-2 text-xs text-gray-900 focus:outline-none focus:ring-1 focus:ring-[#2D6A4F]"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block font-semibold text-gray-700 mb-1">{t.packageSizeLabel}</label>
                    <input
                      type="text"
                      required
                      value={newListingPackageSize}
                      onChange={(e) => setNewListingPackageSize(e.target.value)}
                      placeholder={copy("e.g. 1 Litre bottle or 1 kg pouch")}
                      className="w-full bg-[#FAF7F2] border border-[#E5DFD3] rounded-xl px-3 py-2 text-xs text-gray-900 focus:outline-none focus:ring-1 focus:ring-[#2D6A4F]"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-gray-700 mb-1">{t.priceLabel}</label>
                    <input
                      type="number"
                      required
                      min="1"
                      value={newListingPrice}
                      onChange={(e) => setNewListingPrice(Number(e.target.value))}
                      className="w-full bg-[#FAF7F2] border border-[#E5DFD3] rounded-xl px-3 py-2 text-xs text-gray-900 focus:outline-none focus:ring-1 focus:ring-[#2D6A4F]"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block font-semibold text-gray-700 mb-1">{t.zoneLabel}</label>
                    <select
                      required value={newListingZone}
                      onChange={(e) => setNewListingZone(e.target.value)}
                      className="w-full bg-[#FAF7F2] border border-[#E5DFD3] rounded-xl px-3 py-2 text-xs text-gray-900 focus:outline-none focus:ring-1 focus:ring-[#2D6A4F]"
                    >
                      <option value="">{copy("Choose a zone")}</option>
                      {OROMIA_ZONES.filter((z) => z !== t.allZones).map((z) => (
                        <option key={z} value={z}>
                          {z}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block font-semibold text-gray-700 mb-1">{t.woredaLabel}</label>
                    <input
                      type="text"
                      required
                      value={newListingWoreda}
                      onChange={(e) => setNewListingWoreda(e.target.value)}
                      placeholder={copy("e.g. Bishoftu or Sinana")}
                      className="w-full bg-[#FAF7F2] border border-[#E5DFD3] rounded-xl px-3 py-2 text-xs text-gray-900 focus:outline-none focus:ring-1 focus:ring-[#2D6A4F]"
                    />
                  </div>
                </div>

                <div>
                  <div>
                    <label className="block font-semibold text-gray-700 mb-1">{t.contactPhoneLabel}</label>
                    <input
                      type="tel"
                      required
                      value={newListingPhone}
                      onChange={(e) => setNewListingPhone(e.target.value)}
                      placeholder="+251 91 123 4567"
                      className="w-full bg-[#FAF7F2] border border-[#E5DFD3] rounded-xl px-3 py-2 text-xs text-gray-900 focus:outline-none focus:ring-1 focus:ring-[#2D6A4F]"
                    />
                  </div>
                </div>

                <div className="pt-2 flex gap-2">
                  <button
                    type="button"
                    onClick={() => setShowAddListingModal(false)}
                    className="flex-1 bg-gray-100 hover:bg-gray-200 text-gray-800 font-semibold py-2 rounded-xl text-xs"
                  >
                    {t.cancelBtn}
                  </button>
                  <button
                    type="submit"
                    disabled={newListingSubmitting}
                    className="flex-1 bg-[#2D6A4F] hover:bg-[#1B4332] text-white font-bold py-2 rounded-xl text-xs shadow-sm flex items-center justify-center gap-1.5"
                  >
                    {newListingSubmitting ? t.publishingBtn : t.publishBtn}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
