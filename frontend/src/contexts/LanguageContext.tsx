"use client";

import { createContext, useContext, useState, useEffect, ReactNode } from "react";
import { translations, type TKey } from "@/lib/i18n";
import { getAnalysisTrans, type AnalysisKey } from "@/lib/i18n-analysis";

export type Lang = "ko" | "en" | "ja";

interface LangContextValue {
  lang: Lang;
  setLang: (lang: Lang) => void;
  /** Translate a page-level key */
  t: (key: TKey) => string;
  /** Translate an analysis-panel key */
  ta: (key: AnalysisKey) => string;
}

const LangContext = createContext<LangContextValue>({
  lang: "ko",
  setLang: () => {},
  t: (key) => translations.ko[key],
  ta: (key) => getAnalysisTrans("ko")[key],
});

function detectLang(): Lang {
  const nav = navigator.language || "";
  if (nav.startsWith("ko")) return "ko";
  if (nav.startsWith("ja")) return "ja";
  return "en";
}

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>("ko");

  useEffect(() => {
    const saved = localStorage.getItem("wavereader_lang") as Lang | null;
    if (saved === "ko" || saved === "en" || saved === "ja") {
      setLangState(saved);
    } else {
      const detected = detectLang();
      setLangState(detected);
      localStorage.setItem("wavereader_lang", detected);
    }
  }, []);

  const setLang = (l: Lang) => {
    setLangState(l);
    localStorage.setItem("wavereader_lang", l);
  };

  const t = (key: TKey): string => translations[lang][key] ?? translations.ko[key];
  const ta = (key: AnalysisKey): string => getAnalysisTrans(lang)[key] ?? getAnalysisTrans("ko")[key];

  return (
    <LangContext.Provider value={{ lang, setLang, t, ta }}>
      {children}
    </LangContext.Provider>
  );
}

export const useLang = () => useContext(LangContext);
