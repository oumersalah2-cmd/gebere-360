"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Script from "next/script";
import { useRouter } from "next/navigation";
import { CheckCircle2, Link2, LoaderCircle } from "lucide-react";
import { apiRequest, setAuthToken, setDemoMode } from "@/lib/api-client";
import { watchGoogleButton } from "@/lib/google-button";
import { afterLogin } from "@/lib/private-pages";
import { useCopy } from "@/lib/use-copy";
import { useApp } from "@/context/AppContext";

type GoogleButton = {
  initialize(config: { client_id: string; nonce: string; callback: (response: { credential: string }) => void }): void;
  renderButton(target: HTMLElement, config: { theme: string; size: string; text: string; locale: string }): void;
};
type Props = { connect?: boolean; email?: string; onRecovery?: (token: string, email: string) => void };
type Verification = {accessToken?: string; connected?: boolean; resetToken?: string; email?: string};
type GoogleConfig = {clientId: string | null; connected: boolean};
const loadError = "Google could not load. Check your connection and open this page in Chrome or Safari.";
const unknown = "We could not confirm the Google connection. Check again before signing out.";
const config = () => apiRequest<GoogleConfig>("/auth/google/config");

export default function GoogleSignIn({ connect = false, email, onRecovery }: Props) {
  const copy = useCopy();
  const { language } = useApp();
  const router = useRouter();
  const target = useRef<HTMLDivElement>(null);
  const [clientId, setClientId] = useState("");
  const [scriptReady, setScriptReady] = useState(false);
  const [error, setError] = useState("");
  const [attempt, retry] = useState(0);
  const [phase, setPhase] = useState<"loading" | "off" | "ready" | "checking" | "connected" | "idle">("loading");
  const mode = onRecovery ? "recover" : connect ? "connect" : "sign-in";

  const restart = useCallback(() => {
    setError("");
    setClientId("");
    setPhase("loading");
    retry(value => value + 1);
  }, []);

  useEffect(() => {
    let active = true;
    async function load() {
      // The profile may have stayed open longer than the access token.
      // Refresh via the protected account check before starting another link.
      if (connect && attempt > 0) {
        const session = await apiRequest<{email: string}>("/auth/me");
        if (!active) return;
        if (!session.data || session.data.email !== email) {
          setError(session.error?.code === "UNAUTHORIZED" ? "Sign in again to connect Google." : unknown);
          return;
        }
      }
      const {data} = await config();
      if (!active) return;
      if (!data || (!data.clientId && (connect || onRecovery))) {
        setError(loadError);
      } else if (connect && data.connected) {
        setPhase("connected");
      } else if (data.clientId) {
        setClientId(data.clientId);
      } else setPhase("off");
    }
    void load();
    return () => { active = false; };
  }, [attempt, connect, email, onRecovery]);

  const connected = phase === "connected";
  useEffect(() => {
    if (!clientId || connected || error) return;
    const host = target.current;
    if (!host) return;
    if (!scriptReady) {
      const timer = window.setTimeout(() => setError(loadError), 15000);
      return () => window.clearTimeout(timer);
    }
    const google = (window as Window & { google?: { accounts?: { id?: GoogleButton } } }).google?.accounts?.id;
    if (!google) {
      const timer = window.setTimeout(() => setError(loadError), 0);
      return () => window.clearTimeout(timer);
    }
    let active = true;
    let submitted = false;
    let stopWatching: (() => void) | undefined;
    const requestedAt = Date.now();
    void apiRequest<{nonce: string}>("/auth/google/challenge", {
      method: "POST", body: JSON.stringify({mode}),
    }).then(response => {
      if (!active) return;
      if (!response.data?.nonce) {
        setError(response.error?.code === "UNAUTHORIZED" ? "Sign in again to connect Google." : loadError);
        return;
      }
      stopWatching = watchGoogleButton(window, requestedAt, () => {
        active = false;
        host.replaceChildren();
        setPhase("idle");
      }, restart);
      google.initialize({
        client_id: clientId,
        nonce: response.data.nonce,
        callback: async ({ credential }) => {
          if (!active || submitted) return;
          submitted = true;
          stopWatching?.();
          host.replaceChildren();
          setPhase("checking");
          const verified = await apiRequest<Verification>(onRecovery ? "/auth/google/recover" : "/auth/google/verify", {
            method: "POST", body: JSON.stringify({credential}),
          });
          if (!active) return;
          if (onRecovery && verified.data?.resetToken && verified.data.email) {
            onRecovery(verified.data.resetToken, verified.data.email);
          } else if (connect && (verified.data?.connected || verified.error?.code === "NETWORK_ERROR")) {
            // The POST can succeed even if the reply is lost on a weak connection.
            // Confirm saved state without replaying a Google credential.
            const saved = await config();
            if (!active) return;
            if (saved.data?.connected) setPhase("connected");
            else setError(unknown);
          } else if (mode === "sign-in" && verified.data?.accessToken) {
            setDemoMode(false);
            setAuthToken(verified.data.accessToken);
            router.replace(afterLogin(new URLSearchParams(window.location.search).get("next")));
          } else {
            setError(verified.error?.message || "Google sign-in could not be completed.");
          }
        },
      });
      google.renderButton(host, {theme:"outline", size:"large", text:"continue_with", locale:language});
      setPhase("ready");
    }).catch(() => { if (active) setError(loadError); });
    return () => { active = false; stopWatching?.(); host.replaceChildren(); };
  }, [clientId, connected, connect, error, language, mode, onRecovery, restart, router, scriptReady]);

  if (phase === "off") return null;
  const waiting = phase === "loading" || phase === "checking";
  return (
    <section className="mt-4 space-y-3 border-t border-emerald-100 pt-4 text-emerald-950">
      {clientId && !connected && <Script src="https://accounts.google.com/gsi/client" strategy="afterInteractive"
        onReady={() => setScriptReady(true)}
        onError={() => setError(loadError)} />}
      {connected && <div role="status" className="flex items-start gap-3 rounded-xl bg-[#e7f5eb] p-4">
        <CheckCircle2 aria-hidden="true" className="mt-0.5 shrink-0 text-emerald-700" size={21}/>
        <p className="font-semibold">{copy("Google is connected to this account.")}</p>
      </div>}
      {connect && !error && !waiting && !connected && <div className="space-y-1">
        <p className="flex items-center gap-2 font-bold"><Link2 aria-hidden="true" size={20}/>{copy("Google is not connected yet.")}</p>
        {phase === "ready" && <p className="text-sm leading-relaxed">{copy("Tap the Google button, then choose this email address.")} <strong className="break-all">{email}</strong></p>}
      </div>}
      {!error && waiting && <p role="status" className="flex min-h-10 items-center gap-2 text-sm">
        <LoaderCircle aria-hidden="true" size={18} className="motion-safe:animate-spin" />
        {phase === "checking" ? copy("Checking Google sign-in…") : copy("Loading Google sign-in…")}
      </p>}
      <div ref={target} className="max-w-full empty:hidden" />
      {error && <p role="alert" className="rounded-xl bg-amber-50 p-3 text-sm leading-relaxed text-amber-950">{copy(error)}</p>}
      {(error || phase === "idle") && <button type="button" className="min-h-12 rounded-xl border border-emerald-800 px-4 font-semibold" onClick={() => {
        if (clientId && !scriptReady) { window.location.reload(); return; }
        restart();
      }}>{error === unknown ? copy("Check again") : error ? copy("Try Google again") : copy("Load Google sign-in")}</button>}
    </section>
  );
}
