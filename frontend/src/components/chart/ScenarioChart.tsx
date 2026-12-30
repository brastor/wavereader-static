"use client";

import { useLang } from "@/contexts/LanguageContext";
import type { AnalysisKey } from "@/lib/i18n-analysis";

interface Scenario {
  type: "optimistic" | "base" | "pessimistic";
  probability: number;
  targetHigh: number;
  targetLow: number;
  description: string;
  conditions: string[];
}

type Lang = "ko" | "en" | "ja";

const SCENARIO_TEXT: Record<
  Scenario["type"],
  Record<Lang, { description: string; conditions: string[] }>
> = {
  optimistic: {
    ko: {
      description: "주봉 저항선 돌파 시 상승 추세 가속",
      conditions: ["외국인 순매수 전환", "업종 강세 지속", "거래량 증가"],
    },
    en: {
      description: "Uptrend accelerates on weekly resistance breakout",
      conditions: ["Foreign net buying turns positive", "Sector strength continues", "Volume increasing"],
    },
    ja: {
      description: "週足レジスタンス突破で上昇トレンド加速",
      conditions: ["外国人の純買い転換", "セクター強気継続", "出来高増加"],
    },
  },
  base: {
    ko: {
      description: "현재 박스권 유지 — 단기 횡보 예상",
      conditions: ["기존 지지/저항선 유지", "수급 중립"],
    },
    en: {
      description: "Range-bound consolidation — sideways in near term",
      conditions: ["Support/resistance levels holding", "Neutral supply-demand"],
    },
    ja: {
      description: "現在のボックス圏維持 — 短期横ばい予想",
      conditions: ["既存のサポート/レジスタンス維持", "需給中立"],
    },
  },
  pessimistic: {
    ko: {
      description: "주봉 지지선 이탈 시 추가 하락",
      conditions: ["외국인 매도 지속", "업종 약세 전환", "거래량 감소"],
    },
    en: {
      description: "Further decline if weekly support breaks",
      conditions: ["Foreign selling continues", "Sector turns weak", "Volume decreasing"],
    },
    ja: {
      description: "週足サポート割れで追加下落",
      conditions: ["外国人の売り継続", "セクター弱気転換", "出来高減少"],
    },
  },
};

interface Props {
  ticker: string;
  currentPrice: number;
  scenarios: Scenario[];
}

const SCENARIO_CONFIG: Record<Scenario["type"], { icon: string; labelKey: AnalysisKey; color: string }> = {
  optimistic: { icon: "📈", labelKey: "scenario_optimistic", color: "border-green-200 bg-green-50 dark:border-green-800 dark:bg-green-950" },
  base:       { icon: "📊", labelKey: "scenario_base",       color: "border-blue-200 bg-blue-50 dark:border-blue-800 dark:bg-blue-950" },
  pessimistic:{ icon: "📉", labelKey: "scenario_pessimistic",color: "border-red-200 bg-red-50 dark:border-red-800 dark:bg-red-950" },
};

export default function ScenarioChart({ ticker, currentPrice, scenarios }: Props) {
  const { ta, lang } = useLang();
  const l = (lang as Lang) in SCENARIO_TEXT.base ? (lang as Lang) : "ko";

  return (
    <div className="rounded-xl border border-gray-200 bg-white p-6 dark:border-gray-800 dark:bg-gray-900">
      <div className="mb-4 flex items-center justify-between">
        <h3 className="text-lg font-bold text-gray-900 dark:text-white">
          {ta("scenario_title")}
        </h3>
        <span className="text-sm text-gray-500">{ta("scenario_subtitle")}</span>
      </div>

      <div className="mb-4 text-center">
        <span className="text-sm text-gray-500">{ta("scenario_current")}</span>
        <span className="ml-2 text-lg font-bold text-gray-900 dark:text-white">
          {currentPrice.toLocaleString()}{ta("scenario_currency")}
        </span>
      </div>

      <div className="space-y-3">
        {scenarios.map((s) => {
          const config = SCENARIO_CONFIG[s.type];
          const targetMid = (s.targetLow + s.targetHigh) / 2;
          const returnPct = currentPrice > 0 ? ((targetMid - currentPrice) / currentPrice) * 100 : null;
          const returnColor = returnPct != null && returnPct >= 0 ? "text-green-600 dark:text-green-400" : "text-red-600 dark:text-red-400";
          return (
            <div key={s.type} className={`rounded-lg border p-4 ${config.color}`}>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="text-lg">{config.icon}</span>
                  <span className="text-sm font-semibold">
                    {ta(config.labelKey)} {ta("scenario_suffix")}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  {returnPct != null && (
                    <span className={`text-sm font-bold ${returnColor}`}>
                      {returnPct >= 0 ? "+" : ""}{returnPct.toFixed(1)}%
                    </span>
                  )}
                  <span className="rounded-full bg-white/50 px-2 py-0.5 text-xs font-medium">
                    {Math.round(s.probability * 100)}%
                  </span>
                </div>
              </div>

              <p className="mt-2 text-sm opacity-80">{SCENARIO_TEXT[s.type][l].description}</p>

              <div className="mt-2 flex gap-4 text-xs">
                <span>
                  {ta("scenario_target")}: {s.targetLow.toLocaleString()} ~ {s.targetHigh.toLocaleString()}{ta("scenario_currency")}
                </span>
              </div>

              {SCENARIO_TEXT[s.type][l].conditions.length > 0 && (
                <ul className="mt-2 space-y-1">
                  {SCENARIO_TEXT[s.type][l].conditions.map((c, i) => (
                    <li key={i} className="text-xs opacity-60">• {c}</li>
                  ))}
                </ul>
              )}
            </div>
          );
        })}
      </div>

      <p className="mt-4 text-center text-[10px] text-gray-400">
        {ta("scenario_footer")}
      </p>
    </div>
  );
}
