"use client";
import { useCopy } from "@/lib/use-copy";
import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { UserProfile } from "@gebere/shared";
import { apiClient, apiRequest, setAuthToken, clearAuthSession, isDemoMode } from "@/lib/api-client";
import { useApp } from "@/context/AppContext";
import { platformTranslations, SUPPORTED_LANGUAGES } from "@/lib/i18n";
import {
  Save,
  CheckCircle2,
  Sparkles,
  LogOut,
  Key
} from "lucide-react";

export default function UserProfilePage() {
  const copy = useCopy();
  const { language, setLanguage } = useApp();
  const t = platformTranslations[language];
  const [demo, setDemo] = useState(false);
  const [saveFailed, setSaveFailed] = useState(false);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [region, setRegion] = useState("");
  const [zone, setZone] = useState("");
  const [woreda, setWoreda] = useState("");
  const [cooperativeName, setCooperativeName] = useState("");
  const [role, setRole] = useState<UserProfile["role"]>("farmer");
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const router = useRouter();

  const handleLogout = async () => {
    if (!isDemoMode()) await apiRequest("/auth/logout", {method:"POST"});
    clearAuthSession();
    router.push("/auth/login");
  };

  useEffect(() => {
    async function load() {
      setDemo(isDemoMode());
      const p = await apiClient.getProfile();
      if (p) {
        setProfile(p);
        setFullName(p.fullName);
        setPhone(p.phone || (p as UserProfile & {phoneNumber?:string}).phoneNumber || "");
        setRegion(p.region || "");
        setZone(p.zone || "");
        setWoreda(p.woreda || "");
        setCooperativeName(p.cooperativeName || "");
        setRole(p.role);
      }
    }
    load();
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const updated = await apiClient.updateProfile({
      fullName,
      phone,
      region,
      zone,
      woreda,
      cooperativeName,
    });

    setSaveFailed(!updated);
    if (updated) {
      setProfile(updated);
      setStatusMsg("Profile updated successfully!");
      setTimeout(() => setStatusMsg(null), 3000);
    }
  };

  const handleRoleToggle = (newRole: "farmer" | "cooperative_manager") => {
    if (!isDemoMode()) return;
    if (role === newRole) return;
    if (newRole === "cooperative_manager") {
      setAuthToken("demo-user-coop-manager");
    } else {
      setAuthToken("demo-token");
    }
    window.location.reload();
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6">

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-[#1A1A2E] tracking-tight">
            {t.nav.profile}
          </h1>
          <p className="text-xs text-gray-500 mt-1">
            {copy("Manage your account, cooperative and preferred language.")}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 bg-white border border-[#E5DFD3] rounded-xl px-3 py-2">
          <span className="text-xs font-semibold text-gray-600">{t.auth.preferredLang}:</span>
          {SUPPORTED_LANGUAGES.map((langOpt) => (
            <button
              key={langOpt.code}
              type="button"
              onClick={() => setLanguage(langOpt.code)}
              className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition-colors ${
                language === langOpt.code
                  ? "bg-[#1B4332] text-white"
                  : "bg-gray-100 text-gray-700 hover:bg-gray-200"
              }`}
            >
              {langOpt.flag} {langOpt.nativeLabel}
            </button>
          ))}
        </div>
      </div>

      {statusMsg && (
        <div className="bg-emerald-50 border border-emerald-200 text-[#1B4332] text-xs font-semibold p-3.5 rounded-xl flex items-center gap-2">
          <CheckCircle2 className="h-4 w-4 text-[#2D6A4F]" />
          <span>{statusMsg}</span>
        </div>
      )}

      {saveFailed && <p role="alert" className="rounded-xl bg-red-50 p-4 text-red-800">
        {copy(language === "am" ? "መገለጫዎ አልተቀመጠም።" : language === "om" ? "Odeeffannoon kee hin kuufamne." : "Could not save your profile. Check your connection and try again.")}
      </p>}
      {demo && (
      <div className="bg-white rounded-2xl shadow-sm border border-[#E5DFD3] p-6 space-y-4">
        <div className="flex items-center gap-2 text-[#2D6A4F]">
          <Sparkles className="h-4 w-4" />
          <h2 className="text-sm font-bold text-gray-900">
            {copy("Interactive Persona Simulation")}
          </h2>
        </div>

        <p className="text-xs text-gray-500">
          {copy("Switch roles to experience Gebere 360 from either smallholder farmer or cooperative union perspectives:")}
        </p>

        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            onClick={() => handleRoleToggle("farmer")}
            className={`px-4 py-2.5 rounded-xl text-xs font-semibold transition-all ${role === "farmer"
              ? "bg-[#2D6A4F] text-white shadow-sm"
              : "bg-[#F5F0E8] text-gray-700 hover:bg-[#EAE4D9]"
              }`}
          >
            {copy("Farmer Persona (Abebe Demisse - Bale Estate)")}
          </button>

          <button
            type="button"
            onClick={() => handleRoleToggle("cooperative_manager")}
            className={`px-4 py-2.5 rounded-xl text-xs font-semibold transition-all ${role === "cooperative_manager"
              ? "bg-[#2D6A4F] text-white shadow-sm"
              : "bg-[#F5F0E8] text-gray-700 hover:bg-[#EAE4D9]"
              }`}
          >
            {copy("Cooperative Union Persona (Trade Manager - Ada'a Union)")}
          </button>
        </div>
      </div>

      )}

      {profile?.role === 'admin' && <Link href="/admin/diagnosis-reviews" className="block rounded-2xl border border-[#dbe4da] bg-white p-5 font-bold text-[#2D6A4F]">{copy('Crop diagnosis review queue')}</Link>}

      {profile?.role === 'admin' && <Link href="/admin/crop-protection" className="block rounded-2xl border border-[#dbe4da] bg-white p-5 font-bold text-[#2D6A4F]">{copy('Crop protection registry and dealer review')}</Link>}

      {/* Edit Form Card */}
      <div className="bg-white rounded-2xl shadow-sm border border-[#E5DFD3] p-6 sm:p-8">
        <form onSubmit={handleSave} className="space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-gray-700">{copy("Full Name")}</label>
              <input
                type="text"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="w-full bg-[#F5F0E8] border border-[#D8D2C4] rounded-xl px-3 py-2 text-xs font-medium text-gray-900 focus:outline-none focus:border-[#2D6A4F]"
                required
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-gray-700">{copy("Phone Number")}</label>
              <input
                type="text"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="w-full bg-[#F5F0E8] border border-[#D8D2C4] rounded-xl px-3 py-2 text-xs font-medium text-gray-900 focus:outline-none focus:border-[#2D6A4F]"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-gray-700">{copy("Region")}</label>
              <select
                value={region}
                onChange={(e) => setRegion(e.target.value)}
                className="w-full bg-[#F5F0E8] border border-[#D8D2C4] rounded-xl px-3 py-2 text-xs font-medium text-gray-900 focus:outline-none"
              >
                <option value="Oromia">{copy("Oromia")}</option>
                <option value="Sidama">{copy("Sidama")}</option>
                <option value="Amhara">{copy("Amhara")}</option>
                <option value="SNNPR">SNNPR</option>
                <option value="Tigray">{copy("Tigray")}</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-gray-700">{copy("Zone")}</label>
              <input
                type="text"
                value={zone}
                onChange={(e) => setZone(e.target.value)}
                className="w-full bg-[#F5F0E8] border border-[#D8D2C4] rounded-xl px-3 py-2 text-xs font-medium text-gray-900 focus:outline-none focus:border-[#2D6A4F]"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-gray-700">{copy("Woreda")}</label>
              <input
                type="text"
                value={woreda}
                onChange={(e) => setWoreda(e.target.value)}
                className="w-full bg-[#F5F0E8] border border-[#D8D2C4] rounded-xl px-3 py-2 text-xs font-medium text-gray-900 focus:outline-none focus:border-[#2D6A4F]"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-gray-700">{copy("Affiliated Cooperative Union")}</label>
              <input
                type="text"
                value={cooperativeName}
                onChange={(e) => setCooperativeName(e.target.value)}
                className="w-full bg-[#F5F0E8] border border-[#D8D2C4] rounded-xl px-3 py-2 text-xs font-medium text-gray-900 focus:outline-none focus:border-[#2D6A4F]"
              />
            </div>
          </div>

          <div className="pt-3 border-t border-gray-100 flex justify-end">
            <button
              type="submit"
              className="inline-flex items-center gap-2 bg-[#40916C] hover:bg-[#2D6A4F] text-white font-semibold px-6 py-2.5 rounded-xl text-xs transition-all shadow-sm"
            >
              <Save className="h-4 w-4" />
              <span>{copy("Save Profile Changes")}</span>
            </button>
          </div>
        </form>
      </div>

      {/* Account Session & Security Card */}
      <div className="bg-white rounded-2xl shadow-sm border border-[#E5DFD3] p-6 space-y-4">
        <div className="flex items-center gap-2 text-gray-900">
          <Key className="h-4 w-4 text-[#2D6A4F]" />
          <h2 className="text-sm font-bold">{copy("Account Session & Security")}</h2>
        </div>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 rounded-xl bg-[#F5F0E8] border border-[#D8D2C4]">
          <div className="space-y-1">
            <span className="text-xs font-bold text-gray-900 block">
              {copy(profile?.email || "No active email")}
            </span>
            <span className="text-[11px] text-gray-500 block">
              {copy("User ID:")} <code className="font-mono text-gray-700">{copy(profile?.id || "Unregistered")}</code>
            </span>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            className="inline-flex items-center gap-2 bg-red-50 hover:bg-red-100 text-red-700 border border-red-200 font-semibold px-4 py-2 rounded-xl text-xs transition-colors self-start sm:self-auto"
          >
            <LogOut className="h-4 w-4" />
            <span>{copy("Sign Out & End Session")}</span>
          </button>
        </div>
      </div>

    </div>
  );
}
