"use client";

import { useState, useEffect, useMemo, useCallback, memo } from "react";
import { useRouter } from "next/navigation";
import StockAnalysisPanel from "@/components/analysis/StockAnalysisPanel";
import { api, Stock, FundamentalRow, FundamentalScreenerData, stockDisplayName } from "@/lib/api";
import { useLang } from "@/contexts/LanguageContext";
import type { Lang } from "@/contexts/LanguageContext";
import { usePersonalization } from "@/hooks/usePersonalization";

/* ────────── Types ────────── */
type ViewMode = "card" | "list";
type SortKey = "per" | "pbr" | "roe" | "dividend_yield" | "debt_ratio" | "market_cap" | "name";
type SortDir = "asc" | "desc";
type FundTab = "all" | "mine";

interface FundPreset {
  label: Record<Lang, string>;
  desc: Record<Lang, string>;
  filter: (s: FundamentalRow) => boolean;
  sort: SortKey;
  sortDir: SortDir;
}

// Market helpers used inside preset filters (defined before isUSMarket/isJPMarket helpers)
const PAGE_SIZE = 100;

const _US = (market: string) => ["NASDAQ", "NYSE"].includes(market);
const _JP = (market: string) => market === "TSE";

const PRESETS: FundPreset[] = [
  {
    label: { ko: "저PER 가치주", en: "Low PER Value", ja: "低PER バリュー株" },
    desc:  { ko: "PER 10↓+PBR 1.5↓ (미국 18↓+3↓, 일본 13↓+1.0↓)", en: "PER ≤10+PBR ≤1.5 (US: ≤18+≤3, JP: ≤13+≤1.0)", ja: "PER≤10+PBR≤1.5 (米: ≤18+≤3, 日: ≤13+≤1.0)" },
    filter: (s) => {
      const us = _US(s.market); const jp = _JP(s.market);
      const perMax = us ? 18 : jp ? 13 : 10;
      const pbrMax = us ? 3.0 : jp ? 1.0 : 1.5;
      return s.per != null && s.per > 0 && s.per <= perMax &&
        (s.pbr == null || s.pbr <= pbrMax);
    },
    sort: "per",
    sortDir: "asc",
  },
  {
    label: { ko: "저PBR 자산주", en: "Low PBR Asset", ja: "低PBR 資産株" },
    desc:  { ko: "PBR 0.7↓ (미국 2.0↓, 일본 1.0↓)", en: "PBR ≤0.7 (US: ≤2.0, JP: ≤1.0)", ja: "PBR≤0.7 (米: ≤2.0, 日: ≤1.0)" },
    filter: (s) => {
      const us = _US(s.market); const jp = _JP(s.market);
      const pbrMax = us ? 2.0 : jp ? 1.0 : 0.7;
      return s.pbr != null && s.pbr > 0 && s.pbr <= pbrMax;
    },
    sort: "pbr",
    sortDir: "asc",
  },
  {
    label: { ko: "고배당주", en: "High Dividend", ja: "高配当株" },
    desc:  { ko: "배당수익률 3% 이상", en: "Dividend yield ≥3%", ja: "配当利回り≥3%" },
    filter: (s) => s.dividend_yield != null && s.dividend_yield >= 3,
    sort: "dividend_yield",
    sortDir: "desc",
  },
  {
    label: { ko: "고ROE 우량주", en: "High ROE Quality", ja: "高ROE 優良株" },
    desc:  { ko: "ROE 15%↑+PER 20↓ (미국 35↓, 일본 ROE 10%↑+PER 25↓)", en: "ROE ≥15%+PER ≤20 (US: ≤35, JP: ROE ≥10%+PER ≤25)", ja: "ROE≥15%+PER≤20 (米: ≤35, 日: ROE≥10%+PER≤25)" },
    filter: (s) => {
      const us = _US(s.market); const jp = _JP(s.market);
      const roeMin = jp ? 10 : 15;
      const perMax = us ? 35 : jp ? 25 : 20;
      return s.roe != null && s.roe >= roeMin && (s.per == null || s.per <= perMax);
    },
    sort: "roe",
    sortDir: "desc",
  },
  {
    label: { ko: "재무안정", en: "Financially Stable", ja: "財務安定" },
    desc:  { ko: "부채비율 50%↓ + 유동비율 150%↑", en: "Debt ≤50% + Current ratio ≥150%", ja: "負債比率≤50% + 流動比率≥150%" },
    filter: (s) =>
      s.debt_ratio != null && s.debt_ratio <= 50 &&
      s.current_ratio != null && s.current_ratio >= 150,
    sort: "debt_ratio",
    sortDir: "asc",
  },
  {
    label: { ko: "수익성 괴물", en: "Profitability Beast", ja: "高収益性" },
    desc:  { ko: "ROE 20%↑ + 영업이익률 15%↑", en: "ROE ≥20% + Op. margin ≥15%", ja: "ROE ≥20% + 営業利益率≥15%" },
    filter: (s) =>
      s.roe != null && s.roe >= 20 &&
      s.operating_margin != null && s.operating_margin >= 15,
    sort: "roe",
    sortDir: "desc",
  },
  {
    label: { ko: "대형 우량주", en: "Large Cap Quality", ja: "大型優良株" },
    desc:  { ko: "시총 10조↑+ROE 10%↑+부채 100%↓ (미국 $10B↑, 일본 1兆↑)", en: "≥10T KRW+ROE ≥10%+Debt ≤100% (US: $10B↑, JP: ¥1T↑)", ja: "時価総額10兆↑+ROE≥10%+負債≤100% (米: $10B↑, 日: ¥1兆↑)" },
    filter: (s) => {
      const mcap = _US(s.market) ? 10e9 : _JP(s.market) ? 1e12 : 10e12;
      return s.market_cap != null && s.market_cap >= mcap &&
        s.roe != null && s.roe >= 10 &&
        (s.debt_ratio == null || s.debt_ratio <= 100);
    },
    sort: "market_cap",
    sortDir: "desc",
  },
  {
    label: { ko: "턴어라운드", en: "Turnaround", ja: "ターンアラウンド" },
    desc:  { ko: "적자 탈출 (ROE 0~5%)+저PBR (미국 2↓, 일본 1.2↓)", en: "Recovery (ROE 0~5%)+Low PBR (US: ≤2, JP: ≤1.2)", ja: "黒字回復 (ROE 0~5%)+低PBR (米: ≤2, 日: ≤1.2)" },
    filter: (s) => {
      const us = _US(s.market); const jp = _JP(s.market);
      const pbrMax = us ? 2.0 : jp ? 1.2 : 0.8;
      return s.roe != null && s.roe > 0 && s.roe <= 5 &&
        s.pbr != null && s.pbr > 0 && s.pbr <= pbrMax;
    },
    sort: "pbr",
    sortDir: "asc",
  },
  {
    label: { ko: "배당+성장", en: "Dividend + Growth", ja: "配当＋成長" },
    desc:  { ko: "배당 2%↑+ROE 12%↑+PER 15↓ (미국 25↓, 일본 18↓)", en: "Div ≥2%+ROE ≥12%+PER ≤15 (US: ≤25, JP: ≤18)", ja: "配当≥2%+ROE≥12%+PER≤15 (米: ≤25, 日: ≤18)" },
    filter: (s) => {
      const us = _US(s.market); const jp = _JP(s.market);
      const perMax = us ? 25 : jp ? 18 : 15;
      return s.dividend_yield != null && s.dividend_yield >= 2 &&
        s.roe != null && s.roe >= 12 &&
        s.per != null && s.per > 0 && s.per <= perMax;
    },
    sort: "dividend_yield",
    sortDir: "desc",
  },
  {
    label: { ko: "소형 가치주", en: "Small Cap Value", ja: "小型バリュー株" },
    desc:  { ko: "시총 5천억↓+PER 8↓+PBR 0.6↓ (미국 $2B↓+15↓+1.5↓, 일본 500億↓+12↓+0.8↓)", en: "<500B KRW+PER ≤8+PBR ≤0.6 (US: $2B+≤15+≤1.5, JP: ¥50B+≤12+≤0.8)", ja: "時価総額<500億+PER≤12+PBR≤0.8 (米: $2B+≤15+≤1.5, 韓: 500B+≤8+≤0.6)" },
    filter: (s) => {
      const us = _US(s.market); const jp = _JP(s.market);
      const mcapMax = us ? 2e9 : jp ? 5e10 : 5e11;
      const perMax = us ? 15 : jp ? 12 : 8;
      const pbrMax = us ? 1.5 : jp ? 0.8 : 0.6;
      return s.market_cap != null && s.market_cap < mcapMax &&
        s.per != null && s.per > 0 && s.per <= perMax &&
        s.pbr != null && s.pbr > 0 && s.pbr <= pbrMax;
    },
    sort: "per",
    sortDir: "asc",
  },
];

