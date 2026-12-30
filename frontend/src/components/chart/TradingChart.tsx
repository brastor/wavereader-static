"use client";

import { useEffect, useRef, useCallback } from "react";
import { TIMEFRAME_LABELS } from "@/lib/constants";
import { useLang } from "@/contexts/LanguageContext";
import { findPeaksValleys } from "@/utils/peakValley";

interface OHLCVData {
  time: string;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

interface SRLevel {
  price: number;
  type: "support" | "resistance";
  strength: number;
}

export interface VisibleRange {
  from: string;
  to: string;
}

interface Props {
  ticker: string;
  data: OHLCVData[];
  srLevels?: SRLevel[];
  timeframe?: string;
  isLoading?: boolean;
  onTimeframeChange?: (tf: string) => void;
  onVisibleRangeChange?: (range: VisibleRange) => void;
}

const TIMEFRAMES = ["M", "W", "D"];

const TF_LABELS_EN: Record<string, string> = {
  M: "Macro", W: "Mid-term", D: "Daily",
  "60m": "60m", "15m": "15m", "5m": "5m",
};
const TF_LABELS_JA: Record<string, string> = {
  M: "大局", W: "中期", D: "日足",
  "60m": "60分", "15m": "15分", "5m": "5分",
};

// 모듈 상수 — 렌더마다 새 [] 레퍼런스가 생성되는 것을 방지
const EMPTY_SR_LEVELS: SRLevel[] = [];

export default function TradingChart({
  ticker,
  data,
  srLevels,
  timeframe = "D",
  isLoading = false,
  onTimeframeChange,
  onVisibleRangeChange,
}: Props) {
  const stableSrLevels = srLevels ?? EMPTY_SR_LEVELS;
  const { lang } = useLang();
  const containerRef = useRef<HTMLDivElement>(null);
  const tfLabel = (tf: string) => lang === "en" ? (TF_LABELS_EN[tf] || tf) : lang === "ja" ? (TF_LABELS_JA[tf] || tf) : (TIMEFRAME_LABELS[tf] || tf);
  const chartRef = useRef<any>(null);
  const onVisibleRangeChangeRef = useRef(onVisibleRangeChange);
  onVisibleRangeChangeRef.current = onVisibleRangeChange;

  const zoom = useCallback((direction: number) => {
    const chart = chartRef.current;
    if (!chart) return;
    const lr = chart.timeScale().getVisibleLogicalRange();
    if (!lr) return;
    const span = lr.to - lr.from;
    const delta = span * 0.2 * direction;
    const newFrom = lr.from + delta;
    const newTo = lr.to - delta;
    if (newTo - newFrom < 5) return; // min 5 bars
    chart.timeScale().setVisibleLogicalRange({ from: newFrom, to: newTo });
  }, []);

  const resetZoom = useCallback(() => {
    chartRef.current?.timeScale().fitContent();
  }, []);

  useEffect(() => {
    if (isLoading || !containerRef.current || data.length === 0) return;

    if (chartRef.current) {
      chartRef.current.remove();
      chartRef.current = null;
    }

    let cancelled = false;

    const initChart = async () => {
      const { createChart, CrosshairMode, LineStyle } = await import("lightweight-charts");

      if (cancelled || !containerRef.current) return;

      const chart = createChart(containerRef.current, {
        width: containerRef.current.clientWidth,
        height: containerRef.current.clientHeight,
        layout: {
          background: { color: "transparent" },
          textColor: "#9ca3af",
        },
        grid: {
          vertLines: { color: "#1f2937" },
          horzLines: { color: "#1f2937" },
        },
        crosshair: {
          mode: CrosshairMode.Normal,
        },
        rightPriceScale: {
          borderColor: "#374151",
        },
        timeScale: {
          borderColor: "#374151",
          timeVisible: true,
        },
        handleScroll: {
          mouseWheel: false,
          pressedMouseMove: true,
          horzTouchDrag: true,
          vertTouchDrag: true,
        },
        handleScale: {
          mouseWheel: true,
          pinch: true,
          axisPressedMouseMove: true,
        },
      });

      if (cancelled) {
        chart.remove();
        return;
      }

      const candleSeries = chart.addCandlestickSeries({
        upColor: "#22c55e",
        downColor: "#ef4444",
        borderUpColor: "#22c55e",
        borderDownColor: "#ef4444",
        wickUpColor: "#22c55e",
        wickDownColor: "#ef4444",
      });

      // 날짜 기준 dedup (같은 날짜 중복 항목 제거, 첫 번째 = 백필 00:00:00 데이터 우선)
      const seenDates = new Set<string>();
      const candleData = data
        .map((d) => ({
          time: d.time.split("T")[0] as string,
          open: d.open,
          high: d.high,
          low: d.low,
          close: d.close,
        }))
        .filter((d) => {
          if (seenDates.has(d.time)) return false;
          seenDates.add(d.time);
          return true;
        });
      candleSeries.setData(candleData);

      // 돌출도 기반 피크/밸리 마커
      const pvWindow = timeframe === "M" ? 2 : timeframe === "W" ? 3 : 4;
      const pvMax    = timeframe === "M" ? 6 : 8;
      const markers = findPeaksValleys(candleData, pvMax, pvWindow).map((m) => ({
        time: m.time as any,
        position: (m.type === "peak" ? "aboveBar" : "belowBar") as "aboveBar" | "belowBar",
        shape:    (m.type === "peak" ? "arrowDown" : "arrowUp") as "arrowDown" | "arrowUp",
        color:    m.type === "peak" ? "#ef4444" : "#22c55e",
        size: 1,
      }));
      candleSeries.setMarkers(markers);

      stableSrLevels.forEach((level) => {
        candleSeries.createPriceLine({
          price: level.price,
          color: level.type === "support" ? "#22c55e" : "#ef4444",
          lineWidth: 1,
          lineStyle: LineStyle.Dashed,
          axisLabelVisible: true,
          title: level.type === "support" ? "S" : "R",
        });
      });

      const volumeSeries = chart.addHistogramSeries({
        priceFormat: { type: "volume" },
        priceScaleId: "volume",
      });
      chart.priceScale("volume").applyOptions({
        scaleMargins: { top: 0.8, bottom: 0 },
      });

      const volumeData = candleData.map((d) => {
        const orig = data.find((o) => o.time.split("T")[0] === d.time)!;
        return {
          time: d.time as string,
          value: orig.volume,
          color: orig.close >= orig.open ? "#22c55e40" : "#ef444440",
        };
      });
      volumeSeries.setData(volumeData);

      chart.timeScale().fitContent();

      // Sync visible range with oscillator — throttled to 100ms
      let rangeThrottleTimer: ReturnType<typeof setTimeout> | null = null;
      chart.timeScale().subscribeVisibleTimeRangeChange((range: any) => {
        if (!range?.from || !range?.to) return;
        if (rangeThrottleTimer) return;
        rangeThrottleTimer = setTimeout(() => {
          rangeThrottleTimer = null;
          onVisibleRangeChangeRef.current?.({
            from: String(range.from),
            to: String(range.to),
          });
        }, 100);
      });

      chartRef.current = chart;
    };

    initChart();

    // Manual wheel zoom — RAF-batched to avoid blocking main thread
    const container = containerRef.current;
    let wheelRafId: number | null = null;
    let pendingDelta = 0;
    const handleWheel = (e: WheelEvent) => {
      if (!chartRef.current) return;
      e.preventDefault();
      pendingDelta += e.deltaY;
      if (wheelRafId !== null) return;
      wheelRafId = requestAnimationFrame(() => {
        wheelRafId = null;
        if (!chartRef.current) return;
        const direction = pendingDelta < 0 ? 1 : -1;
        pendingDelta = 0;
        const lr = chartRef.current.timeScale().getVisibleLogicalRange();
        if (!lr) return;
        const span = lr.to - lr.from;
        const delta = span * 0.1 * direction;
        const newFrom = lr.from + delta;
        const newTo = lr.to - delta;
        if (newTo - newFrom < 5) return;
        chartRef.current.timeScale().setVisibleLogicalRange({ from: newFrom, to: newTo });
      });
    };
    container.addEventListener("wheel", handleWheel, { passive: false });

    // Resize — debounced 150ms
    let resizeTimer: ReturnType<typeof setTimeout> | null = null;
    const handleResize = () => {
      if (resizeTimer) clearTimeout(resizeTimer);
      resizeTimer = setTimeout(() => {
        if (chartRef.current && containerRef.current) {
          chartRef.current.applyOptions({
            width: containerRef.current.clientWidth,
            height: containerRef.current.clientHeight,
          });
        }
      }, 150);
    };
    window.addEventListener("resize", handleResize);

    return () => {
      cancelled = true;
      if (wheelRafId !== null) cancelAnimationFrame(wheelRafId);
      if (resizeTimer) clearTimeout(resizeTimer);
      container.removeEventListener("wheel", handleWheel);
      window.removeEventListener("resize", handleResize);
      if (chartRef.current) {
        chartRef.current.remove();
        chartRef.current = null;
      }
    };
  }, [data, stableSrLevels, isLoading]);

  return (
    <div className="rounded-xl border border-gray-200 bg-white dark:border-gray-800 dark:bg-gray-900">
      {/* Toolbar */}
      <div className="flex items-center justify-between border-b border-gray-200 px-2 sm:px-4 py-2 dark:border-gray-800">
        <div className="flex items-center gap-0.5 sm:gap-1">
          <span className="mr-1 sm:mr-2 text-xs text-gray-500 hidden sm:inline">
            {lang === "en" ? "Chart" : lang === "ja" ? "チャート" : "차트"}
          </span>
          {TIMEFRAMES.map((tf) => (
            <button
              key={tf}
              onClick={() => onTimeframeChange?.(tf)}
              className={`rounded px-2.5 py-1.5 text-xs font-medium transition ${
                tf === timeframe
                  ? "bg-blue-600 text-white"
                  : "text-gray-500 hover:bg-gray-100 dark:hover:bg-gray-800"
              }`}
            >
              {tfLabel(tf)}
            </button>
          ))}
        </div>
        {/* Zoom controls */}
        <div className="flex items-center gap-1">
          <button
            onClick={() => zoom(1)}
            className="rounded px-3 py-1.5 text-sm font-bold text-gray-500 hover:bg-gray-100 dark:hover:bg-gray-800"
            title={lang === "en" ? "Zoom In" : lang === "ja" ? "ズームイン" : "줌인"}
          >
            +
          </button>
          <button
            onClick={() => zoom(-1)}
            className="rounded px-3 py-1.5 text-sm font-bold text-gray-500 hover:bg-gray-100 dark:hover:bg-gray-800"
            title={lang === "en" ? "Zoom Out" : lang === "ja" ? "ズームアウト" : "줌아웃"}
          >
            -
          </button>
          <button
            onClick={resetZoom}
            className="rounded px-2.5 py-1.5 text-xs text-gray-500 hover:bg-gray-100 dark:hover:bg-gray-800"
            title={lang === "en" ? "Fit All" : lang === "ja" ? "全表示" : "전체보기"}
          >
            {lang === "en" ? "Fit" : lang === "ja" ? "全体" : "전체"}
          </button>
        </div>
      </div>

      {/* Chart container — ref div는 항상 DOM에 유지 (useEffect가 containerRef를 안정적으로 참조할 수 있도록) */}
      <div className="relative h-[300px] sm:h-[420px]">
        <div ref={containerRef} className="h-full w-full" />

        {isLoading && (
          <div className="absolute inset-0 flex items-center justify-center bg-white dark:bg-gray-900">
            <div className="animate-pulse text-sm text-gray-400">
              {lang === "en" ? "Loading chart..." : lang === "ja" ? "チャート読み込み中..." : "차트 로딩 중..."}
            </div>
          </div>
        )}

        {!isLoading && data.length === 0 && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-white dark:bg-gray-900">
            <svg className="h-10 w-10 text-gray-300 dark:text-gray-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M7 12l3-3 3 3 4-4M8 21l4-4 4 4M3 4h18M4 4h16v12a1 1 0 01-1 1H5a1 1 0 01-1-1V4z" />
            </svg>
            <p className="text-sm text-gray-400">
              {lang === "en" ? "No chart data" : lang === "ja" ? "チャートデータがありません" : "차트 데이터가 없습니다"}
            </p>
            <p className="text-xs text-gray-300 dark:text-gray-600">
              {lang === "en" ? "Run backfill to populate" : lang === "ja" ? "バックフィル実行後に表示されます" : "백필 실행 후 표시됩니다"}
            </p>
          </div>
        )}
      </div>

      {/* Info bar */}
      <div className="flex items-center justify-between border-t border-gray-200 px-4 py-2 dark:border-gray-800">
        <span className="text-xs text-gray-500">
          {ticker} · {tfLabel(timeframe)}
        </span>
        <span className="text-xs text-gray-400">{data.length} bars</span>
      </div>
    </div>
  );
}
