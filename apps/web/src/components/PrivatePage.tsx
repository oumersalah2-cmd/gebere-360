"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useDiagnosisSessionScope } from "@/lib/use-session";
import { apiRequest, getAuthToken, isDemoMode } from "@/lib/api-client";
import { useCopy } from "@/lib/use-copy";

export default function PrivatePage({path, children}: {path:string; children:React.ReactNode}) {
  const scope = useDiagnosisSessionScope();
  return <Check key={scope+path} path={path}>{children}</Check>;
}

function Check({path, children}: {path:string; children:React.ReactNode}) {
  const copy = useCopy();
  const [state,setState] = useState("checking");
  const [attempt,retry] = useState(0);
  useEffect(() => {
    let active = true;
    async function verify() {
      if (isDemoMode()) { setState("verified"); return; }
      if (!getAuthToken()) { setState("denied"); return; }
      const session = await apiRequest<{role:string}>("/auth/me");
      if (!active) return;
      if (!session.success || !session.data) {
        setState(session.error?.code === "UNAUTHORIZED" ? "denied" : "unavailable");
        return;
      }
      setState(path.startsWith("/admin/") && session.data.role !== "admin" ? "restricted" : "verified");
    }
    void verify();
    return () => { active = false; };
  }, [attempt, path]);
  if (state === "verified") return children;
  if (state === "unavailable" || state === "restricted") {
    return <div role="alert" className="mx-auto max-w-md space-y-4 rounded-3xl bg-white p-6 text-center">
      {state === "restricted" ? <>
        <p>{copy("Only administrators can review private photos.")}</p>
        <Link className="inline-flex min-h-12 items-center font-bold text-emerald-900" href="/gebere-vision-ai">Gebere Vision AI</Link>
      </> : <>
        <p>{copy("Could not check your sign-in. Check your connection and try again.")}</p>
        <button className="rounded-xl bg-emerald-900 px-6 py-3 font-bold text-white"
          onClick={() => { setState("checking"); retry(n=>n+1); }}>{copy("Retry Connection")}</button>
      </>}
    </div>;
  }
  return <div className="mx-auto max-w-md rounded-3xl bg-white p-8 text-center shadow-sm" role="status">
    {state === "checking" ? copy("Checking your session…") : <>
      <p className="mb-6">{copy("Sign in to access your private farm records.")}</p>
      <Link className="inline-block rounded-xl bg-emerald-900 px-6 py-3 font-bold text-white" href={"/auth/login?next="+encodeURIComponent(path.slice(1))}>{copy("Sign in")}</Link>
    </>}
  </div>;
}
