"use client";

import { staticFetch } from "@/lib/staticData";
import { useEffect, useState, useRef } from "react";
import {
  api,
  WaveHierarchy,
  EntryGrade,
  WaveOscillatorData,
  IntradayAnalysis,
  Stock,
  FundamentalRow,
  ScenarioData,
  stockDisplayName,
} from "@/lib/api";
import { useLang } from "@/contexts/LanguageContext";
import WaveHierarchyView from "@/components/wave/WaveHierarchyView";
import EntryGradeCard from "@/components/grade/EntryGradeCard";
import GradeExplanation from "@/components/grade/GradeExplanation";
import TradingChart, { VisibleRange } from "@/components/chart/TradingChart";
import ScenarioChart from "@/components/chart/ScenarioChart";
import WaveOscillator from "@/components/chart/WaveOscillator";
import IntradayPanel from "@/components/wave/IntradayPanel";
import FundamentalDetailPanel from "./FundamentalDetailPanel";

type TabKey = "wave" | "fundamental";

interface Props {
  ticker: string;
  stockName?: string;
  /** Pass fundamentalData to enable the two-tab layout (기업분석 + 파동분석).
   *  Without it, only wave analysis content is shown (no tabs). */
  fundamentalData?: FundamentalRow;
  onClose: () => void;
  initialTab?: TabKey;
  onTabChange?: (tab: TabKey) => void;
}

function DirectionScale({ direction }: { direction: string | null }) {
  const { ta } = useLang();
  const pills = [
    { key: "bear",    label: ta("dir_bear"),    activeClass: "bg-red-500 text-white" },
    { key: "neutral", label: ta("dir_neutral"), activeClass: "bg-amber-400 text-white" },
    { key: "bull",    label: ta("dir_bull"),    activeClass: "bg-green-500 text-white" },
  ];
  return (
    <div className="flex gap-0.5">
      {pills.map((p) => (
        <span
          key={p.key}
          className={`rounded px-1.5 py-0.5 text-[9px] font-medium ${
            direction === p.key ? p.activeClass : "bg-gray-100 text-gray-400 dark:bg-gray-800 dark:text-gray-500"
          }`}
        >
          {p.label}
        </span>
      ))}
    </div>
  );
}

const TF_CANDLE_KEYS: Record<string, string> = {
  M: "tf_M_candle", W: "tf_W_candle", D: "tf_D_candle",
  "60m": "tf_60m_candle", "15m": "tf_15m_candle", "5m": "tf_5m_candle",
};

const TF_ORDER = ["M", "W", "D", "60m", "15m", "5m"];

const GRADE_COLORS = {
  A: {
    bg: "bg-green-500",
    text: "text-green-600 dark:text-green-400",
    light: "bg-green-50 dark:bg-green-950/30",
    border: "border-green-200 dark:border-green-800",
  },
  B: {
    bg: "bg-blue-500",
    text: "text-blue-600 dark:text-blue-400",
    light: "bg-blue-50 dark:bg-blue-950/30",
    border: "border-blue-200 dark:border-blue-800",
  },
  C: {
    bg: "bg-amber-500",
    text: "text-amber-600 dark:text-amber-400",
    light: "bg-amber-50 dark:bg-amber-950/30",
    border: "border-amber-200 dark:border-amber-800",
  },
  D: {
    bg: "bg-red-500",
    text: "text-red-600 dark:text-red-400",
    light: "bg-red-50 dark:bg-red-950/30",
    border: "border-red-200 dark:border-red-800",
  },
};