/* ────────── Helpers ────────── */
function fmt(v: number | null, dec = 1): string {
  if (v == null) return "-";
  return v.toLocaleString(undefined, { maximumFractionDigits: dec, minimumFractionDigits: dec });
}

const US_MARKETS = ["NASDAQ", "NYSE"];
const JP_MARKETS = ["TSE"];

// 시총 정렬용 USD 환산 (고정 근사값 — 정렬 목적, 정확한 환율 불필요)
const FX_TO_USD: Record<string, number> = {
  KRW: 1 / 1350,  // 1 KRW ≈ 0.00074 USD
  JPY: 1 / 150,   // 1 JPY ≈ 0.0067 USD
  USD: 1,
};
function toUSD(marketCap: number | null, market: string): number {
  if (marketCap == null) return -Infinity;
  const fx = US_MARKETS.includes(market) ? FX_TO_USD.USD
           : JP_MARKETS.includes(market) ? FX_TO_USD.JPY
           : FX_TO_USD.KRW;
  return marketCap * fx;
}

function isUSMarket(market: string): boolean {
  return US_MARKETS.includes(market);
}

function isJPMarket(market: string): boolean {
  return JP_MARKETS.includes(market);
}

function marketCurrencyPrefix(market: string): string {
  if (US_MARKETS.includes(market)) return "$";
  if (JP_MARKETS.includes(market)) return "¥";
  return "";
}

function fmtBig(v: number | null, lang: Lang = "ko", market = "KOSPI"): string {
  if (v == null) return "-";
  const prefix = isJPMarket(market) ? "¥" : isUSMarket(market) ? "$" : "";
  const abs = Math.abs(v);

  if (isUSMarket(market)) {
    if (abs >= 1e12) return prefix + (v / 1e12).toFixed(1) + "T";
    if (abs >= 1e9)  return prefix + (v / 1e9).toFixed(1) + "B";
    if (abs >= 1e6)  return prefix + (v / 1e6).toFixed(0) + "M";
    return prefix + v.toLocaleString();
  }

  // KRX + TSE: 단위는 언어에 따라 결정
  if (lang === "ko") {
    if (abs >= 1e12) return prefix + (v / 1e12).toFixed(1) + "조";
    if (abs >= 1e8)  return prefix + (v / 1e8).toFixed(0) + "억";
  } else if (lang === "ja") {
    if (abs >= 1e12) return prefix + (v / 1e12).toFixed(1) + "兆";
    if (abs >= 1e8)  return prefix + (v / 1e8).toFixed(0) + "億";
  } else {
    // en: T/B/M
    if (abs >= 1e12) return prefix + (v / 1e12).toFixed(1) + "T";
    if (abs >= 1e9)  return prefix + (v / 1e9).toFixed(1) + "B";
    if (abs >= 1e6)  return prefix + (v / 1e6).toFixed(0) + "M";
  }
  return prefix + v.toLocaleString();
}

function valColor(val: number | null, low: number, high: number, invert = false): string {
  if (val == null) return "text-gray-400";
  const good = invert ? val <= low : val >= high;
  const bad = invert ? val >= high : val <= low;
  if (good) return "text-green-600 dark:text-green-400";
  if (bad) return "text-red-500";
  return "text-gray-700 dark:text-gray-300";
}

/* ────────── Icons ────────── */
function CardIcon() {
  return (
    <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <rect x="3" y="3" width="7" height="7" rx="1" strokeWidth={2} />
      <rect x="14" y="3" width="7" height="7" rx="1" strokeWidth={2} />
      <rect x="3" y="14" width="7" height="7" rx="1" strokeWidth={2} />
      <rect x="14" y="14" width="7" height="7" rx="1" strokeWidth={2} />
    </svg>
  );
}

function ListIcon() {
  return (
    <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
    </svg>
  );
}

