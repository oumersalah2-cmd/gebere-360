import { useCallback } from "react";
import { useApp } from "@/context/AppContext";
import messages from "./messages.json";

const catalog: Record<string, string[]> = messages;

// Translate display strings only. Submitted values and identifiers stay canonical.
export function useCopy() {
  const { language } = useApp();
  return useCallback(<T,>(value: T): T | string => {
    if (language === "en" || typeof value !== "string") return value;
    return catalog[value]?.[language === "om" ? 0 : 1] ?? value;
  }, [language]);
}