export default function StockAnalysisPanel({
  ticker,
  stockName,
  fundamentalData,
  onClose,
  initialTab,
  onTabChange,
}: Props) {
  const { ta, t, lang } = useLang();
  const panelRef = useRef<HTMLDivElement>(null);
  const [stock, setStock] = useState<Stock | null>(null);
  const [wave, setWave] = useState<WaveHierarchy | null>(null);
  const [grade, setGrade] = useState<EntryGrade | null>(null);
  const [oscillator, setOscillator] = useState<WaveOscillatorData | null>(null);
  const [intraday, setIntraday] = useState<IntradayAnalysis | null>(null);
  const [scenarioData, setScenarioData] = useState<ScenarioData | null>(null);
  const [chartData, setChartData] = useState<any[]>([]);
  const [chartTimeframe, setChartTimeframe] = useState("D");
  const [visibleRange, setVisibleRange] = useState<VisibleRange | null>(null);
  const [loading, setLoading] = useState(true);
  const [chartLoading, setChartLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<TabKey>(
    initialTab ?? (fundamentalData ? "fundamental" : "wave")
  );

  const hasTabs = !!fundamentalData;

  useEffect(() => {
    if (!hasTabs && panelRef.current) {
      setTimeout(() => {
        panelRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
      }, 50);
    }
  }, [hasTabs]);

  useEffect(() => {
    let cancelled = false;
    async function fetchData() {
      setLoading(true);
      try {
        const [stockData, waveData, gradeData] = await Promise.all([
          api.stocks.get(ticker),
          api.wave.hierarchy(ticker),
          api.grade.get(ticker),
        ]);
        if (cancelled) return;
        setStock(stockData);
        setWave(waveData);
        setGrade(gradeData);
        api.wave
          .intraday(ticker)
          .then((d) => { if (!cancelled) setIntraday(d); })
          .catch(() => null);
      } catch {
        // non-critical
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    fetchData();
    return () => { cancelled = true; };
  }, [ticker]);

  useEffect(() => {
    let cancelled = false;
    setChartLoading(true);
    async function fetchChart() {
      try {
        const [ohlcvRes, oscData] = await Promise.all([
          staticFetch(`/api/v1/stocks/${ticker}/ohlcv?timeframe=${chartTimeframe}&limit=200`),
          api.wave.oscillator(ticker, chartTimeframe).catch(() => null),
        ]);
        if (cancelled) return;
        if (ohlcvRes.ok) {
          setChartData(await ohlcvRes.json());
        } else {
          setChartData([]);
        }
        setOscillator(oscData);
        api.scenarios.get(ticker).then((d) => { if (!cancelled) setScenarioData(d); }).catch(() => null);
      } catch {
        if (!cancelled) setChartData([]);
      } finally {
        if (!cancelled) setChartLoading(false);
      }
    }
    fetchChart();
    return () => { cancelled = true; };
  }, [ticker, chartTimeframe]);

  const currentPrice = chartData.length > 0 ? chartData[chartData.length - 1].close : null;

  const gradeDetail = wave?.layers
    ? {
        monthly: {
          direction: wave.layers.find((l) => l.timeframe === "M")?.direction || "neutral",
          score: wave.layers.find((l) => l.timeframe === "M")?.regime_score || 0,
        },
        weekly: {
          direction: wave.layers.find((l) => l.timeframe === "W")?.direction || "neutral",
          score: wave.layers.find((l) => l.timeframe === "W")?.regime_score || 0,
        },
        daily: {
          direction: wave.layers.find((l) => l.timeframe === "D")?.direction || "neutral",
          score: wave.layers.find((l) => l.timeframe === "D")?.regime_score || 0,
        },
      }
    : null;

  const scenarios = scenarioData?.scenarios.map((s) => ({
    type: s.type,
    probability: s.probability,
    targetLow: s.target_low,
    targetHigh: s.target_high,
    description: s.description,
    conditions: s.conditions,
  })) ?? [];

  const displayName =
    stockName || (stock ? stockDisplayName(stock, lang) : null) || ticker;

  /* ── hasTabs shared wave content ── */
  const waveContent = (
    <>
      {grade && <EntryGradeCard grade={grade} />}
      {grade && gradeDetail && (
        <GradeExplanation grade={grade.grade} detail={gradeDetail} />
      )}
      {wave && (
        <WaveHierarchyView
          ticker={ticker}
          layers={wave.layers}
          alignmentScore={wave.alignment_score}
          agreementRatio={wave.agreement_ratio}
          overallDirection={wave.overall_direction}
          explanation={grade?.explanation}
          gradeKey={grade?.grade}
        />
      )}
      <TradingChart
        ticker={ticker}
        data={chartData}
        timeframe={chartTimeframe}
        isLoading={chartLoading}
        onTimeframeChange={setChartTimeframe}
        onVisibleRangeChange={setVisibleRange}
      />
      {oscillator && oscillator.points.length > 0 && (
        <WaveOscillator data={oscillator} visibleRange={visibleRange} />
      )}
      {scenarioData && scenarios.length > 0 && (
        <ScenarioChart
          ticker={ticker}
          currentPrice={scenarioData.current_price}
          scenarios={scenarios}
        />
      )}
      {intraday && <IntradayPanel data={intraday} />}
    </>
  );

  const TABS: { key: TabKey; label: string }[] = [
    { key: "fundamental", label: ta("panel_tab_fundamental") },
    { key: "wave", label: ta("panel_tab_wave") },
  ];

  /* ══════════════════════════════════════════
     INLINE DASHBOARD PANEL  (!hasTabs branch)
     ══════════════════════════════════════════ */
  if (!hasTabs) {
    const gc = grade?.grade
      ? GRADE_COLORS[grade.grade as keyof typeof GRADE_COLORS]
      : null;

    const layerMap: Record<string, { direction: string | null; regime_score: number | null }> = {};
    if (wave) {
      for (const l of wave.layers) layerMap[l.timeframe] = l;
    }

    const l4 = intraday?.l4_detail as any;
    const l5 = intraday?.l5_detail as any;

    const overallDir = wave?.overall_direction;
    const alignPct = Math.round(
      ((wave?.alignment_score ?? grade?.mtf_alignment ?? 0)) * 100
    );

    return (
      <div
        ref={panelRef}
        className="rounded-xl border border-gray-200 bg-white dark:border-gray-800 dark:bg-gray-900 overflow-hidden"
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-gray-200 px-4 py-3 dark:border-gray-700">
          <div className="flex items-center gap-2 min-w-0 flex-wrap">
            <h2 className="truncate text-base font-bold text-gray-900 dark:text-white">
              {displayName}
            </h2>
            <span className="shrink-0 text-xs text-gray-400">({ticker})</span>
            {grade && gc && (
              <span
                className={`shrink-0 rounded px-2 py-0.5 text-xs font-bold text-white ${gc.bg}`}
              >
                {grade.grade}
              </span>
            )}
            {currentPrice && (
              <span className="shrink-0 text-sm font-semibold text-gray-700 dark:text-gray-300">
                {currentPrice.toLocaleString()}
              </span>
            )}
          </div>
          <button
            onClick={onClose}
            className="ml-2 shrink-0 rounded-lg p-1.5 text-gray-400 hover:bg-gray-100 hover:text-gray-600 dark:hover:bg-gray-800"
          >
            <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M6 18L18 6M6 6l12 12"
              />
            </svg>
          </button>
        </div>

        {loading ? (
          <div className="flex items-center justify-center py-16">
            <div className="animate-pulse text-sm text-gray-400">{ta("panel_loading")}</div>
          </div>
        ) : (
          <div className="p-4 space-y-4">
            {/* Grade + progress bars */}
            {grade && gc && (
              <div className={`rounded-xl border p-4 ${gc.light} ${gc.border}`}>
                <div className="flex items-center gap-3">
                  <div
                    className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl text-2xl font-black text-white ${gc.bg}`}
                  >
                    {grade.grade}
                  </div>
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-gray-900 dark:text-white">
                      {overallDir === "bull"
                        ? ta("panel_wave_up")
                        : overallDir === "bear"
                        ? ta("panel_wave_down")
                        : ta("panel_wave_neutral")}
                    </div>
                    {(grade.explanation || lang !== "ko") && (
                      <p className="mt-0.5 text-xs text-gray-500 line-clamp-2">
                        {lang !== "ko"
                          ? ta(`grade_${grade.grade}_advice` as any)
                          : grade.explanation}
                      </p>
                    )}
                  </div>
                </div>

                <div className="mt-3 space-y-2">
                  {grade.tb_probability != null && (
                    <div>
                      <div className="mb-1 flex items-center justify-between">
                        <span className="text-xs text-gray-500">{ta("grade_tb_prob")}</span>
                        <span className={`text-xs font-bold ${gc.text}`}>
                          {Math.round(grade.tb_probability * 100)}%
                        </span>
                      </div>
                      <div className="h-2 w-full rounded-full bg-white/60 dark:bg-gray-700">
                        <div
                          className={`h-2 rounded-full ${gc.bg}`}
                          style={{ width: `${Math.round(grade.tb_probability * 100)}%` }}
                        />
                      </div>
                    </div>
                  )}
                  {alignPct > 0 && (
                    <div>
                      <div className="mb-1 flex items-center justify-between">
                        <span className="text-xs text-gray-500">{ta("grade_mtf_align")}</span>
                        <span className={`text-xs font-bold ${gc.text}`}>{alignPct}%</span>
                      </div>
                      <div className="h-2 w-full rounded-full bg-white/60 dark:bg-gray-700">
                        <div
                          className={`h-2 rounded-full ${gc.bg}`}
                          style={{ width: `${alignPct}%` }}
                        />
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Grade explanation */}
            {grade && gradeDetail && (
              <GradeExplanation grade={grade.grade} detail={gradeDetail} />
            )}

            {/* Timeframe direction rows */}
            {wave && wave.layers.length > 0 && (
              <div className="rounded-xl border border-gray-200 dark:border-gray-800 overflow-hidden">
                <div className="border-b border-gray-100 dark:border-gray-800 bg-gray-50 dark:bg-gray-900/50 px-4 py-2">
                  <span className="text-xs font-medium text-gray-500">{ta("panel_mtf_title")}</span>
                </div>
                <div className="divide-y divide-gray-100 dark:divide-gray-800">
                  {TF_ORDER.map((tf) => {
                    const layer = layerMap[tf];
                    if (!layer) return null;
                    const pct = Math.round(Math.abs(layer.regime_score ?? 0) * 100);
                    const dir = layer.direction ?? "neutral";
                    const dirLabel = ta(`dir_${dir}` as any);
                    const dirColor =
                      dir === "bull"
                        ? "text-green-500"
                        : dir === "bear"
                        ? "text-red-500"
                        : "text-amber-500";
                    return (
                      <div key={tf} className="flex items-center gap-2 px-3 py-2">
                        <span className="w-8 shrink-0 text-xs font-medium text-gray-500 dark:text-gray-400">
                          {ta(TF_CANDLE_KEYS[tf] as any)}
                        </span>
                        <div className="flex-1 min-w-0">
                          <DirectionScale direction={dir} />
                        </div>
                        <span className={`shrink-0 text-xs font-medium ${dirColor}`}>
                          {pct}%
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* 단기 신호 추정 */}
            {intraday && (intraday.l4_momentum || intraday.l5_timing) && (
              <div className="rounded-xl border border-gray-200 dark:border-gray-800 overflow-hidden">
                <div className="border-b border-gray-100 dark:border-gray-800 bg-gray-50 dark:bg-gray-900/50 px-4 py-2">
                  <span className="text-xs font-medium text-gray-500">{ta("intraday_title")}</span>
                </div>
                <div className="p-4 space-y-4">
                  {/* L4 */}
                  {intraday.l4_momentum && (
                    <div>
                      <div className="mb-2 flex items-center gap-2">
                        <span className="rounded bg-blue-100 px-1.5 py-0.5 text-[10px] font-bold text-blue-600 dark:bg-blue-900 dark:text-blue-300">
                          L4
                        </span>
                        <span className="text-xs text-gray-600 dark:text-gray-400">
                          {ta("l4_momentum")} ({ta("l4_candle")})
                        </span>
                        <span
                          className={`ml-auto text-xs font-medium ${
                            intraday.l4_momentum.direction === "bull"
                              ? "text-green-500"
                              : intraday.l4_momentum.direction === "bear"
                              ? "text-red-500"
                              : "text-amber-500"
                          }`}
                        >
                          {ta(`dir_${intraday.l4_momentum.direction ?? "neutral"}` as any)}
                        </span>
                      </div>
                      {l4 && (
                        <>
                          <div className="flex gap-2">
                            <div className="flex-1 rounded-lg bg-gray-50 dark:bg-gray-800 px-2 py-1.5 text-center">
                              <div className="text-[9px] text-gray-400">{ta("l4_vol_short")}</div>
                              <div className="text-xs font-semibold text-gray-900 dark:text-white">
                                {typeof l4.vol_ratio === "number" ? `${l4.vol_ratio.toFixed(1)}x` : "-"}
                              </div>
                            </div>
                            <div className="flex-1 rounded-lg bg-gray-50 dark:bg-gray-800 px-2 py-1.5 text-center">
                              <div className="text-[9px] text-gray-400">RSI</div>
                              <div className="text-xs font-semibold text-gray-900 dark:text-white">
                                {typeof l4.rsi === "number" ? Math.round(l4.rsi * 100) : "-"}
                              </div>
                            </div>
                            <div className="flex-1 rounded-lg bg-gray-50 dark:bg-gray-800 px-2 py-1.5 text-center">
                              <div className="text-[9px] text-gray-400">{ta("l4_confidence")}</div>
                              <div className="text-xs font-semibold text-gray-900 dark:text-white">
                                {typeof intraday.l4_momentum.confidence === "number"
                                  ? `${Math.round(intraday.l4_momentum.confidence * 100)}%`
                                  : "-"}
                              </div>
                            </div>
                          </div>
                          {typeof l4.momentum_score === "number" && (
                            <div className="mt-2">
                              <div className="mb-1 flex justify-between">
                                <span className="text-[10px] text-gray-400">{ta("l4_momentum_short")}</span>
                                <span className="text-[10px] text-gray-500">
                                  {Math.round(l4.momentum_score * 100)}%
                                </span>
                              </div>
                              <div className="h-1.5 w-full rounded-full bg-gray-200 dark:bg-gray-700">
                                <div
                                  className={`h-1.5 rounded-full ${
                                    intraday.l4_momentum.direction === "bull"
                                      ? "bg-green-500"
                                      : intraday.l4_momentum.direction === "bear"
                                      ? "bg-red-500"
                                      : "bg-amber-400"
                                  }`}
                                  style={{ width: `${Math.round(l4.momentum_score * 100)}%` }}
                                />
                              </div>
                            </div>
                          )}
                        </>
                      )}
                    </div>
                  )}

                  {/* L5 */}
                  {intraday.l5_timing && (
                    <div className="border-t border-gray-100 dark:border-gray-800 pt-3">
                      <div className="mb-2 flex items-center gap-2">
                        <span className="rounded bg-purple-100 px-1.5 py-0.5 text-[10px] font-bold text-purple-600 dark:bg-purple-900 dark:text-purple-300">
                          L5
                        </span>
                        <span className="text-xs text-gray-600 dark:text-gray-400">
                          {ta("l5_timing")} ({ta("l5_candle")})
                        </span>
                        <span
                          className={`ml-auto text-xs font-medium ${
                            intraday.l5_timing.direction === "bull"
                              ? "text-green-500"
                              : intraday.l5_timing.direction === "bear"
                              ? "text-red-500"
                              : "text-amber-500"
                          }`}
                        >
                          {ta(`dir_${intraday.l5_timing.direction ?? "neutral"}` as any)}
                        </span>
                      </div>
                      <div className="flex items-center justify-between">
                        <div>
                          <span className="text-[10px] text-gray-400">{ta("panel_entry_signal")}: </span>
                          <span
                            className={`text-xs font-medium ${
                              intraday.entry_signal === "strong"
                                ? "text-green-600"
                                : intraday.entry_signal === "moderate"
                                ? "text-blue-600"
                                : intraday.entry_signal === "weak"
                                ? "text-yellow-600"
                                : "text-gray-400"
                            }`}
                          >
                            {intraday.entry_signal === "strong"
                              ? ta("signal_strong_label")
                              : intraday.entry_signal === "moderate"
                              ? ta("signal_moderate_label")
                              : intraday.entry_signal === "weak"
                              ? ta("signal_weak_label")
                              : ta("signal_none_label")}
                          </span>
                        </div>
                        {l5?.signal_strength && (
                          <span
                            className={`rounded-full px-2.5 py-1 text-[10px] font-medium ${
                              l5.signal_strength === "strong"
                                ? "bg-green-100 text-green-700 dark:bg-green-900 dark:text-green-300"
                                : l5.signal_strength === "moderate"
                                ? "bg-blue-100 text-blue-700 dark:bg-blue-900 dark:text-blue-300"
                                : l5.signal_strength === "weak"
                                ? "bg-yellow-100 text-yellow-700 dark:bg-yellow-900 dark:text-yellow-300"
                                : "bg-gray-100 text-gray-500"
                            }`}
                          >
                            {l5.signal_strength === "strong"
                              ? t("signal_strong")
                              : l5.signal_strength === "moderate"
                              ? t("signal_moderate")
                              : l5.signal_strength === "weak"
                              ? t("signal_weak")
                              : "-"}
                          </span>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Chart */}
            <TradingChart
              ticker={ticker}
              data={chartData}
              timeframe={chartTimeframe}
              isLoading={chartLoading}
              onTimeframeChange={setChartTimeframe}
              onVisibleRangeChange={setVisibleRange}
            />

            {oscillator && oscillator.points.length > 0 && (
              <WaveOscillator data={oscillator} visibleRange={visibleRange} />
            )}

            {/* Scenario simulation */}
            {scenarioData && scenarios.length > 0 && (
              <ScenarioChart
                ticker={ticker}
                currentPrice={scenarioData.current_price}
                scenarios={scenarios}
              />
            )}
          </div>
        )}
      </div>
    );
  }

  /* ══════════════════════════════════════════
     ORIGINAL hasTabs LAYOUT (기업분석 page)
     ══════════════════════════════════════════ */
  return (
    <div className="flex min-w-0 flex-col">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-gray-200 px-3 py-2.5 sm:px-4 sm:py-3 dark:border-gray-700">
        <div className="flex items-center gap-1.5 sm:gap-2 min-w-0">
          <h2 className="truncate text-base sm:text-lg font-bold text-gray-900 dark:text-white">
            {displayName}
          </h2>
          <span className="hidden sm:inline shrink-0 text-sm text-gray-400">({ticker})</span>
          {grade && (
            <span
              className={`shrink-0 rounded px-2 py-0.5 text-xs font-bold ${
                grade.grade === "A"
                  ? "bg-green-100 text-green-700 dark:bg-green-900 dark:text-green-300"
                  : grade.grade === "B"
                  ? "bg-blue-100 text-blue-700 dark:bg-blue-900 dark:text-blue-300"
                  : grade.grade === "C"
                  ? "bg-yellow-100 text-yellow-700 dark:bg-yellow-900 dark:text-yellow-300"
                  : "bg-red-100 text-red-700 dark:bg-red-900 dark:text-red-300"
              }`}
            >
              {grade.grade}
            </span>
          )}
          {currentPrice &&
            (() => {
              const mkt = stock?.market || fundamentalData?.market || "";
              const isUS = ["NASDAQ", "NYSE"].includes(mkt);
              const isJP = mkt === "TSE";
              const prefix = isUS ? "$" : isJP ? "¥" : "";
              const suffix = isUS || isJP ? "" : "원";
              return (
                <span className="shrink-0 text-sm font-semibold text-gray-700 dark:text-gray-300">
                  {prefix}
                  {currentPrice.toLocaleString()}
                  {suffix}
                </span>
              );
            })()}
        </div>
        <button
          onClick={onClose}
          className="ml-2 shrink-0 rounded-lg p-1.5 text-gray-400 hover:bg-gray-100 hover:text-gray-600 dark:hover:bg-gray-800 dark:hover:text-gray-300"
          title={ta("panel_close")}
        >
          <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M6 18L18 6M6 6l12 12"
            />
          </svg>
        </button>
      </div>

      {/* Tab bar */}
      <div className="flex border-b border-gray-200 px-4 dark:border-gray-700">
        {TABS.map((tab) => (
          <button
            key={tab.key}
            onClick={() => {
              setActiveTab(tab.key);
              onTabChange?.(tab.key);
            }}
            className={`px-4 py-2.5 text-sm font-medium transition ${
              activeTab === tab.key
                ? "border-b-2 border-blue-600 text-blue-600 dark:text-blue-400"
                : "text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-300"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Content */}
      <div className="min-w-0 overflow-hidden p-3 sm:p-4 space-y-3 sm:space-y-4">
        {loading ? (
          <div className="flex items-center justify-center py-20">
            <div className="animate-pulse text-gray-400">{ta("panel_loading")}</div>
          </div>
        ) : activeTab === "wave" ? (
          waveContent
        ) : (
          <>
            <FundamentalDetailPanel data={fundamentalData!} showAnnual />
            <TradingChart
              ticker={ticker}
              data={chartData}
              timeframe={chartTimeframe}
              onTimeframeChange={setChartTimeframe}
              onVisibleRangeChange={setVisibleRange}
            />
          </>
        )}
      </div>
    </div>
  );
}