/* ────────── FundCard ────────── */
const FundCard = memo(function FundCard({
  stock,
  selected,
  onClickTicker,
  lang,
  labels,
  starred,
  inPortfolio,
  onStarTicker,
  onAddTicker,
}: {
  stock: FundamentalRow;
  selected: boolean;
  onClickTicker: (ticker: string) => void;
  lang: Lang;
  labels: { div: string; debt: string; mcap: string };
  starred?: boolean;
  inPortfolio?: boolean;
  onStarTicker?: (ticker: string, e: React.MouseEvent) => void;
  onAddTicker?: (ticker: string, e: React.MouseEvent) => void;
}) {
  return (
    <div
      onClick={() => onClickTicker(stock.ticker)}
      className={`min-w-0 w-full overflow-hidden cursor-pointer rounded-xl border p-3 transition ${
        selected
          ? "border-blue-500 bg-blue-50 shadow-md ring-1 ring-blue-400 dark:bg-blue-950/50 dark:ring-blue-600"
          : "border-gray-200 bg-white hover:border-blue-300 hover:shadow-md dark:border-gray-800 dark:bg-gray-900 dark:hover:border-blue-700"
      }`}
    >
      {/* Header */}
      <div className="flex items-center justify-between gap-1">
        <div className="flex min-w-0 flex-1 items-center gap-1.5">
          <span className="truncate text-sm font-bold text-gray-900 dark:text-white">{stockDisplayName(stock, lang)}</span>
          <span className="shrink-0 text-xs text-gray-400">{stock.ticker}</span>
        </div>
        <div className="flex shrink-0 items-center gap-1">
          {stock.current_price && (
            <span className="text-xs font-semibold text-gray-700 dark:text-gray-300">
              {marketCurrencyPrefix(stock.market)}{stock.current_price.toLocaleString()}
            </span>
          )}
          {onStarTicker && (
            <button
              onClick={(e) => { e.stopPropagation(); onStarTicker(stock.ticker, e); }}
              className={`rounded p-0.5 text-base leading-none transition hover:scale-110 ${starred ? "text-yellow-400" : "text-gray-300 hover:text-yellow-400"}`}
              title={starred ? "관심 해제" : "관심 추가"}
            >★</button>
          )}
          {onAddTicker && (
            <button
              onClick={(e) => { e.stopPropagation(); onAddTicker(stock.ticker, e); }}
              className={`rounded p-0.5 text-sm font-bold leading-none transition hover:scale-110 ${inPortfolio ? "text-blue-500" : "text-gray-300 hover:text-blue-500"}`}
              title={inPortfolio ? "포트폴리오에 있음" : "포트폴리오 추가"}
            >+</button>
          )}
        </div>
      </div>

      <div className="mt-1 flex items-center gap-1.5">
        {stock.sector && <span className="text-[10px] text-gray-400">{stock.sector}</span>}
        {(isUSMarket(stock.market) || isJPMarket(stock.market)) && (
          <span className={`rounded px-1 py-0.5 text-[9px] font-medium ${isJPMarket(stock.market) ? "bg-red-100 text-red-600 dark:bg-red-900 dark:text-red-300" : "bg-blue-100 text-blue-600 dark:bg-blue-900 dark:text-blue-300"}`}>
            {stock.market}
          </span>
        )}
      </div>

      {/* Key metrics grid */}
      <div className="mt-3 grid grid-cols-3 gap-x-3 gap-y-2">
        <div>
          <div className="text-[10px] text-gray-400">PER</div>
          <div className={`text-sm font-semibold ${valColor(stock.per, 5, 15, true)}`}>
            {fmt(stock.per)}
          </div>
        </div>
        <div>
          <div className="text-[10px] text-gray-400">PBR</div>
          <div className={`text-sm font-semibold ${valColor(stock.pbr, 0.5, 1.5, true)}`}>
            {fmt(stock.pbr, 2)}
          </div>
        </div>
        <div>
          <div className="text-[10px] text-gray-400">ROE</div>
          <div className={`text-sm font-semibold ${valColor(stock.roe, 5, 15)}`}>
            {stock.roe != null ? fmt(stock.roe) + "%" : "-"}
          </div>
        </div>
        <div>
          <div className="text-[10px] text-gray-400">{labels.div}</div>
          <div className={`text-sm font-semibold ${valColor(stock.dividend_yield, 1, 3)}`}>
            {stock.dividend_yield != null ? fmt(stock.dividend_yield) + "%" : "-"}
          </div>
        </div>
        <div>
          <div className="text-[10px] text-gray-400">{labels.debt}</div>
          <div className={`text-sm font-semibold ${valColor(stock.debt_ratio, 50, 200, true)}`}>
            {stock.debt_ratio != null ? fmt(stock.debt_ratio, 0) + "%" : "-"}
          </div>
        </div>
        <div>
          <div className="text-[10px] text-gray-400">{labels.mcap}</div>
          <div className="text-sm font-semibold text-gray-700 dark:text-gray-300">
            {fmtBig(stock.market_cap, lang, stock.market)}
          </div>
        </div>
      </div>

      {/* EPS / BPS bar */}
      <div className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-0.5 border-t border-gray-100 pt-2 dark:border-gray-800">
        <span className="text-[10px] text-gray-400">
          EPS {stock.eps != null ? stock.eps.toLocaleString() : "-"}
        </span>
        <span className="text-[10px] text-gray-400">
          BPS {stock.bps != null ? stock.bps.toLocaleString() : "-"}
        </span>
        {stock.dps != null && stock.dps > 0 && (
          <span className="text-[10px] text-green-500">
            DPS {stock.dps.toLocaleString()}
          </span>
        )}
      </div>
    </div>
  );
});

