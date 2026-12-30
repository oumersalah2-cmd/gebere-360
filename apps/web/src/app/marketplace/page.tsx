"use client";
import Link from "next/link";
import { useSession } from "@/lib/use-session";
import { useCopy } from "@/lib/use-copy";
import { useState, useEffect } from "react";
import {
  MarketplaceListing, MarketplaceInquiry,
  CommodityCategory,
  COMMODITY_CATEGORY_LABELS,
  VolumeUnit,
} from "@gebere/shared";
import { apiClient, getAuthToken } from "@/lib/api-client";
import { useApp } from "@/context/AppContext";
import { platformTranslations } from "@/lib/i18n";
import {
  Search,
  Plus,
  MapPin,
  ShieldCheck,
  CheckCircle2,
  Send,
  X,
} from "lucide-react";

export default function MarketplacePage() {
  const copy = useCopy();
  const signedIn = useSession();
  const { language } = useApp();
  const t = platformTranslations[language];
  const [listings, setListings] = useState<MarketplaceListing[]>([]);
  const [search, setSearch] = useState("");
  const [region, setRegion] = useState<string>("All");

  // Create Listing Modal State
  const [isCreating, setIsCreating] = useState(false);
  const [newCommodity, setNewCommodity] = useState("");
  const [newVariety, setNewVariety] = useState("");
  const [newCategory, setNewCategory] = useState<CommodityCategory>("cereals_grains");
  const [newDescription, setNewDescription] = useState("");
  const [newVolume, setNewVolume] = useState("");
  const [newVolumeUnit, setNewVolumeUnit] = useState<VolumeUnit>("Quintals");
  const [newPrice, setNewPrice] = useState("");
  const [newPriceUnit, setNewPriceUnit] = useState<"kg" | "Quintal" | "Metric Ton">("kg");
  const [newRegion, setNewRegion] = useState("Oromia");
  const [newZone, setNewZone] = useState("");
  const [newWoreda, setNewWoreda] = useState("");
  const [newCoop, setNewCoop] = useState("");
  const [newContactPerson, setNewContactPerson] = useState("");
  const [newPhone, setNewPhone] = useState("");
  const [newHarvestYear, setNewHarvestYear] = useState(new Date().getFullYear());
  const [inquiries, setInquiries] = useState<MarketplaceInquiry[]>([]);
  const [sending, setSending] = useState(false);
  const [posting, setPosting] = useState(false);
  const [inquiryError, setInquiryError] = useState("");

  // Inquiry Modal State
  const [inquiryListing, setInquiryListing] = useState<MarketplaceListing | null>(null);
  const [buyerName, setBuyerName] = useState("");
  const [buyerPhone, setBuyerPhone] = useState("");
  const buyerEmail = "";
  const [buyerMessage, setBuyerMessage] = useState("");
  const [buyerOfferPrice, setBuyerOfferPrice] = useState("");
  const [inquirySuccess, setInquirySuccess] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  useEffect(() => {
    async function load() {
      try {
        setListings(await apiClient.getListings());
        if (getAuthToken()) setInquiries(await apiClient.getMarketplaceInquiries());
      } catch (err) {
        setStatusMsg(err instanceof Error ? err.message : "Could not load marketplace records.");
      }
    }
    load();
  }, []);

  const handleCreateListing = async (e: React.FormEvent) => {
    e.preventDefault();
    const vol = parseFloat(newVolume);
    const prc = parseFloat(newPrice);

    if (!newCommodity || isNaN(vol) || vol <= 0 || isNaN(prc) || prc <= 0) {
      setStatusMsg("Please enter valid volume and asking price.");
      return;
    }

    try {
      setPosting(true);
      const created = await apiClient.createListing({
        commodityName: newCommodity,
        variety: newVariety,
        category: newCategory,
        description: newDescription,
        volumeAmount: vol,
        volumeUnit: newVolumeUnit,
        moistureLevel: null,
        askingPriceAmount: prc,
        priceUnit: newPriceUnit,
        currency: "ETB",
        region: newRegion,
        zone: newZone,
        woreda: newWoreda,
        cooperativeName: newCoop,
        contactPerson: newContactPerson,
        contactPhone: newPhone,
        certifications: [],
        status: "active",
        imageUrls: [],
        isVerified: false,
        harvestYear: newHarvestYear,
      });

      if (!created) throw new Error("Listing was not saved. Check your details and sign in.");
      setListings((prev) => [created, ...prev]);
      setNewCommodity("");
      setNewVariety("");
      setNewDescription("");
      setNewVolume("");
      setNewPrice("");
      setSearch("");
      setRegion("All");
      setIsCreating(false);
      setStatusMsg("Harvest lot listed successfully on Gebere 360 Marketplace!");
      setTimeout(() => setStatusMsg(null), 3000);
    } catch (err: unknown) {
      setStatusMsg(err instanceof Error ? err.message : "Failed to create listing.");
    } finally { setPosting(false); }
  };

  const handleSendInquiry = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inquiryListing || !buyerName || !buyerPhone || !buyerMessage) return;

    try {
      setSending(true);
      setInquiryError("");
      await apiClient.submitInquiry(inquiryListing.id, {
        senderName: buyerName,
        senderPhone: buyerPhone,
        senderEmail: buyerEmail || null,
        message: buyerMessage,
        offeredPrice: buyerOfferPrice ? parseFloat(buyerOfferPrice) : null,
      });

      setInquirySuccess(true);
      if (getAuthToken()) {
        apiClient.getMarketplaceInquiries().then(setInquiries)
          .catch(() => setStatusMsg("Inquiry saved. Reload to refresh the inbox."));
      }
      setTimeout(() => {
        setInquirySuccess(false);
        setInquiryListing(null);
        setBuyerMessage("");
        setBuyerOfferPrice("");
      }, 2500);
    } catch (err) {
      setInquiryError(err instanceof Error ? err.message : "Could not send your inquiry.");
    } finally {
      setSending(false);
    }
  };

  const visibleListings = listings.filter(l =>
    (region === "All" || l.region === region) &&
    [l.commodityName, l.variety, l.cooperativeName, l.description].join(" ").toLowerCase().includes(search.trim().toLowerCase())
  );
  const regions = [
    "All",
    "Oromia",
    "Amhara",
    "Sidama",
    "South Ethiopia",
    "Central Ethiopia",
    "Southwest Ethiopia",
    "Tigray",
    "Somali",
    "Afar",
    "Benishangul-Gumuz",
    "Gambela",
    "Harari",
    "Dire Dawa",
    "Addis Ababa",
  ];

  return (
    <div className="max-w-6xl mx-auto space-y-6">

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-[#1A1A2E] tracking-tight">
            {copy(t.marketplace.title)}
          </h1>
          <p className="text-xs text-gray-500 mt-1">
            {copy(t.marketplace.subtitle)}
          </p>
        </div>

        {signedIn ? <button
          onClick={() => setIsCreating(!isCreating)}
          className="inline-flex items-center gap-2 bg-[#2D6A4F] hover:bg-[#1B4332] text-white font-semibold px-4 py-2.5 rounded-xl text-xs transition-all shadow-sm self-start sm:self-auto"
        >
          <Plus className="h-4 w-4" />
          <span>{isCreating ? t.actions.cancel : t.marketplace.listProduce}</span>
        </button> : <Link href="/auth/login?next=marketplace" className="inline-flex min-h-11 items-center rounded-xl bg-[#2D6A4F] px-4 font-semibold text-white">
          {copy("Sign in to list produce")}
        </Link>}
      </div>

      {statusMsg && (
        <div role="status" className="bg-stone-50 border border-stone-200 text-gray-900 text-sm p-3.5 rounded-xl">
          <span>{copy(statusMsg)}</span>
        </div>
      )}

      {/* Post Listing Form Card */}
      {signedIn && isCreating && (
        <div className="bg-white rounded-2xl p-6 sm:p-8 border border-[#E5DFD3] shadow-md space-y-5 animate-fade-in">
          <h2 className="text-base font-bold text-gray-900">
            {copy("List your produce")}
          </h2>

          <form onSubmit={handleCreateListing} className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-gray-700">{copy("Commodity")}</label>
              <input
                type="text"
                minLength={2} maxLength={100} value={newCommodity}
                onChange={(e) => setNewCommodity(e.target.value)}
                placeholder={copy("e.g. Magna White Teff")}
                className="w-full bg-[#F5F0E8] border border-[#D8D2C4] rounded-xl px-3 py-2 text-xs font-medium text-gray-900 focus:outline-none focus:border-[#2D6A4F]"
                required
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-gray-700">{copy("Variety / Grade")}</label>
              <input
                type="text"
                required maxLength={100} value={newVariety}
                onChange={(e) => setNewVariety(e.target.value)}
                placeholder={copy("e.g. Export Grade 1")}
                className="w-full bg-[#F5F0E8] border border-[#D8D2C4] rounded-xl px-3 py-2 text-xs font-medium text-gray-900 focus:outline-none focus:border-[#2D6A4F]"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-gray-700">{copy("Volume")}</label>
              <div className="flex gap-2">
                <input
                  type="number"
                  min="0.001" step="any" value={newVolume}
                  onChange={(e) => setNewVolume(e.target.value)}
                  className="flex-1 bg-[#F5F0E8] border border-[#D8D2C4] rounded-xl px-3 py-2 text-xs font-medium text-gray-900 focus:outline-none focus:border-[#2D6A4F]"
                  required
                />
                <select
                  value={newVolumeUnit}
                  onChange={(e) => setNewVolumeUnit(e.target.value as VolumeUnit)}
                  className="bg-[#F5F0E8] border border-[#D8D2C4] rounded-xl px-2 py-2 text-xs font-medium text-gray-900 focus:outline-none"
                >
                  <option value="Quintals">{copy("Quintals")}</option>
                  <option value="Metric Tons">{copy("Metric Tons")}</option>
                  <option value="kg">kg</option>
                </select>
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-gray-700">{copy("Asking Price (ETB)")}</label>
              <div className="flex gap-2">
                <input
                  type="number"
                  min="0.01" step="0.01" value={newPrice}
                  onChange={(e) => setNewPrice(e.target.value)}
                  className="flex-1 bg-[#F5F0E8] border border-[#D8D2C4] rounded-xl px-3 py-2 text-xs font-medium text-gray-900 focus:outline-none focus:border-[#2D6A4F]"
                  required
                />
                <select
                  value={newPriceUnit}
                  onChange={(e) => setNewPriceUnit(e.target.value as "kg" | "Quintal" | "Metric Ton")}
                  className="bg-[#F5F0E8] border border-[#D8D2C4] rounded-xl px-2 py-2 text-xs font-medium text-gray-900 focus:outline-none"
                >
                  <option value="kg">{copy("per kg")}</option>
                  <option value="Quintal">{copy("per Quintal")}</option>
                </select>
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-gray-700">{copy("Region")}</label>
              <input
                type="text"
                required minLength={2} maxLength={80} value={newRegion}
                onChange={(e) => setNewRegion(e.target.value)}
                className="w-full bg-[#F5F0E8] border border-[#D8D2C4] rounded-xl px-3 py-2 text-xs font-medium text-gray-900 focus:outline-none focus:border-[#2D6A4F]"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-gray-700">{copy("Cooperative Union")}</label>
              <input
                type="text"
                value={newCoop}
                onChange={(e) => setNewCoop(e.target.value)}
                className="w-full bg-[#F5F0E8] border border-[#D8D2C4] rounded-xl px-3 py-2 text-xs font-medium text-gray-900 focus:outline-none focus:border-[#2D6A4F]"
              />
            </div>

            <label className="text-xs font-semibold">{copy("Category")}
              <select className="mt-2 block w-full rounded-xl border p-2" value={newCategory} onChange={e => setNewCategory(e.target.value as CommodityCategory)}>
                {Object.entries(COMMODITY_CATEGORY_LABELS).map(([id, name]) => <option key={id} value={id}>{copy(name)}</option>)}
              </select>
            </label>
            <label className="text-xs font-semibold">{copy("Zone")}<input className="mt-2 block w-full rounded-xl border p-2" required minLength={1} maxLength={80} value={newZone} onChange={e => setNewZone(e.target.value)} /></label>
            <label className="text-xs font-semibold">{copy("Woreda")}<input className="mt-2 block w-full rounded-xl border p-2" required minLength={1} maxLength={80} value={newWoreda} onChange={e => setNewWoreda(e.target.value)} /></label>
            <label className="text-xs font-semibold">{copy("Seller name")}<input className="mt-2 block w-full rounded-xl border p-2" required minLength={2} maxLength={80} value={newContactPerson} onChange={e => setNewContactPerson(e.target.value)} /></label>
            <label className="text-xs font-semibold">{copy("Seller phone")}<input className="mt-2 block w-full rounded-xl border p-2" required minLength={7} maxLength={30} value={newPhone} onChange={e => setNewPhone(e.target.value)} /></label>
            <label className="text-xs font-semibold">{copy("Harvest year")}<input className="mt-2 block w-full rounded-xl border p-2" required type="number" min="2020" max={new Date().getFullYear()} value={newHarvestYear} onChange={e => setNewHarvestYear(Number(e.target.value))} /></label>
            <div className="sm:col-span-3 space-y-1.5">
              <label className="text-xs font-semibold text-gray-700">{copy("Description")}</label>
              <textarea
                rows={2}
                minLength={10} maxLength={2000} value={newDescription}
                onChange={(e) => setNewDescription(e.target.value)}
                placeholder={copy("Moisture content, warehouse silo location, bag quality...")}
                className="w-full bg-[#F5F0E8] border border-[#D8D2C4] rounded-xl p-3 text-xs font-medium text-gray-900 focus:outline-none focus:border-[#2D6A4F] resize-none"
                required
              />
            </div>

            <div className="sm:col-span-3 flex justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setIsCreating(false)}
                className="px-4 py-2 rounded-xl text-xs font-medium text-gray-600 hover:bg-gray-100"
              >
                {copy("Cancel")}
              </button>
              <button
                type="submit" disabled={posting}
                className="px-5 py-2 rounded-xl text-xs font-semibold bg-[#2D6A4F] text-white hover:bg-[#1B4332] shadow-sm"
              >
                {copy("Publish Lot")}
              </button>
            </div>
          </form>
        </div>
      )}

      {inquiries.length > 0 && <details className="rounded-xl border border-stone-200 bg-white p-5">
        <summary className="cursor-pointer font-semibold">{copy("Sent and received inquiries (")}{inquiries.length})</summary>
        {inquiries.map(item => <article key={item.id} className="mt-3 border-t pt-3 text-sm">
          <strong>{copy(listings.find(l => l.id === item.listingId)?.commodityName || "Harvest lot")} · {copy(item.status)}</strong>
          <p>{item.senderName} · {item.senderPhone}</p>
          <p className="break-words">{item.message}</p>
          {item.offeredPrice != null && <p>{copy("Offer · ETB")} {item.offeredPrice.toLocaleString()}</p>}
        </article>)}
      </details>}
      {/* Filter & Search Bar */}
      <div className="bg-white rounded-2xl p-4 border border-[#E5DFD3] shadow-sm flex flex-col sm:flex-row gap-3 items-center justify-between">
        <div className="relative w-full sm:w-80">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
          <input
            type="text"
            placeholder={copy("Search teff, wheat, coffee, cooperative...")}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full bg-[#F5F0E8] border border-[#D8D2C4] rounded-xl pl-9 pr-3 py-2 text-xs text-gray-900 placeholder-gray-400 focus:outline-none focus:border-[#2D6A4F]"
          />
        </div>

        <div className="flex items-center gap-2 self-end sm:self-auto">
          <span className="text-xs text-gray-500">{copy("Region:")}</span>
          <select
            value={region}
            onChange={(e) => setRegion(e.target.value)}
            className="bg-[#F5F0E8] border border-[#D8D2C4] rounded-xl px-3 py-1.5 text-xs text-gray-800 focus:outline-none"
          >
            {regions.map((r) => (
              <option key={r} value={r}>{copy(r)}</option>
            ))}
          </select>
        </div>
      </div>

      {visibleListings.length === 0 && listings.length > 0 && <p role="status">{copy("No listings match these filters.")}</p>}
      {/* Listings Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {visibleListings.map((l) => (
          <div
            key={l.id}
            className="bg-white rounded-2xl p-6 border border-[#E5DFD3] shadow-sm hover:shadow-md transition-all flex flex-col justify-between space-y-4"
          >
            <div className="space-y-3">
              <div className="flex items-start justify-between">
                <div>
                  <span className="text-[10px] font-bold text-[#2D6A4F] uppercase tracking-wider block">
                    {COMMODITY_CATEGORY_LABELS[l.category] || l.category}
                  </span>
                  <h3 className="text-lg font-bold text-gray-900 mt-0.5">{l.commodityName}</h3>
                  <p className="text-xs text-gray-500">{copy(l.variety)}</p>
                </div>

                {l.isVerified && (
                  <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-50 text-[#2D6A4F] border border-emerald-200">
                    <ShieldCheck className="h-3 w-3" />
                    <span>{copy("Verified")}</span>
                  </span>
                )}
              </div>

              <p className="text-xs text-gray-600 leading-relaxed line-clamp-3">
                {copy(l.description)}
              </p>

              {/* Volume & Price Box */}
              <div className="grid grid-cols-2 gap-2 text-xs bg-[#F5F0E8] border border-[#E5DFD3] p-3 rounded-xl">
                <div>
                  <span className="text-[10px] text-gray-500 block">{copy("Available Volume")}</span>
                  <span className="font-bold text-gray-900">
                    {l.volumeAmount} {l.volumeUnit}
                  </span>
                </div>
                <div>
                  <span className="text-[10px] text-gray-500 block">{copy("Asking Price")}</span>
                  <span className="font-bold text-[#2D6A4F]">
                    {l.askingPriceAmount} {l.currency} / {l.priceUnit}
                  </span>
                </div>
                {l.moistureLevel && (
                  <div className="col-span-2 pt-1 border-t border-gray-200/60 flex justify-between text-[11px]">
                    <span className="text-gray-500">{copy("Moisture Content:")}</span>
                    <span className="text-gray-800 font-semibold">{l.moistureLevel}%</span>
                  </div>
                )}
              </div>

              <div className="flex items-center gap-1.5 text-xs text-gray-500">
                <MapPin className="h-3.5 w-3.5 text-[#2D6A4F] shrink-0" />
                <span className="truncate">
                  {copy(l.region)}, {l.zone} ({l.cooperativeName || l.contactPerson})
                </span>
              </div>
            </div>

            <div className="pt-3 border-t border-gray-100">
              <button
                type="button"
                onClick={() => { setInquiryError(""); setInquiryListing(l); }}
                className="w-full flex items-center justify-center gap-2 text-xs font-semibold text-white bg-[#40916C] hover:bg-[#2D6A4F] py-2.5 rounded-xl transition-all shadow-sm"
              >
                <Send className="h-3.5 w-3.5" />
                <span>{copy("Contact seller")}</span>
              </button>
            </div>
          </div>
        ))}
      </div>

      {/* Inquiry Modal */}
      {inquiryListing && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl p-6 sm:p-8 max-w-lg w-full border border-[#E5DFD3] shadow-2xl relative space-y-4 animate-scale-up">
            <button
              disabled={sending || inquirySuccess} aria-label={copy("Close inquiry")} onClick={() => setInquiryListing(null)}
              className="absolute top-5 right-5 text-gray-400 hover:text-gray-700"
            >
              <X className="h-5 w-5" />
            </button>

            <div>
              <span className="text-[10px] font-bold uppercase tracking-wider text-[#2D6A4F]">
                {copy("Direct Union Inquiry")}
              </span>
              <h2 className="text-xl font-bold text-gray-900 mt-0.5">
                {inquiryListing.commodityName} — {inquiryListing.cooperativeName || inquiryListing.contactPerson}
              </h2>
            </div>

            {inquirySuccess ? (
              <div className="py-8 text-center space-y-2">
                <CheckCircle2 className="h-10 w-10 text-[#2D6A4F] mx-auto" />
                <h3 className="text-base font-bold text-gray-900">{copy("Inquiry Sent Successfully!")}</h3>
                <p className="text-xs text-gray-500">
                  {copy("Your inquiry is now in the seller’s inbox.")}
                </p>
              </div>
            ) : (
              <form onSubmit={handleSendInquiry} className="space-y-3">
                {inquiryError && <p role="alert" className="text-red-800">{copy(inquiryError)}</p>}
                <div>
                  <label className="text-xs font-semibold text-gray-700 block mb-1">{copy("Your Full Name / Company")}</label>
                  <input
                    type="text"
                    minLength={2} value={buyerName}
                    onChange={(e) => setBuyerName(e.target.value)}
                    placeholder={copy("e.g. Al-Nour Grain Millers")}
                    className="w-full bg-[#F5F0E8] border border-[#D8D2C4] rounded-xl px-3 py-2 text-xs text-gray-900 focus:outline-none focus:border-[#2D6A4F]"
                    required
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-xs font-semibold text-gray-700 block mb-1">{copy("Phone Number")}</label>
                    <input
                      type="text"
                      minLength={7} maxLength={30} value={buyerPhone}
                      onChange={(e) => setBuyerPhone(e.target.value)}
                      placeholder="+251 9..."
                      className="w-full bg-[#F5F0E8] border border-[#D8D2C4] rounded-xl px-3 py-2 text-xs text-gray-900 focus:outline-none focus:border-[#2D6A4F]"
                      required
                    />
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-gray-700 block mb-1">{copy("Counter-Offer Price (ETB)")}</label>
                    <input
                      type="number"
                      min="0.01" step="0.01" value={buyerOfferPrice}
                      onChange={(e) => setBuyerOfferPrice(e.target.value)}
                      placeholder={inquiryListing.askingPriceAmount.toString()}
                      className="w-full bg-[#F5F0E8] border border-[#D8D2C4] rounded-xl px-3 py-2 text-xs text-gray-900 focus:outline-none focus:border-[#2D6A4F]"
                    />
                  </div>
                </div>

                <div>
                  <label className="text-xs font-semibold text-gray-700 block mb-1">{copy("Inquiry Message")}</label>
                  <textarea
                    rows={3}
                    minLength={5} maxLength={1000} value={buyerMessage}
                    onChange={(e) => setBuyerMessage(e.target.value)}
                    placeholder={copy("Inquire on delivery schedule, payment terms, quality certificates...")}
                    className="w-full bg-[#F5F0E8] border border-[#D8D2C4] rounded-xl p-3 text-xs text-gray-900 focus:outline-none focus:border-[#2D6A4F] resize-none"
                    required
                  />
                </div>

                <button
                  type="submit" disabled={sending}
                  className="w-full bg-[#40916C] hover:bg-[#2D6A4F] text-white font-semibold py-3 rounded-xl text-xs transition-all shadow-md shadow-[#2D6A4F]/20"
                >
                  {copy(sending ? "Sending…" : "Send inquiry")}
                </button>
              </form>
            )}
          </div>
        </div>
      )}

    </div>
  );
}
