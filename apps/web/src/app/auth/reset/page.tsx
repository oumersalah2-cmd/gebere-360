"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowLeft, KeyRound, Mail } from "lucide-react";
import GoogleSignIn from "@/components/GoogleSignIn";
import { watchResetLink } from "@/lib/reset-link";
import { useCopy } from "@/lib/use-copy";
import { apiClient, apiRequest, clearAuthSession } from "@/lib/api-client";

type Methods = { recoveryConfigured: boolean; googleRecoveryConfigured?: boolean };
const primary = "flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#1b533d] p-3 font-semibold text-white disabled:opacity-60";
const field = "mt-2 block w-full rounded-xl border border-[#abc4b6] bg-white px-3 py-3 text-base text-gray-900 focus:outline-2 focus:outline-emerald-700";
const invalidLink = "This link has expired or was already used. Start again.";

export default function Reset() {
  const copy = useCopy();
  const [methods, setMethods] = useState<Methods>();
  const [verifiedEmail, setVerifiedEmail] = useState("");
  const [editing, setEditing] = useState(false);
  const [formId, setFormId] = useState(0);
  const [message, setMessage] = useState("");
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [attempt, retry] = useState(0);
  const proof = useRef("");
  const sending = useRef(false);
  const verified = useCallback((token: string, email: string) => {
    proof.current = token;
    setVerifiedEmail(email);
    setMessage("");
    setSent(false);
    setFormId(id => id + 1);
    setEditing(true);
  }, []);

  useEffect(() => {
    let generation = 0;
    const stop = watchResetLink(window, token => {
      const current = ++generation;
      if (token) {
        verified(token, "");
        return;
      }
      proof.current = "";
      setVerifiedEmail("");
      setSent(false);
      setEditing(false);
      setMessage(token === "" ? "Open the full reset link from your email." : "");
      void apiRequest<Methods>("/auth/status").then(({data}) => {
        if (current !== generation || proof.current) return;
        if (data) setMethods(data);
        else setMessage("Check your internet connection. We could not confirm the result.");
      });
    });
    return () => { generation++; stop(); };
  }, [attempt, verified]);

  function startOver() {
    proof.current = "";
    setVerifiedEmail("");
    setEditing(false);
    setSent(false);
    setMessage("");
    setMethods(undefined);
    retry(n => n + 1);
  }
  return (
    <div className="flex min-h-screen items-center justify-center p-4 text-[#183f30]">
      <section className="w-full max-w-md space-y-5 rounded-3xl border border-[#d7e4d7] bg-white p-6 shadow-lg sm:p-9">
        <div className="flex items-center gap-3 text-lg font-bold"><KeyRound aria-hidden="true" /> Gebere 360</div>
        <h1 className="text-2xl font-bold">{copy("Reset password")}</h1>
        {message && <p role="alert" className="rounded-xl bg-amber-50 p-3 text-amber-950">{copy(message)}</p>}
        {editing ? (
          <form key={formId} className="space-y-4" onSubmit={async event => {
            event.preventDefault();
            if (sending.current || !proof.current) return;
            const data = new FormData(event.currentTarget);
            const password = data.get("password");
            if (password !== data.get("confirm")) {
              setMessage("The passwords do not match. Type the same password twice.");
              return;
            }
            sending.current = true;
            setBusy(true);
            setMessage("");
            try {
              const submitted = proof.current;
              const result = await apiRequest("/auth/reset-password", {
                method:"POST", body: JSON.stringify({token: submitted, password}),
              }, false);
              if (submitted !== proof.current) return;
              if (!result.success) {
                if (result.error?.code === "BAD_REQUEST" || result.error?.code === "VALIDATION_ERROR") {
                  proof.current = "";
                  setMessage(invalidLink);
                } else setMessage(result.error?.message || "Reset failed.");
                return;
              }
              proof.current = "";
              clearAuthSession();
              try { sessionStorage.setItem("gebere-password-updated","yes"); } catch { /* Storage may be disabled. */ }
              window.location.replace("/auth/login");
            } finally {
              sending.current = false;
              setBusy(false);
            }
          }}>
            {verifiedEmail && <p className="break-all font-semibold">{verifiedEmail}</p>}
            <p>{copy("Use at least 8 characters. Your other devices will be signed out.")}</p>
            <label className="block font-medium">{copy("New password")}
              <input className={field} name="password" autoComplete="new-password" type="password" required minLength={8} maxLength={128}/>
            </label>
            <label className="block font-medium">{copy("Repeat new password")}
              <input className={field} name="confirm" autoComplete="new-password" type="password" required minLength={8} maxLength={128}/>
            </label>
            {message !== invalidLink && <button className={primary} type="submit" disabled={busy}>{busy ? "…" : copy("Save password")}</button>}
            <button type="button" disabled={busy} onClick={startOver} className="min-h-11 font-semibold underline">{copy("Start again")}</button>
          </form>
        ) : methods ? <>
          {methods.googleRecoveryConfigured && <div>
            <p>{copy("Choose the Google account you use for Gebere. Farmers can also verify the Gmail address they registered with.")}</p>
            <GoogleSignIn onRecovery={verified}/>
            <p className="mt-3 text-sm text-[#456451]">{copy("Staff must have connected Google in Profile before using this option.")}</p>
          </div>}
          {methods.recoveryConfigured ? <form className="space-y-4" onSubmit={async event => {
            event.preventDefault();
            if (sending.current) return;
            const email = String(new FormData(event.currentTarget).get("email") || "").trim();
            sending.current = true;
            setBusy(true);
            setMessage("");
            try {
              const result = await apiClient.forgotPassword(email);
              if (proof.current) return;
              if (result.success) setSent(true);
              else setMessage(result.error || "Unable to send reset link.");
            } finally {
              sending.current = false;
              setBusy(false);
            }
          }}>
            {sent ? <p role="status" className="rounded-xl bg-green-50 p-4">{copy("If registered, check your inbox and spam folder. Links expire in 15 minutes.")}</p> : <>
              <label className="block font-medium">{copy("Email")}
                <input className={field} name="email" autoComplete="email" type="email" required />
              </label>
              <button className={primary} type="submit" disabled={busy}><Mail size={18} aria-hidden="true"/>{busy ? "…" : copy("Send a reset link")}</button>
            </>}
          </form> : <p className="rounded-xl bg-[#f3f6ef] p-3 text-sm">{copy("Password reset emails are temporarily unavailable.")}</p>}
        </> : message ? <button className={primary} onClick={startOver}>{copy("Start again")}</button> :
          <p role="status">{copy("Checking recovery options…")}</p>}
        <Link href="/auth/login" className="inline-flex min-h-11 items-center gap-2 font-semibold underline">
          <ArrowLeft size={18} aria-hidden="true"/>{copy("Back to sign in")}
        </Link>
      </section>
    </div>
  );
}
