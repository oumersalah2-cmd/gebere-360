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

export default function GoogleSignIn({ connect = false }: { connect?: boolean }) {
  const copy = useCopy();
  const { language } = useApp();
  const router = useRouter();
  const target = useRef<HTMLDivElement>(null);
  const [clientId, setClientId] = useState("");
  const [scriptReady, setScriptReady] = useState(false);
  const [message, setMessage] = useState("");
  const [attempt, retry] = useState(0);
  const [connected, setConnected] = useState(false);

  useEffect(() => {
    let active = true;
    void apiRequest<{ clientId: string | null }>("/auth/google/config").then(({ data }) => {
      if (active && data?.clientId) setClientId(data.clientId);
    });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (!scriptReady || !clientId || connected) return;
    const buttonHost = target.current;
    const google = (window as Window & { google?: { accounts?: { id?: GoogleButton } } }).google?.accounts?.id;
    if (!buttonHost || !google) return;

    let active = true;
    let submitted = false;
    void apiRequest<{ nonce: string }>("/auth/google/challenge", {
      method: "POST",
      body: JSON.stringify({ mode: connect ? "connect" : "sign-in" }),
    }).then(response => {
      if (!active) return;
      if (!response.data?.nonce) {
        setMessage(response.error?.message ?? "Could not start Google sign-in.");
        return;
      }
      google.initialize({
        client_id: clientId,
        nonce: response.data.nonce,
        callback: async ({ credential }) => {
          if (!active || submitted) return;
          submitted = true;
          buttonHost.replaceChildren();
          setMessage("Checking Google sign-in…");
          const verified = await apiRequest<{ accessToken?: string; connected?: boolean }>("/auth/google/verify", {
            method: "POST",
            body: JSON.stringify({ credential }),
          });
          if (!active) return;
          if (verified.data?.connected) {
            setConnected(true);
            setMessage("Google is connected to this account.");
          } else if (verified.data?.accessToken) {
            setDemoMode(false);
            setAuthToken(verified.data.accessToken);
            router.replace(afterLogin(new URLSearchParams(window.location.search).get("next")));
          } else {
            setMessage(verified.error?.message ?? "Google sign-in could not be completed.");
            retry(value => value + 1);
          }
        },
      });
      google.renderButton(buttonHost, { theme: "outline", size: "large", text: "continue_with", locale: language });
    });
    return () => { active = false; buttonHost.replaceChildren(); };
  }, [attempt, clientId, connect, connected, language, router, scriptReady]);

  if (!clientId) return null;

  return (
    <section className="mt-4 space-y-2 border-t border-emerald-100 pt-4">
      <Script src="https://accounts.google.com/gsi/client" strategy="afterInteractive" onReady={() => setScriptReady(true)}
        onError={() => setMessage("Google sign-in could not be loaded. You can still use your Gebere password.")} />
      {connect && <p className="font-semibold">{copy("Connect Google for future sign-ins")}</p>}
      <div ref={target} />
      {message && <p role="status" className="text-sm">{copy(message)}</p>}
    </section>
  );
}
