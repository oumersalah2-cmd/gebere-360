"use client";
import GoogleSignIn from "@/components/GoogleSignIn";
import { afterLogin } from "@/lib/private-pages";
import { useCopy } from "@/lib/use-copy";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import Image from "next/image";
import { ChevronDown, Globe, AlertCircle } from "lucide-react";
import { setAuthToken, setDemoMode, apiClient, apiRequest } from "@/lib/api-client";
import { useApp } from "@/context/AppContext";
import { platformTranslations, SUPPORTED_LANGUAGES } from "@/lib/i18n";

export default function LoginPage() {
  const copy = useCopy();
  const router = useRouter();
  const { language, setLanguage } = useApp();
  const t = platformTranslations[language];
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [isTopLangOpen, setIsTopLangOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [sending, setSending] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [recoveryAvailable, setRecoveryAvailable] = useState<boolean>();
  useEffect(() => {
    let active = true;
    void apiRequest<{ recoveryConfigured?: boolean }>("/auth/status").then(({ data }) => {
      if (active && typeof data?.recoveryConfigured === "boolean") setRecoveryAvailable(data.recoveryConfigured);
    });
    return () => { active = false; };
  }, []);
  const allowDevDemo = process.env.NODE_ENV !== "production";

  const handleDemoLogin = () => {
    setDemoMode(true);
    setAuthToken("demo-token");
    router.push("/dashboard");
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setErrorMsg(null);

    const response = await apiRequest<{accessToken:string}>("/auth/login", {
      method: "POST",
      body: JSON.stringify({ email: identifier.trim(), password }),
    });
    setLoading(false);
    if (!response.data) {
      setErrorMsg(response.error?.message || "Authentication failed.");
      return;
    }
    setDemoMode(false);
    setAuthToken(response.data.accessToken);
    router.replace(afterLogin(new URLSearchParams(window.location.search).get("next")));
  };

  return (
    <div className="min-h-screen bg-[#1B4332]/90 md:bg-[#23533E] flex items-center justify-center p-4 sm:p-6 lg:p-8">
      {/* Split Auth Modal Card */}
      <div className="max-w-4xl w-full bg-white rounded-3xl shadow-2xl overflow-hidden flex flex-col md:flex-row">
        
        {/* Left Green Brand Panel */}
        <div className="md:w-1/2 bg-[#1B4332] p-8 sm:p-10 text-white flex flex-col justify-between relative">
          
          {/* Top Language Dropdown */}
          <div className="flex justify-end relative">
            <button
              type="button"
              onClick={() => setIsTopLangOpen(!isTopLangOpen)}
              className="inline-flex items-center gap-2 border border-white/20 bg-white/5 hover:bg-white/10 rounded-xl px-3 py-1.5 text-xs text-white/90 transition-colors"
            >
              <Globe className="h-3.5 w-3.5" />
              <span>{copy(SUPPORTED_LANGUAGES.find((l) => l.code === language)?.nativeLabel || "Language")}</span>
              <ChevronDown className="h-3 w-3 opacity-70" />
            </button>
            {isTopLangOpen && (
              <div className="absolute top-10 right-0 bg-[#163628] border border-white/20 rounded-xl py-1 w-36 shadow-xl z-20 text-xs">
                {SUPPORTED_LANGUAGES.map((l) => (
                  <button
                    key={l.code}
                    type="button"
                    onClick={() => {
                      setLanguage(l.code);
                      setIsTopLangOpen(false);
                    }}
                    className={`w-full text-left px-3 py-1.5 hover:bg-white/10 flex items-center justify-between ${
                      language === l.code ? "text-[#d9f99d] font-bold" : "text-white/90"
                    }`}
                  >
                    <span>{l.nativeLabel}</span>
                    <span>{l.flag}</span>
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Center Brand Title & Tagline */}
          <div className="auth-brand my-8 text-center space-y-3">
            <h1 className="text-4xl sm:text-5xl font-bold tracking-tight text-white font-sans">
              <Link href="/">Gebere 360</Link>
            </h1>
            <p className="text-sm sm:text-base text-emerald-100/90 leading-relaxed max-w-xs mx-auto">
              {copy("Know Your Farm. Control Your Costs.")}
              <br />
              {copy("Grow Your Profits.")}
            </p>
          </div>

          {/* Farmer Terraced Fields Illustration */}
          <div className="rounded-2xl overflow-hidden shadow-lg border border-white/10 bg-emerald-950/40">
            <Image
              src="/images/ethiopian_farmer_terrace.jpg"
              alt={copy("Ethiopian farmer cultivating terraced crop fields")}
              width={735}
              height={1103}
              className="w-full h-52 sm:h-64 object-cover object-center"
            />
          </div>
        </div>

        {/* Right Form Panel */}
        <div className="md:w-1/2 p-8 sm:p-12 bg-white flex flex-col justify-center">
          <h2 className="text-2xl sm:text-3xl font-bold text-[#1B4332] mb-6">
            {t.auth.welcomeBack}
          </h2>

          <form onSubmit={handleLogin} className="space-y-4">
            {errorMsg && (
              <div className="bg-red-50 border border-red-200 text-red-700 px-3.5 py-2.5 rounded-xl text-xs flex items-start gap-2">
                <AlertCircle className="h-4 w-4 text-red-500 shrink-0 mt-0.5" />
                <span role="status">{copy(errorMsg)}</span>
              </div>
            )}

            {/* Email */}
            <div>
              <label className="text-xs font-medium text-gray-700 block mb-1">
                {copy("Email")}
              </label>
              <input
                type="email"
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                placeholder="farmer@example.com"
                className="w-full bg-white border border-gray-300 rounded-xl px-4 py-3 text-sm text-gray-900 placeholder-gray-400 focus:outline-none focus:border-[#2D6A4F] focus:ring-1 focus:ring-[#2D6A4F] transition-all"
                required
              />
            </div>

            {/* Password */}
            <div>
              <div className="flex justify-between items-center mb-1">
                <label className="text-xs font-medium text-gray-700">{t.auth.password}</label>
                <button
                  type="button"
                  disabled={sending || loading}
                  onClick={async () => {
                    if (recoveryAvailable === false) {
                      setErrorMsg("Password reset emails are temporarily unavailable.");
                      return;
                    }
                    const email = identifier.includes("@") ? identifier.trim() : "";
                    if (!email) {
                      setErrorMsg("Enter your email address above first to receive a password reset link.");
                      return;
                    }
                    setSending(true);
                    const res = await apiClient.forgotPassword(email).finally(() => setSending(false));
                    setErrorMsg(res.success ? "If registered, check your inbox and spam folder. Links expire in 15 minutes." : res.error || "Unable to send reset link.");
                  }}
                  className="text-xs text-[#2D6A4F] hover:underline"
                >
                  {sending ? "…" : t.auth.forgotPassword}
                </button>
              </div>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••••••"
                className="w-full bg-white border border-gray-300 rounded-xl px-4 py-3 text-sm text-gray-900 placeholder-gray-400 focus:outline-none focus:border-[#2D6A4F] focus:ring-1 focus:ring-[#2D6A4F] transition-all"
                required
              />
            </div>

            {/* Submit Button */}
            <div className="pt-2 space-y-2.5">
              <button
                type="submit"
                disabled={loading}
                className="w-full bg-[#40916C] hover:bg-[#2D6A4F] text-white font-medium py-3 rounded-xl text-sm transition-all shadow-md shadow-[#2D6A4F]/20 active:scale-[0.99]"
              >
                {loading ? t.auth.signingIn : t.auth.loginBtn}
              </button>

              {allowDevDemo && (
                <button
                  type="button"
                  onClick={handleDemoLogin}
                  className="w-full bg-[#F9F6F0] hover:bg-[#EFECE4] border border-[#E5DFD3] text-[#1B4332] font-semibold py-2.5 rounded-xl text-xs transition-all"
                >
                  {copy("Continue in Local Dev Demo Mode")}
                </button>
              )}
            </div>

          </form>

          <GoogleSignIn />

          {/* Footer Link */}
          <div className="text-center mt-6 text-sm text-gray-600">
            <span>{t.auth.noAccount} </span>
            <Link
              href="/auth/register"
              className="text-[#2D6A4F] font-semibold hover:underline"
            >
              {t.auth.registerBtn}
            </Link>
          </div>
        </div>

      </div>
    </div>
  );
}
