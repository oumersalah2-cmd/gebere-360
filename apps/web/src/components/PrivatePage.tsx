"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useDiagnosisSessionScope } from "@/lib/use-session";
import { apiRequest, getAuthToken, isDemoMode } from "@/lib/api-client";
import { useCopy } from "@/lib/use-copy";

export default function PrivatePage({path, children}: {path:string; children:React.ReactNode}) {
  const scope = useDiagnosisSessionScope();
  return <Check key={scope} path={path}>{children}</Check>;
}

function Check({path, children}: {path:string; children:React.ReactNode}) {
  const copy = useCopy();
  const [state,setState] = useState("checking");
  useEffect(() => {
    let active = true;
    async function verify() {
      const valid = isDemoMode() || (getAuthToken() && (await apiRequest("/auth/me")).success);
      if (active) setState(valid ? "verified" : "denied");
    }
    void verify();
    return () => { active = false; };
  }, []);
  if (state === "verified") return children;
  return <div className="mx-auto max-w-md rounded-3xl bg-white p-8 text-center shadow-sm" role="status">
    {state === "checking" ? copy("Checking your session…") : <>
      <p className="mb-6">{copy("Sign in to access your private farm records.")}</p>
      <Link className="inline-block rounded-xl bg-emerald-900 px-6 py-3 font-bold text-white" href={"/auth/login?next="+encodeURIComponent(path.slice(1))}>{copy("Sign in")}</Link>
    </>}
  </div>;
}