/* ────────── FundRow (list) ────────── */
const FundRow = memo(function FundRow({
  stock,
  selected,
  onClickTicker,
  lang,
  starred,
  inPortfolio,
  onStarTicker,
  onAddTicker,
}: {
  stock: FundamentalRow;
  selected: boolean;
  onClickTicker: (ticker: string) => void;
  lang: Lang;
  starred?: boolean;
  inPortfolio?: boolean;
  onStarTicker?: (ticker: string, e: React.MouseEvent) => void;
  onAddTicker?: (ticker: string, e: React.MouseEvent) => void;
}) {
  return (
    <tr
      onClick={() => onClickTicker(stock.ticker)}
      className={`cursor-pointer border-b transition ${
        selected ? "bg-blue-50 dark:bg-blue-950/50" : "hover:bg-gray-50 dark:hover:bg-gray-800/50"
      } border-gray-100 dark:border-gray-800`}
    >
      <td className="sticky left-0 z-10 max-w-[140px] bg-white py-2 pl-2 pr-1 dark:bg-gray-900 sm:max-w-[180px] sm:pl-3 sm:pr-2">
        <div className="flex min-w-0 items-center gap-1">
          <span className="truncate text-xs font-medium text-gray-900 dark:text-white sm:text-sm">{stockDisplayName(stock, lang)}</span>
          <span className="hidden shrink-0 text-xs text-gray-400 sm:inline">{stock.ticker}</span>
          {isUSMarket(stock.market) && (
            <span className="hidden shrink-0 rounded bg-blue-100 px-1 py-0.5 text-[9px] font-medium text-blue-600 dark:bg-blue-900 dark:text-blue-300 sm:inline">
              {stock.market}
            </span>
          )}
        </div>
      </td>
      <td className="px-1 py-2 text-right sm:px-2">
        {stock.current_price ? (
          <span className="text-xs text-gray-900 dark:text-white sm:text-sm">
            {marketCurrencyPrefix(stock.market)}{stock.current_price.toLocaleString()}
          </span>
        ) : <span className="text-xs text-gray-400">-</span>}
      </td>
      <td className={`px-1 py-2 text-right text-xs sm:px-2 sm:text-sm ${valColor(stock.per, 5, 15, true)}`}>
        {fmt(stock.per)}
      </td>
      <td className={`px-1 py-2 text-right text-xs sm:px-2 sm:text-sm ${valColor(stock.pbr, 0.5, 1.5, true)}`}>
        {fmt(stock.pbr, 2)}
      </td>
      <td className={`px-1 py-2 text-right text-xs sm:px-2 sm:text-sm ${valColor(stock.roe, 5, 15)}`}>
        {stock.roe != null ? fmt(stock.roe) + "%" : "-"}
      </td>
      <td className="hidden px-1 py-2 text-right text-xs text-gray-700 dark:text-gray-300 sm:table-cell sm:px-2 sm:text-sm">
        {stock.eps != null ? stock.eps.toLocaleString() : "-"}
      </td>
      <td className={`px-1 py-2 text-right text-xs sm:px-2 sm:text-sm ${valColor(stock.dividend_yield, 1, 3)}`}>
        {stock.dividend_yield != null ? fmt(stock.dividend_yield) + "%" : "-"}
      </td>
      <td className={`hidden px-1 py-2 text-right text-xs sm:table-cell sm:px-2 sm:text-sm ${valColor(stock.debt_ratio, 50, 200, true)}`}>
        {stock.debt_ratio != null ? fmt(stock.debt_ratio, 0) + "%" : "-"}
      </td>
      <td className="px-1 py-2 text-right text-xs text-gray-600 dark:text-gray-400 sm:px-2 sm:text-sm">
        {marketCurrencyPrefix(stock.market)}{fmtBig(stock.market_cap, lang, stock.market)}
      </td>
      {(onStarTicker || onAddTicker) && (
        <td className="py-2 pl-1 pr-2 text-right sm:pr-3" onClick={(e) => e.stopPropagation()}>
          <div className="flex items-center justify-end gap-1">
            {onStarTicker && (
              <button
                onClick={(e) => onStarTicker(stock.ticker, e)}
                className={`rounded p-0.5 text-base leading-none transition hover:scale-110 ${starred ? "text-yellow-400" : "text-gray-300 hover:text-yellow-400"}`}
                title={starred ? "관심 해제" : "관심 추가"}
              >★</button>
            )}
            {onAddTicker && (
              <button
                onClick={(e) => onAddTicker(stock.ticker, e)}
                className={`rounded p-0.5 text-sm font-bold leading-none transition hover:scale-110 ${inPortfolio ? "text-blue-500" : "text-gray-300 hover:text-blue-500"}`}
                title={inPortfolio ? "포트폴리오에 있음" : "포트폴리오 추가"}
              >+</button>
            )}
          </div>
        </td>
      )}
    </tr>
  );
});

