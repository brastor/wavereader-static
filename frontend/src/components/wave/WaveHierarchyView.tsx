"use client";

import { WaveLayer } from "@/lib/api";
import { DIRECTION_ARROWS } from "@/lib/constants";
import WaveGauge from "./WaveGauge";
import RegimeIndicator from "./RegimeIndicator";
import { useLang } from "@/contexts/LanguageContext";

interface Props {
  ticker: string;
  layers: WaveLayer[];
  alignmentScore: number | null;
  agreementRatio: number | null;
  overallDirection: string | null;
  explanation?: string | null;
  gradeKey?: string | null;
}

function directionColor(direction: string | null): string {
  switch (direction) {
    case "bull":  return "text-green-500";
    case "bear":  return "text-red-500";
    default:      return "text-yellow-500";
  }
}

const TF_LABEL_KEY: Record<string, "tf_M_label" | "tf_W_label" | "tf_D_label" | "tf_60m_label" | "tf_15m_label" | "tf_5m_label"> = {
  M: "tf_M_label", W: "tf_W_label", D: "tf_D_label",
  "60m": "tf_60m_label", "15m": "tf_15m_label", "5m": "tf_5m_label",
};

const TF_CANDLE_KEY: Record<string, "tf_M_candle" | "tf_W_candle" | "tf_D_candle" | "tf_60m_candle" | "tf_15m_candle" | "tf_5m_candle"> = {
  M: "tf_M_candle", W: "tf_W_candle", D: "tf_D_candle",
  "60m": "tf_60m_candle", "15m": "tf_15m_candle", "5m": "tf_5m_candle",
};

export default function WaveHierarchyView({
  ticker,
  layers,
  alignmentScore,
  agreementRatio,
  overallDirection,
  explanation,
  gradeKey,
}: Props) {
  const { ta, lang } = useLang();
  const displayExplanation = lang !== "ko" && gradeKey
    ? ta(`grade_${gradeKey}_advice` as Parameters<typeof ta>[0])
    : explanation;

  const alignedCount = agreementRatio != null ? Math.round(agreementRatio * layers.length) : null;
  const summaryArrow = overallDirection === "bull" ? "▲" : overallDirection === "bear" ? "▼" : "━";
  const summaryColor = overallDirection === "bull" ? "text-green-500" : overallDirection === "bear" ? "text-red-500" : "text-yellow-500";
  const summaryLabel = overallDirection === "bull" ? ta("dir_bull") : overallDirection === "bear" ? ta("dir_bear") : ta("dir_neutral");

  return (
    <div className="w-full overflow-hidden rounded-xl border border-gray-200 bg-white dark:border-gray-800 dark:bg-gray-900">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-gray-100 px-4 py-3 dark:border-gray-800">
        <h2 className="text-sm font-semibold text-gray-900 dark:text-white">
          {ta("wave_hierarchy_title")}
        </h2>
        {overallDirection && alignedCount != null ? (
          <span className={`flex items-center gap-1 text-xs font-semibold ${summaryColor}`}>
            {summaryArrow} {summaryLabel}
            <span className="font-normal text-gray-400">· {alignedCount}/{layers.length}</span>
          </span>
        ) : (
          <span className="text-xs text-gray-400">{ticker}</span>
        )}
      </div>

      {/* Wave layers */}
      <div className="px-3 pb-3 sm:px-4">
        {layers.map((layer) => (
          <div
            key={layer.timeframe}
            className="flex items-center gap-2 border-b border-gray-100 py-2.5 last:border-0 dark:border-gray-800"
          >
            {/* Timeframe label — fixed width, shrink-0 */}
            <div className="w-[78px] shrink-0 sm:w-[108px]">
              <div className="truncate text-[11px] font-medium text-gray-700 sm:text-[13px] dark:text-gray-300">
                {TF_LABEL_KEY[layer.timeframe] ? ta(TF_LABEL_KEY[layer.timeframe]) : layer.timeframe}
              </div>
              <div className="text-[10px] text-gray-400 sm:text-[11px]">
                {TF_CANDLE_KEY[layer.timeframe] ? ta(TF_CANDLE_KEY[layer.timeframe]) : layer.timeframe}
              </div>
            </div>

            {/* Regime bar — takes all remaining space */}
            <div className="min-w-0 flex-1">
              <RegimeIndicator score={layer.regime_score} showLabels={false} />
            </div>

            {/* Direction — fixed width, shrink-0 */}
            <div className={`flex w-[60px] shrink-0 items-center gap-0.5 text-[11px] font-semibold sm:w-[80px] sm:text-[13px] ${directionColor(layer.direction)}`}>
              <span>{DIRECTION_ARROWS[layer.direction || "neutral"]}</span>
              <span className="truncate">{ta(layer.direction === "bull" ? "dir_bull" : layer.direction === "bear" ? "dir_bear" : "dir_neutral")}</span>
            </div>

            {/* Confidence — fixed width, shrink-0 */}
            <div className="w-[32px] shrink-0 text-right font-mono text-[10px] text-gray-500 sm:w-[44px] sm:text-[11px]">
              {layer.confidence != null ? `${Math.round(layer.confidence * 100)}%` : "-"}
            </div>
          </div>
        ))}
      </div>

      {/* Alignment gauge */}
      {agreementRatio != null && (
        <div className="border-t border-gray-100 px-4 py-3 dark:border-gray-800">
          <WaveGauge
            agreementRatio={agreementRatio}
            alignmentScore={alignmentScore}
            direction={overallDirection}
          />
        </div>
      )}

      {/* AI comment */}
      {displayExplanation && (
        <div className="mx-4 mb-3 rounded-lg bg-gray-50 px-3 py-2.5 text-sm text-gray-700 dark:bg-gray-800 dark:text-gray-300">
          {displayExplanation}
        </div>
      )}
    </div>
  );
}
