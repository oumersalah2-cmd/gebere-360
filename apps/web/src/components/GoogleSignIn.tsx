"use client";

import { useEffect, useRef, useState } from "react";
import Script from "next/script";
import { useRouter } from "next/navigation";
import { apiRequest, setAuthToken, setDemoMode } from "@/lib/api-client";
import { afterLogin } from "@/lib/private-pages";
import { useCopy } from "@/lib/use-copy";
import { useApp } from "@/context/AppContext";

type GoogleButton = {
  initialize(config: { client_id: string; nonce: string; callback: (response: { credential: string }) => void }): void;
  renderButton(target: HTMLElement, config: { theme: string; size: string; text: string; locale: string }): void;
};
type Props = { connect?: boolean; onRecovery?: (token: string, email: string) => void };
type Verification = {accessToken?: string; connected?: boolean; resetToken?: string; email?: string};
const loadError = "Google could not load. Check your connection and open this page in Chrome or Safari.";
const expired = "Google sign-in expired. Please try again.";

export default function GoogleSignIn({ connect = false, onRecovery }: Props) {
  const copy = useCopy();
  const { language } = useApp();
  const router = useRouter();
  const target = useRef<HTMLDivElement>(null);
  const [clientId, setClientId] = useState("");
  const [scriptReady, setScriptReady] = useState(false);
  const [message, setMessage] = useState("");
  const [attempt, retry] = useState(0);
  const [connected, setConnected] = useState(false);
  const [failed, setFailed] = useState(false);
  const mode = onRecovery ? "recover" : connect ? "connect" : "sign-in";

  useEffect(() => {
    let active = true;
    void apiRequest<{clientId: string | null; connected?: boolean}>("/auth/google/config").then(({data}) => {
      if (!active) return;
      if (!data || (!data.clientId && onRecovery)) {
        setMessage(loadError);
        setFailed(true);
      } else if (connect && data.connected) {
        setConnected(true);
        setMessage("Google is connected to this account.");
      } else if (data.clientId) setClientId(data.clientId);
    });
    return () => { active = false; };
  }, [attempt, connect, onRecovery]);

  useEffect(() => {
    if (!clientId || connected || failed) return;
    const buttonHost = target.current;
    if (!buttonHost) return;
    const fail = (reason: string) => {
      buttonHost.replaceChildren();
      setMessage(reason);
      setFailed(true);
    };
    if (!scriptReady) {
      const timer = window.setTimeout(() => fail(loadError), 15000);
      return () => window.clearTimeout(timer);
    }
    const google = (window as Window & { google?: { accounts?: { id?: GoogleButton } } }).google?.accounts?.id;
    if (!google) {
      const timer = window.setTimeout(() => fail(loadError), 0);
      return () => window.clearTimeout(timer);
    }
    let active = true;
    let submitted = false;
    let expiry: number | undefined;
    void apiRequest<{nonce: string}>("/auth/google/challenge", {
      method: "POST", body: JSON.stringify({mode}),
    }).then(response => {
      if (!active) return;
      if (!response.data?.nonce) {
        fail(response.error?.code === "UNAUTHORIZED" ? "Sign in again to connect Google." : loadError);
        return;
      }
      // Never leave a stale button on screen or start another sign-in on its own.
      expiry = window.setTimeout(() => {
        if (active && !submitted) fail(expired);
      }, 300000);
      google.initialize({
        client_id: clientId,
        nonce: response.data.nonce,
        callback: async ({ credential }) => {
          if (!active || submitted) return;
          submitted = true;
          window.clearTimeout(expiry);
          buttonHost.replaceChildren();
          setMessage("Checking Google sign-in…");
          const verified = await apiRequest<Verification>(onRecovery ? "/auth/google/recover" : "/auth/google/verify", {
            method: "POST", body: JSON.stringify({credential}),
          });
          if (!active) return;
          if (onRecovery && verified.data?.resetToken && verified.data.email) {
            onRecovery(verified.data.resetToken, verified.data.email);
          } else if (connect && verified.data?.connected) {
            setConnected(true);
            setMessage("Google is connected to this account.");
          } else if (mode === "sign-in" && verified.data?.accessToken) {
            setDemoMode(false);
            setAuthToken(verified.data.accessToken);
            router.replace(afterLogin(new URLSearchParams(window.location.search).get("next")));
          } else {
            fail(verified.error?.message || "Google sign-in could not be completed.");
          }
        },
      });
      google.renderButton(buttonHost, {theme:"outline", size:"large", text:"continue_with", locale:language});
    }).catch(() => { if (active) fail(loadError); });
    return () => { active = false; window.clearTimeout(expiry); buttonHost.replaceChildren(); };
  }, [attempt, clientId, connected, connect, failed, language, mode, onRecovery, router, scriptReady]);

  if (!clientId && !message) return null;
  return (
    <section className="mt-4 space-y-3 border-t border-emerald-100 pt-4 text-emerald-950">
      {clientId && !connected && <Script src="https://accounts.google.com/gsi/client" strategy="afterInteractive"
        onReady={() => setScriptReady(true)}
        onError={() => { setFailed(true); setMessage(loadError); }} />}
      {connect && !connected && <p className="font-semibold">{copy("Connect Google for future sign-ins")}</p>}
      <div ref={target} className="max-w-full" />
      {message && <p role="status" className="text-sm leading-relaxed">{copy(message)}</p>}
      {failed && <button type="button" className="min-h-12 rounded-xl border border-emerald-800 px-4 font-medium" onClick={() => {
        if (clientId && !scriptReady) { window.location.reload(); return; }
        setMessage("");
        setFailed(false);
        retry(value => value + 1);
      }}>{copy("Try Google again")}</button>}
    </section>
  );
}
