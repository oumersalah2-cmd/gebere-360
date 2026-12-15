import { useSyncExternalStore } from "react";
import { getAuthToken } from "./api-client";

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