/* ────────── Page ────────── */
export default function FundamentalsPage() {
  const router = useRouter();
  const { t, lang } = useLang();
  const { loggedIn, watchlistSet, portfolioSet, toggleWatchlist, addToPortfolio } = usePersonalization();

  const [data, setData] = useState<FundamentalScreenerData | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const cardLabels = { div: t("fund_card_div"), debt: t("fund_card_debt"), mcap: t("fund_card_mcap") };

  const [viewMode, setViewMode] = useState<ViewMode>("card");
  const [selectedTicker, setSelectedTicker] = useState<string | null>(null);
  const [panelTab, setPanelTab] = useState<"wave" | "fundamental">("fundamental");
  const [isMobile, setIsMobile] = useState(false);
  useEffect(() => {
    const check = () => setIsMobile(window.innerWidth < 640);
    check();
    window.addEventListener("resize", check);
    return () => window.removeEventListener("resize", check);
  }, []);
  const [fundTab, setFundTab] = useState<FundTab>("all");
  const [quickAddTarget, setQuickAddTarget] = useState<string | null>(null);
  const [qaPrice, setQaPrice] = useState("");
  const [qaQty, setQaQty] = useState("1");
  const [qaAdding, setQaAdding] = useState(false);

  // Filters
  const [activePreset, setActivePreset] = useState<number | null>(null);
  const [sortKey, setSortKey] = useState<SortKey>("market_cap");
  const [sortDir, setSortDir] = useState<SortDir>("desc");
  const [manualSortOverride, setManualSortOverride] = useState(false);
  const [searchText, setSearchText] = useState("");
  const [marketFilter, setMarketFilter] = useState<"all" | "KOSPI" | "KOSDAQ" | "US" | "JP">("all");

  const [filterOpen, setFilterOpen] = useState(true);
  const [displayCount, setDisplayCount] = useState(PAGE_SIZE);

  // Range filters
  const [perMax, setPerMax] = useState<number | null>(null);
  const [pbrMax, setPbrMax] = useState<number | null>(null);
  const [roeMin, setRoeMin] = useState<number | null>(null);
  const [divMin, setDivMin] = useState<number | null>(null);
  const [debtMax, setDebtMax] = useState<number | null>(null);

  useEffect(() => {
    // Phase 1: first 50 stocks — render immediately
    api.fundamentals.screener({ limit: 50, offset: 0 })
      .then((first) => {
        setData(first);
        setLoading(false);

        if (!first.has_more) return;

        // Phase 2+: fetch remaining in background, page by page until has_more=false
        setLoadingMore(true);
        const BATCH = 5000;
        const fetchNext = (offset: number) => {
          api.fundamentals.screener({ limit: BATCH, offset })
            .then((rest) => {
              setData((prev) => prev
                ? { ...prev, stocks: [...prev.stocks, ...rest.stocks], has_more: rest.has_more }
                : rest
              );
              if (rest.has_more) {
                fetchNext(offset + BATCH);
              } else {
                setLoadingMore(false);
              }
            })
            .catch(() => setLoadingMore(false));
        };
        fetchNext(50);
      })
      .catch(() => setLoading(false));
  }, []);

  const handleStockClick = useCallback((ticker: string) => {
    setSelectedTicker((prev) => (prev === ticker ? null : ticker));
  }, []);

  const applyPreset = (index: number) => {
    if (activePreset === index) {
      setActivePreset(null);
    } else {
      setActivePreset(index);
      const p = PRESETS[index];
      setSortKey(p.sort);
      setSortDir(p.sortDir);
      setManualSortOverride(false);
    }
    setDisplayCount(PAGE_SIZE);
  };

  const resetFilters = () => {
    setActivePreset(null);
    setSortKey("market_cap");
    setSortDir("desc");
    setManualSortOverride(false);
    setSearchText("");
    setMarketFilter("all");
    setPerMax(null);
    setPbrMax(null);
    setRoeMin(null);
    setDivMin(null);
    setDebtMax(null);
    setDisplayCount(PAGE_SIZE);
  };

  const handleStar = useCallback(
    (ticker: string) => (e: React.MouseEvent) => {
      e.stopPropagation();
      if (!loggedIn) return;
      toggleWatchlist(ticker);
    },
    [loggedIn, toggleWatchlist]
  );

  const handleAdd = useCallback(
    (ticker: string) => (e: React.MouseEvent) => {
      e.stopPropagation();
      if (!loggedIn) return;
      const stock = data?.stocks.find((s) => s.ticker === ticker);
      setQuickAddTarget(ticker);
      setQaPrice(stock?.current_price ? String(stock.current_price) : "");
      setQaQty("1");
    },
    [loggedIn, data]
  );

  const handleQuickAdd = useCallback(async () => {
    if (!quickAddTarget || !qaPrice) return;
    setQaAdding(true);
    try {
      await addToPortfolio(quickAddTarget, Number(qaPrice), Number(qaQty) || 1);
      setQuickAddTarget(null);
    } finally {
      setQaAdding(false);
    }
  }, [quickAddTarget, qaPrice, qaQty, addToPortfolio]);

  const preset = activePreset != null ? PRESETS[activePreset] : null;

  const filtered = useMemo(() => {
    if (!data) return [];

    let result = data.stocks.filter((s) => {
      // My stocks tab
      if (fundTab === "mine" && !watchlistSet.has(s.ticker) && !portfolioSet.has(s.ticker)) return false;
      // Manual range filters
      if (perMax != null && (s.per == null || s.per > perMax || s.per <= 0)) return false;
      if (pbrMax != null && (s.pbr == null || s.pbr > pbrMax || s.pbr <= 0)) return false;
      if (roeMin != null && (s.roe == null || s.roe < roeMin)) return false;
      if (divMin != null && (s.dividend_yield == null || s.dividend_yield < divMin)) return false;
      if (debtMax != null && (s.debt_ratio == null || s.debt_ratio > debtMax)) return false;
      if (marketFilter === "US") {
        if (!["NASDAQ", "NYSE"].includes(s.market)) return false;
      } else if (marketFilter === "JP") {
        if (!["TSE"].includes(s.market)) return false;
      } else if (marketFilter !== "all" && s.market !== marketFilter) return false;
      if (searchText) {
        const q = searchText.toLowerCase();
        if (
          !s.name.toLowerCase().includes(q) &&
          !(s.name_en && s.name_en.toLowerCase().includes(q)) &&
          !s.ticker.toLowerCase().includes(q) &&
          !(s.sector && s.sector.toLowerCase().includes(q))
        )
          return false;
      }
      // Preset filter (fills unset categories)
      if (preset && !preset.filter(s)) return false;
      return true;
    });

    // Sort priority: preset > manual column click > derived from active filters > default
    let effSortKey: SortKey;
    let effSortDir: SortDir;
    if (preset) {
      effSortKey = preset.sort;
      effSortDir = preset.sortDir;
    } else if (manualSortOverride) {
      effSortKey = sortKey;
      effSortDir = sortDir;
    } else if (perMax != null)          { effSortKey = "per";            effSortDir = "asc";  }
    else if (pbrMax != null)            { effSortKey = "pbr";            effSortDir = "asc";  }
    else if (roeMin != null)            { effSortKey = "roe";            effSortDir = "desc"; }
    else if (divMin != null)            { effSortKey = "dividend_yield"; effSortDir = "desc"; }
    else if (debtMax != null)           { effSortKey = "debt_ratio";     effSortDir = "asc";  }
    else                                { effSortKey = sortKey;          effSortDir = sortDir; }
    const dir = effSortDir === "asc" ? 1 : -1;
    result.sort((a, b) => {
      if (effSortKey === "name") {
        const an = stockDisplayName(a, lang);
        const bn = stockDisplayName(b, lang);
        return dir * an.localeCompare(bn);
      }
      if (effSortKey === "market_cap") {
        // 통화가 다르므로 USD로 환산 후 비교
        return dir * (toUSD(a.market_cap, a.market) - toUSD(b.market_cap, b.market));
      }
      const av = a[effSortKey] ?? (dir > 0 ? Infinity : -Infinity);
      const bv = b[effSortKey] ?? (dir > 0 ? Infinity : -Infinity);
      return dir * ((av as number) - (bv as number));
    });

    return result;
  }, [data, perMax, pbrMax, roeMin, divMin, debtMax, marketFilter, searchText, preset, sortKey, sortDir, manualSortOverride, lang, fundTab, watchlistSet, portfolioSet]);

  const selectedStock = selectedTicker ? data?.stocks.find((s) => s.ticker === selectedTicker) : null;

  const hasAnyFilter =
    perMax != null || pbrMax != null || roeMin != null || divMin != null ||
    debtMax != null || (marketFilter !== "all") || searchText.length > 0 || activePreset != null;

  const effSortKey: SortKey = preset
    ? preset.sort
    : manualSortOverride        ? sortKey
    : perMax != null            ? "per"
    : pbrMax != null            ? "pbr"
    : roeMin != null            ? "roe"
    : divMin != null            ? "dividend_yield"
    : debtMax != null           ? "debt_ratio"
    : sortKey;
  const effSortDir: SortDir = preset
    ? preset.sortDir
    : manualSortOverride        ? sortDir
    : perMax != null            ? "asc"
    : pbrMax != null            ? "asc"
    : roeMin != null            ? "desc"
    : divMin != null            ? "desc"
    : debtMax != null           ? "asc"
    : sortDir;

  const toggleSort = (key: SortKey) => {
    setActivePreset(null);
    setManualSortOverride(true);
    if (sortKey === key) {
      setSortDir((d) => (d === "asc" ? "desc" : "asc"));
    } else {
      setSortKey(key);
      setSortDir(key === "name" || key === "per" || key === "pbr" || key === "debt_ratio" ? "asc" : "desc");
    }
  };

  const sortArrow = (key: SortKey) =>
    effSortKey === key ? (effSortDir === "asc" ? " ▲" : " ▼") : "";

  /* ─── Stock list ─── */
  const stockListSection = (
    <>
      {/* All / Mine tabs */}
      {loggedIn && (
        <div className="mb-3 flex items-center gap-2 border-b border-gray-200 dark:border-gray-700">
          <button
            onClick={() => setFundTab("all")}
            className={`pb-2 text-sm font-medium transition border-b-2 ${
              fundTab === "all"
                ? "border-blue-500 text-blue-600 dark:text-blue-400"
                : "border-transparent text-gray-500 hover:text-gray-700 dark:hover:text-gray-300"
            }`}
          >
            {t("dash_tab_all")}
          </button>
          <button
            onClick={() => setFundTab("mine")}
            className={`pb-2 text-sm font-medium transition border-b-2 ${
              fundTab === "mine"
                ? "border-blue-500 text-blue-600 dark:text-blue-400"
                : "border-transparent text-gray-500 hover:text-gray-700 dark:hover:text-gray-300"
            }`}
          >
            {t("dash_tab_mine")} ★
          </button>
        </div>
      )}

      {/* Results header + view toggle */}
      <div className="mb-3 flex items-center justify-between">
        <span className="flex items-center gap-2 text-sm font-medium text-gray-700 dark:text-gray-300">
          {filtered.length > displayCount
            ? `${displayCount}개 표시 (필터 결과 ${filtered.length}개)`
            : `${filtered.length}${t("fund_results_suffix")}${hasAnyFilter ? ` (${t("fund_of_total")} ${data?.stocks.length ?? 0})` : ""}`}
          {loadingMore && (
            <span className="flex items-center gap-1 text-xs text-gray-400">
              <span className="h-3 w-3 animate-spin rounded-full border-2 border-gray-300 border-t-blue-500" />
              불러오는 중…
            </span>
          )}
        </span>
        <div className="flex items-center gap-1 rounded-lg border border-gray-200 p-0.5 dark:border-gray-700">
          <button
            onClick={() => setViewMode("card")}
            className={`rounded-md p-1.5 transition ${
              viewMode === "card" ? "bg-blue-600 text-white" : "text-gray-400 hover:text-gray-600"
            }`}
            title="카드뷰"
          >
            <CardIcon />
          </button>
          <button
            onClick={() => setViewMode("list")}
            className={`rounded-md p-1.5 transition ${
              viewMode === "list" ? "bg-blue-600 text-white" : "text-gray-400 hover:text-gray-600"
            }`}
            title="리스트뷰"
          >
            <ListIcon />
          </button>
        </div>
      </div>

      {filtered.length > 0 ? (
        viewMode === "card" ? (
          <>
            <div className={`grid gap-3 ${selectedTicker && !isMobile ? "grid-cols-2" : "sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4"}`}>
              {filtered.slice(0, displayCount).map((s) => (
                <FundCard
                  key={s.ticker}
                  stock={s}
                  selected={s.ticker === selectedTicker}
                  onClickTicker={handleStockClick}
                  lang={lang}
                  labels={cardLabels}
                  starred={loggedIn ? watchlistSet.has(s.ticker) : undefined}
                  inPortfolio={loggedIn ? portfolioSet.has(s.ticker) : undefined}
                  onStarTicker={loggedIn ? (ticker, e) => handleStar(ticker)(e) : undefined}
                  onAddTicker={loggedIn ? (ticker, e) => handleAdd(ticker)(e) : undefined}
                />
              ))}
            </div>
            {displayCount < filtered.length && (
              <div className="mt-4 flex justify-center">
                <button
                  onClick={() => setDisplayCount((n) => n + PAGE_SIZE)}
                  className="rounded-lg border border-gray-300 px-5 py-2 text-sm text-gray-600 hover:bg-gray-50 dark:border-gray-700 dark:text-gray-400 dark:hover:bg-gray-800"
                >
                  더 보기 ({Math.min(PAGE_SIZE, filtered.length - displayCount)}개) · 전체 {filtered.length}개
                </button>
              </div>
            )}
          </>
        ) : (
          <>
            <div className="overflow-x-auto rounded-xl border border-gray-200 dark:border-gray-800">
              <table className="w-full text-left">
                <thead>
                  <tr className="border-b border-gray-200 bg-gray-50 dark:border-gray-700 dark:bg-gray-900">
                    <th className="sticky left-0 z-10 cursor-pointer bg-gray-50 py-2 pl-2 pr-1 text-xs font-medium text-gray-500 hover:text-gray-700 dark:bg-gray-900 sm:pl-3 sm:pr-2" onClick={() => toggleSort("name")}>
                      {t("fund_col_stock")}{sortArrow("name")}
                    </th>
                    <th className="px-1 py-2 text-right text-xs font-medium text-gray-500 sm:px-2">{t("fund_col_price")}</th>
                    <th className="cursor-pointer px-1 py-2 text-right text-xs font-medium text-gray-500 hover:text-gray-700 sm:px-2" onClick={() => toggleSort("per")}>
                      PER{sortArrow("per")}
                    </th>
                    <th className="cursor-pointer px-1 py-2 text-right text-xs font-medium text-gray-500 hover:text-gray-700 sm:px-2" onClick={() => toggleSort("pbr")}>
                      PBR{sortArrow("pbr")}
                    </th>
                    <th className="cursor-pointer px-1 py-2 text-right text-xs font-medium text-gray-500 hover:text-gray-700 sm:px-2" onClick={() => toggleSort("roe")}>
                      ROE{sortArrow("roe")}
                    </th>
                    <th className="hidden px-1 py-2 text-right text-xs font-medium text-gray-500 sm:table-cell sm:px-2">EPS</th>
                    <th className="cursor-pointer px-1 py-2 text-right text-xs font-medium text-gray-500 hover:text-gray-700 sm:px-2" onClick={() => toggleSort("dividend_yield")}>
                      {t("fund_col_div")}{sortArrow("dividend_yield")}
                    </th>
                    <th className="hidden cursor-pointer px-1 py-2 text-right text-xs font-medium text-gray-500 hover:text-gray-700 sm:table-cell sm:px-2" onClick={() => toggleSort("debt_ratio")}>
                      {t("fund_col_debt")}{sortArrow("debt_ratio")}
                    </th>
                    <th className="cursor-pointer px-1 py-2 text-right text-xs font-medium text-gray-500 hover:text-gray-700 sm:px-2" onClick={() => toggleSort("market_cap")}>
                      {t("fund_col_mcap")}{sortArrow("market_cap")}
                    </th>
                    {loggedIn && <th className="px-1 py-2 pr-2 text-right text-xs font-medium text-gray-500 sm:pr-3"></th>}
                  </tr>
                </thead>
                <tbody>
                  {filtered.slice(0, displayCount).map((s) => (
                    <FundRow
                      key={s.ticker}
                      stock={s}
                      selected={s.ticker === selectedTicker}
                      onClickTicker={handleStockClick}
                      lang={lang}
                      starred={loggedIn ? watchlistSet.has(s.ticker) : undefined}
                      inPortfolio={loggedIn ? portfolioSet.has(s.ticker) : undefined}
                      onStarTicker={loggedIn ? (ticker, e) => handleStar(ticker)(e) : undefined}
                      onAddTicker={loggedIn ? (ticker, e) => handleAdd(ticker)(e) : undefined}
                    />
                  ))}
                </tbody>
              </table>
            </div>
            {displayCount < filtered.length && (
              <div className="mt-4 flex justify-center">
                <button
                  onClick={() => setDisplayCount((n) => n + PAGE_SIZE)}
                  className="rounded-lg border border-gray-300 px-5 py-2 text-sm text-gray-600 hover:bg-gray-50 dark:border-gray-700 dark:text-gray-400 dark:hover:bg-gray-800"
                >
                  더 보기 ({Math.min(PAGE_SIZE, filtered.length - displayCount)}개) · 전체 {filtered.length}개
                </button>
              </div>
            )}
          </>
        )
      ) : (
        <div className="rounded-xl border border-dashed border-gray-300 p-12 text-center dark:border-gray-700">
          <p className="text-sm text-gray-400">{t("fund_no_result")}</p>
          <button onClick={resetFilters} className="mt-2 text-xs text-blue-500 hover:underline">{t("fund_reset_btn")}</button>
        </div>
      )}
    </>
  );

  return (
    <div className="mx-auto max-w-[1920px] px-4 py-4 sm:px-6 sm:py-8 lg:px-8">
      {/* 모바일 전용 풀스크린 오버레이 */}
      {isMobile && selectedTicker && selectedStock && (
        <div className="fixed inset-0 z-50 flex flex-col bg-white dark:bg-gray-900">
          {/* 드래그 핸들 */}
          <div className="flex shrink-0 justify-center py-2">
            <div className="h-1 w-10 rounded-full bg-gray-300 dark:bg-gray-600" />
          </div>
          {/* overflow-x-hidden과 overflow-y-auto를 같은 요소에 쓰면 CSS spec상 x가 auto로 덮어써짐.
              반드시 분리: 바깥은 x-hidden(클립), 안쪽은 y-auto(스크롤). */}
          <div className="min-h-0 flex-1 overflow-x-hidden">
            <div className="h-full overflow-y-auto">
              <StockAnalysisPanel
                key={`mob-${selectedTicker}`}
                ticker={selectedTicker}
                stockName={stockDisplayName(selectedStock, lang)}
                fundamentalData={selectedStock}
                onClose={() => setSelectedTicker(null)}
                initialTab={panelTab}
                onTabChange={setPanelTab}
              />
            </div>
          </div>
        </div>
      )}
      {/* Header */}
      <div className="mb-4 sm:mb-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-gray-900 dark:text-white">{t("fund_title")}</h1>
          <p className="mt-0.5 text-xs sm:text-sm text-gray-500">{t("fund_subtitle")}</p>
        </div>
      </div>

      {loading ? (
        <div className="py-20 text-center text-gray-400 animate-pulse">{t("fund_loading")}</div>
      ) : data && data.stocks.length > 0 ? (
        <>
          {/* Compact summary strip */}
          <div className="mb-4 flex flex-wrap items-center gap-x-4 rounded-lg border border-gray-200 bg-white px-4 py-2 text-xs text-gray-500 dark:border-gray-800 dark:bg-gray-900">
            <span>{t("fund_analyzed")} <strong className="text-gray-900 dark:text-white">{data.summary.total}</strong></span>
            <span className="text-gray-300 dark:text-gray-600">|</span>
            <span>PER≤10 <strong className="text-green-600">{data.summary.low_per_count}</strong></span>
            <span className="text-gray-300 dark:text-gray-600">|</span>
            <span>PBR≤1 <strong className="text-blue-600">{data.summary.low_pbr_count}</strong></span>
            <span className="text-gray-300 dark:text-gray-600">|</span>
            <span>{t("fund_high_div")} <strong className="text-orange-500">{data.summary.high_div_count}</strong></span>
            {data.summary.avg_per && (
              <span className="text-gray-400">
                {t("fund_avg_per")} {data.summary.avg_per} · {t("fund_avg_pbr")} {data.summary.avg_pbr} · {t("fund_avg_div")} {data.summary.avg_div_yield ?? "-"}%
              </span>
            )}
          </div>

          {/* Presets */}
          {(() => {
            const icons = ["V", "B", "$", "★", "✓", "↑", "▲", "→", "+", "◆"];
            const iconBg = [
              "bg-green-500", "bg-blue-500", "bg-orange-400", "bg-emerald-500",
              "bg-cyan-500", "bg-purple-500", "bg-indigo-500", "bg-amber-500",
              "bg-teal-500", "bg-violet-500",
            ];
            return (
              <div className="mb-4 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
                {PRESETS.map((p, i) => (
                  <button
                    key={i}
                    onClick={() => applyPreset(i)}
                    className={`rounded-lg border px-3 py-2 text-left transition ${
                      activePreset === i
                        ? "border-blue-500 bg-blue-50 dark:bg-blue-950"
                        : "border-gray-200 hover:border-gray-300 dark:border-gray-700 dark:hover:border-gray-600"
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <span className={`flex h-5 w-5 shrink-0 items-center justify-center rounded text-[10px] font-bold text-white ${iconBg[i]}`}>
                        {icons[i]}
                      </span>
                      <div className="min-w-0 text-left">
                        <div className={`truncate text-xs font-bold ${
                          activePreset === i ? "text-blue-600 dark:text-blue-400" : "text-gray-900 dark:text-white"
                        }`}>{p.label[lang]}</div>
                        <div className="truncate text-[10px] text-gray-400">{p.desc[lang]}</div>
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            );
          })()}

          {/* Filter panel */}
          <div className="mb-4 rounded-xl border border-gray-200 bg-gray-50 dark:border-gray-800 dark:bg-gray-900/50">
            <button
              onClick={() => setFilterOpen((o) => !o)}
              className="flex w-full items-center justify-between px-3 py-2 sm:px-4"
            >
              <span className="text-xs font-medium text-gray-500 dark:text-gray-400">
                {t("dash_filter_label")}
                {hasAnyFilter && (
                  <span className="ml-1.5 rounded-full bg-blue-500 px-1.5 py-0.5 text-[10px] font-bold text-white">ON</span>
                )}
              </span>
              <span className="text-xs text-gray-400">{filterOpen ? "▲" : "▼"}</span>
            </button>
            {filterOpen && (
            <div className="border-t border-gray-200 px-3 py-3 sm:px-4 sm:py-4 dark:border-gray-700">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-2 sm:gap-x-6 sm:gap-y-3">
              {/* PER max */}
              <div className="flex items-center gap-2">
                <span className="text-xs text-gray-500 w-14">PER ≤</span>
                <input
                  type="number"
                  value={perMax ?? ""}
                  onChange={(e) => { setPerMax(e.target.value ? Number(e.target.value) : null); setManualSortOverride(false); }}
                  placeholder={t("fund_no_limit")}
                  className="w-20 rounded border border-gray-300 px-2 py-1 text-xs dark:border-gray-600 dark:bg-gray-800 dark:text-white"
                />
              </div>
              {/* PBR max */}
              <div className="flex items-center gap-2">
                <span className="text-xs text-gray-500 w-14">PBR ≤</span>
                <input
                  type="number"
                  step="0.1"
                  value={pbrMax ?? ""}
                  onChange={(e) => { setPbrMax(e.target.value ? Number(e.target.value) : null); setManualSortOverride(false); }}
                  placeholder={t("fund_no_limit")}
                  className="w-20 rounded border border-gray-300 px-2 py-1 text-xs dark:border-gray-600 dark:bg-gray-800 dark:text-white"
                />
              </div>
              {/* ROE min */}
              <div className="flex items-center gap-2">
                <span className="text-xs text-gray-500 w-14">ROE ≥</span>
                <input
                  type="number"
                  value={roeMin ?? ""}
                  onChange={(e) => { setRoeMin(e.target.value ? Number(e.target.value) : null); setManualSortOverride(false); }}
                  placeholder={t("fund_no_limit")}
                  className="w-20 rounded border border-gray-300 px-2 py-1 text-xs dark:border-gray-600 dark:bg-gray-800 dark:text-white"
                />
                <span className="text-[10px] text-gray-400">%</span>
              </div>
              {/* Dividend min */}
              <div className="flex items-center gap-2">
                <span className="text-xs text-gray-500 w-14">{t("fund_card_div")} ≥</span>
                <input
                  type="number"
                  step="0.5"
                  value={divMin ?? ""}
                  onChange={(e) => { setDivMin(e.target.value ? Number(e.target.value) : null); setManualSortOverride(false); }}
                  placeholder={t("fund_no_limit")}
                  className="w-20 rounded border border-gray-300 px-2 py-1 text-xs dark:border-gray-600 dark:bg-gray-800 dark:text-white"
                />
                <span className="text-[10px] text-gray-400">%</span>
              </div>
              {/* Debt max */}
              <div className="flex items-center gap-2">
                <span className="text-xs text-gray-500 w-14">{t("fund_debt_label")} ≤</span>
                <input
                  type="number"
                  value={debtMax ?? ""}
                  onChange={(e) => { setDebtMax(e.target.value ? Number(e.target.value) : null); setManualSortOverride(false); }}
                  placeholder={t("fund_no_limit")}
                  className="w-20 rounded border border-gray-300 px-2 py-1 text-xs dark:border-gray-600 dark:bg-gray-800 dark:text-white"
                />
                <span className="text-[10px] text-gray-400">%</span>
              </div>
            </div>

            {/* Second row */}
            <div className="mt-2 sm:mt-3 flex flex-wrap items-center gap-x-3 gap-y-2 sm:gap-x-6 sm:gap-y-3 border-t border-gray-200 pt-2 sm:pt-3 dark:border-gray-700">
              {/* Market */}
              <div className="flex items-center gap-1.5">
                <span className="text-xs text-gray-500 w-8">{t("fund_market")}</span>
                {(["all", "KOSPI", "KOSDAQ", "US", "JP"] as const).map((m) => (
                  <button
                    key={m}
                    onClick={() => setMarketFilter(m)}
                    className={`rounded-full px-2.5 py-1 text-xs font-medium transition ${
                      marketFilter === m
                        ? "bg-blue-600 text-white"
                        : "bg-gray-200 text-gray-500 dark:bg-gray-700 dark:text-gray-400"
                    }`}
                  >
                    {m === "all" ? t("f_all") : m}
                  </button>
                ))}
              </div>
              {/* Search */}
              <div className="flex-1 min-w-[150px]">
                <input
                  type="text"
                  value={searchText}
                  onChange={(e) => setSearchText(e.target.value)}
                  placeholder={t("fund_search")}
                  className="w-full rounded-lg border border-gray-300 px-3 py-1.5 text-xs focus:border-blue-500 focus:outline-none dark:border-gray-600 dark:bg-gray-800 dark:text-white"
                />
              </div>
              {hasAnyFilter && (
                <button
                  onClick={resetFilters}
                  className="rounded-lg px-3 py-1.5 text-xs text-gray-500 hover:bg-gray-200 dark:hover:bg-gray-700"
                >
                  {t("fund_reset")}
                </button>
              )}
            </div>
            </div>
            )}
          </div>

          {/* Main content: split layout */}
          <div className={selectedTicker && !isMobile ? "flex flex-col lg:flex-row lg:items-start lg:gap-5" : ""}>
            {/* 종목 리스트 */}
            <div className={
              selectedTicker && !isMobile
                ? "h-[50vh] overflow-y-auto overscroll-contain border border-gray-200 rounded-xl dark:border-gray-700 lg:w-[480px] lg:flex-shrink-0 lg:h-[calc(100vh-300px)] lg:sticky lg:top-20"
                : "w-full"
            }>
              <div className={selectedTicker && !isMobile ? "p-2" : ""}>
                {stockListSection}
              </div>
            </div>

            {/* 분석 패널 (PC only - 모바일은 위의 fullscreen overlay 사용) */}
            {selectedTicker && selectedStock && !isMobile && (
              <div className="h-[50vh] overflow-y-auto overscroll-contain lg:flex-1 lg:h-[calc(100vh-300px)] lg:sticky lg:top-20">
                <StockAnalysisPanel
                  key={selectedTicker}
                  ticker={selectedTicker}
                  stockName={stockDisplayName(selectedStock, lang)}
                  fundamentalData={selectedStock || undefined}
                  onClose={() => setSelectedTicker(null)}
                  initialTab={panelTab}
                  onTabChange={setPanelTab}
                />
              </div>
            )}
          </div>
        </>
      ) : (
        <div className="rounded-xl border border-gray-200 p-12 text-center dark:border-gray-800">
          <p className="text-gray-400">{t("fund_empty")}</p>
          <p className="mt-2 text-xs text-gray-400">{t("fund_empty_desc")}</p>
        </div>
      )}

      <div className="mt-8 rounded-lg bg-gray-50 p-3 text-center text-[10px] text-gray-400 dark:bg-gray-800">
        {t("fund_disclaimer")}
      </div>

      {/* QuickAdd Modal */}
      {quickAddTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50" onClick={() => setQuickAddTarget(null)}>
          <div className="w-80 rounded-xl bg-white p-5 shadow-xl dark:bg-gray-900" onClick={(e) => e.stopPropagation()}>
            <h3 className="mb-3 font-semibold text-gray-900 dark:text-white">
              {quickAddTarget} {t("port_add_section")}
            </h3>
            <div className="space-y-3">
              <div>
                <label className="mb-1 block text-xs text-gray-500">{t("port_buy_price")}</label>
                <input
                  type="number"
                  value={qaPrice}
                  onChange={(e) => setQaPrice(e.target.value)}
                  className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none dark:border-gray-600 dark:bg-gray-800 dark:text-white"
                  placeholder="0"
                  autoFocus
                />
              </div>
              <div>
                <label className="mb-1 block text-xs text-gray-500">{t("port_qty")}</label>
                <input
                  type="number"
                  value={qaQty}
                  onChange={(e) => setQaQty(e.target.value)}
                  className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none dark:border-gray-600 dark:bg-gray-800 dark:text-white"
                  placeholder="1"
                />
              </div>
            </div>
            <div className="mt-4 flex gap-2">
              <button
                onClick={() => setQuickAddTarget(null)}
                className="flex-1 rounded-lg border border-gray-300 py-2 text-sm text-gray-600 hover:bg-gray-50 dark:border-gray-600 dark:text-gray-400 dark:hover:bg-gray-800"
              >
                {t("port_memo_cancel")}
              </button>
              <button
                onClick={handleQuickAdd}
                disabled={qaAdding || !qaPrice}
                className="flex-1 rounded-lg bg-blue-600 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50"
              >
                {qaAdding ? "..." : t("port_add")}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
