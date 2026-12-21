import { useSyncExternalStore } from "react";
import { getAuthToken } from "./api-client";
import { diagnosisSessionScope } from "./diagnosis-flow";

function subscribe(refresh: () => void) {
  window.addEventListener("storage", refresh);
  window.addEventListener("gebere-session", refresh);
  return () => {
    window.removeEventListener("storage", refresh);
    window.removeEventListener("gebere-session", refresh);
  };
}

function hasSession() {
  try {
    return Boolean(getAuthToken());
  } catch {
    return false;
  }
}

export function useSession() {
  return useSyncExternalStore(subscribe, hasSession, () => false);
}

function getDiagnosisSessionScope() {
  try { return diagnosisSessionScope(getAuthToken()); }
  catch { return "guest"; }
}

export function useDiagnosisSessionScope() {
  return useSyncExternalStore(subscribe, getDiagnosisSessionScope, () => "guest");
}
