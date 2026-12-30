"use client";

import { staticFetch } from "@/lib/staticData";
import { useEffect, useState, useRef, useCallback } from "react";
import { useParams, useRouter } from "next/navigation";
import { api, WaveHierarchy, EntryGrade as EntryGradeType, IntradayAnalysis, WaveOscillatorData, Stock, ScenarioData, stockDisplayName } from "@/lib/api";
import WaveHierarchyView from "@/components/wave/WaveHierarchyView";
import EntryGradeCard from "@/components/grade/EntryGradeCard";
import GradeExplanation from "@/components/grade/GradeExplanation";
import TimeframeBadge from "@/components/wave/TimeframeBadge";
import TradingChart, { VisibleRange } from "@/components/chart/TradingChart";
import ScenarioChart from "@/components/chart/ScenarioChart";
import WaveOscillator from "@/components/chart/WaveOscillator";
import IntradayPanel from "@/components/wave/IntradayPanel";
import { useLang } from "@/contexts/LanguageContext";

export default function StockDetailPage() {
  const params = useParams();
  const router = useRouter();
  const ticker = params.ticker as string;
  const { t, lang } = useLang();

  const [stock, setStock] = useState<Stock | null>(null);
  const [wave, setWave] = useState<WaveHierarchy | null>(null);
  const [grade, setGrade] = useState<EntryGradeType | null>(null);
  const [intraday, setIntraday] = useState<IntradayAnalysis | null>(null);
  const [oscillator, setOscillator] = useState<WaveOscillatorData | null>(null);
  const [scenarioData, setScenarioData] = useState<ScenarioData | null>(null);
  const [chartData, setChartData] = useState<any[]>([]);
  const [chartLoading, setChartLoading] = useState(true);
  const [chartTimeframe, setChartTimeframe] = useState("D");
  const [visibleRange, setVisibleRange] = useState<VisibleRange | null>(null);
  const lastVisibleRangeRef = useRef<VisibleRange | null>(null);
  const handleVisibleRangeChange = useCallback((range: VisibleRange) => {
    const prev = lastVisibleRangeRef.current;
    if (prev && prev.from === range.from && prev.to === range.to) return;
    lastVisibleRangeRef.current = range;
    setVisibleRange(range);
  }, []);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {

    async function fetchData() {
      setLoading(true);
      setError(null);
      try {
        const [stockData, waveData, gradeData, intradayData] = await Promise.all([
          api.stocks.get(ticker),
          api.wave.hierarchy(ticker),
          api.grade.get(ticker),
          api.wave.intraday(ticker).catch(() => null),
        ]);
        setStock(stockData);
        setWave(waveData);
        setGrade(gradeData);
        setIntraday(intradayData);
      } catch {
        setError(t("stock_error"));
      } finally {
        setLoading(false);
      }
    }
    fetchData();
  }, [ticker]);

  useEffect(() => {
    setChartLoading(true);
    async function fetchChart() {
      try {
        const [ohlcvRes, oscData] = await Promise.all([
          staticFetch(`/api/v1/stocks/${ticker}/ohlcv?timeframe=${chartTimeframe}&limit=200`),
          api.wave.oscillator(ticker, chartTimeframe).catch(() => null),
        ]);
        if (ohlcvRes.ok) {
          setChartData(await ohlcvRes.json());
        } else {
          setChartData([]);
        }
        setOscillator(oscData);
        api.scenarios.get(ticker).then(setScenarioData).catch(() => null);
      } catch {
        setChartData([]);
      } finally {
        setChartLoading(false);
      }
    }
    fetchChart();
  }, [ticker, chartTimeframe]);

  if (loading) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center">
        <div className="animate-pulse text-gray-500">{t("stock_loading")}</div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center">
        <div className="text-red-500">{error}</div>
      </div>
    );
  }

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

  const currentPrice =
    chartData.length > 0 ? chartData[chartData.length - 1].close : null;

  const scenarios = scenarioData?.scenarios.map((s) => ({
    type: s.type,
    probability: s.probability,
    targetLow: s.target_low,
    targetHigh: s.target_high,
    description: s.description,
    conditions: s.conditions,
  })) ?? [];

  return (
    <>
    <div className="mx-auto w-full max-w-7xl overflow-x-hidden px-4 py-4 sm:px-6 sm:py-8 lg:px-8">
      {/* Stock header */}
      <div className="mb-4 sm:mb-6">
        <div className="mb-2">
          <button
            onClick={() => router.back()}
            className="flex items-center gap-1 text-sm text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 transition"
          >
            <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
            </svg>
            이전으로
          </button>
        </div>
        <div className="flex flex-wrap items-center gap-2 sm:gap-3">
          <h1 className="text-xl sm:text-2xl font-bold text-gray-900 dark:text-white">
            {stock ? stockDisplayName(stock, lang) : null}
          </h1>
          <span className="text-sm sm:text-lg text-gray-400">({ticker})</span>
          {stock?.market && (
            <span className="rounded bg-gray-100 px-2 py-0.5 text-xs text-gray-600 dark:bg-gray-800 dark:text-gray-400">
              {stock.market}
            </span>
          )}
          {grade && (
            <span
              className={`rounded-lg px-2.5 py-1 text-sm font-bold ${
                grade.grade === "A"
                  ? "bg-green-100 text-green-700"
                  : grade.grade === "B"
                    ? "bg-blue-100 text-blue-700"
                    : grade.grade === "C"
                      ? "bg-yellow-100 text-yellow-700"
                      : "bg-red-100 text-red-700"
              }`}
            >
              {grade.grade}{t("stock_grade_suffix")}
            </span>
          )}
        </div>

        {/* Current price + sector */}
        <div className="mt-1 flex items-center gap-3">
          {currentPrice && (
            <span className="text-lg font-semibold text-gray-900 dark:text-white">
              {["NASDAQ", "NYSE"].includes(stock?.market ?? "") ? "$" : stock?.market === "TSE" ? "¥" : ""}{currentPrice.toLocaleString()}{["NASDAQ", "NYSE", "TSE"].includes(stock?.market ?? "") ? "" : t("port_won")}
            </span>
          )}
          {stock?.sector && (
            <span className="text-sm text-gray-500">{stock.sector}</span>
          )}
        </div>

        {/* Timeframe badges */}
        {wave && wave.layers.length > 0 && (
          <div className="mt-3 flex flex-wrap gap-2">
            {wave.layers.map((layer) => (
              <TimeframeBadge
                key={layer.timeframe}
                timeframe={layer.timeframe}
                direction={layer.direction}
                confidence={layer.confidence}
              />
            ))}
          </div>
        )}
      </div>

      {/* Main content grid */}
      <div className="grid gap-6 lg:grid-cols-3">
        {/* Left column: Wave + Chart */}
        <div className="space-y-6 lg:col-span-2">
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
            onVisibleRangeChange={handleVisibleRangeChange}
          />

          {oscillator && oscillator.points.length > 0 && (
            <WaveOscillator data={oscillator} visibleRange={visibleRange} />
          )}

          {intraday && <IntradayPanel data={intraday} />}
        </div>

        {/* Right column: Grade + Scenario */}
        <div className="space-y-6">
          {grade ? (
            <EntryGradeCard grade={grade} />
          ) : (
            <div className="rounded-xl border border-gray-200 p-6 text-center text-sm text-gray-400 dark:border-gray-800">
              {t("stock_no_analysis")}
            </div>
          )}

          {grade && <GradeExplanation grade={grade.grade} detail={gradeDetail} />}

          {scenarioData && scenarios.length > 0 && (
            <ScenarioChart
              ticker={ticker}
              currentPrice={scenarioData.current_price}
              scenarios={scenarios}
            />
          )}
        </div>
      </div>

      {/* Disclaimer */}
      <div className="mt-8 rounded-lg bg-gray-50 p-3 text-center text-[10px] text-gray-400 dark:bg-gray-800">
        {t("stock_disclaimer")}
      </div>
    </div>

    </>
  );
}
