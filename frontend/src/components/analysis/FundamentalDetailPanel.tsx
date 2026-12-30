"use client";

import { FundamentalRow } from "@/lib/api";
import { useLang } from "@/contexts/LanguageContext";
import type { Lang } from "@/contexts/LanguageContext";
import AnnualSummaryTable from "./AnnualSummaryTable";

interface Props {
  data: FundamentalRow;
  /** 연간 A/E 테이블 표시 여부 (stock 상세 페이지에서만 사용) */
  showAnnual?: boolean;
}

const US_MARKETS = ["NASDAQ", "NYSE"];
const JP_MARKETS = ["TSE"];

function fmt(v: number | null, dec = 1): string {
  if (v == null) return "-";
  return v.toLocaleString(undefined, { maximumFractionDigits: dec, minimumFractionDigits: dec });
}

function fmtBig(v: number | null, isUS: boolean, isJP: boolean, lang: Lang): string {
  if (v == null) return "-";
  if (isUS) {
    if (Math.abs(v) >= 1e12) return "$" + (v / 1e12).toFixed(1) + "T";
    if (Math.abs(v) >= 1e9) return "$" + (v / 1e9).toFixed(1) + "B";
    if (Math.abs(v) >= 1e6) return "$" + Math.round(v / 1e6).toLocaleString() + "M";
    return "$" + v.toLocaleString();
  }
  if (isJP || lang === "ko") {
    const prefix = isJP ? "¥" : "";
    if (Math.abs(v) >= 1e12) return prefix + (v / 1e12).toFixed(1) + "兆";
    if (Math.abs(v) >= 1e8) return prefix + Math.round(v / 1e8).toLocaleString() + "億";
    return prefix + v.toLocaleString();
  }
  // en/ja fallback for non-JP non-KRX
  if (Math.abs(v) >= 1e12) return (v / 1e12).toFixed(1) + "T";
  if (Math.abs(v) >= 1e9) return (v / 1e9).toFixed(1) + "B";
  if (Math.abs(v) >= 1e6) return Math.round(v / 1e6).toLocaleString() + "M";
  return v.toLocaleString();
}

function MetricRow({
  label,
  value,
  unit,
  color,
  sub,
}: {
  label: string;
  value: string;
  unit?: string;
  color?: string;
  sub?: string;
}) {
  return (
    <div className="flex min-w-0 items-start justify-between gap-2 py-1.5">
      <span className="min-w-0 flex-1 truncate text-xs leading-snug text-gray-500">{label}</span>
      <div className="w-[48%] shrink-0 overflow-hidden text-right">
        <span className={`text-sm font-semibold ${color || "text-gray-900 dark:text-white"}`}>
          {value}{unit && <span className="ml-0.5 text-xs font-normal text-gray-400">{unit}</span>}
        </span>
        {sub && <div className="break-words text-[10px] text-gray-400">{sub}</div>}
      </div>
    </div>
  );
}

function gradeColor(val: number | null, thresholds: [number, number], invert = false): string {
  if (val == null) return "";
  const [low, high] = thresholds;
  const isGood = invert ? val <= low : val >= high;
  const isBad = invert ? val >= high : val <= low;
  if (isGood) return "text-green-600 dark:text-green-400";
  if (isBad) return "text-red-500";
  return "text-yellow-600 dark:text-yellow-400";
}

export default function FundamentalDetailPanel({ data, showAnnual = false }: Props) {
  const { lang } = useLang();
  const isUS = US_MARKETS.includes(data.market);
  const isJP = JP_MARKETS.includes(data.market);
  const T = (ko: string, en: string, ja?: string) =>
    lang === "en" ? en : lang === "ja" ? (ja ?? en) : ko;

  // Currency helpers
  const currUnit = isUS || isJP ? "" : T("원", "", "");
  const currPrefix = isUS ? "$" : isJP ? "¥" : "";
  const fmtMoney = (v: number | null) => {
    if (v == null) return "-";
    if (isUS) {
      // 미국 주식은 달러 소수점 표기 ($0.14, $0.81 등)
      // $1,000 이상의 큰 값(EPS, BPS)은 정수로 표시
      return v >= 1000
        ? currPrefix + Math.round(v).toLocaleString()
        : currPrefix + v.toFixed(2);
    }
    return currPrefix + Math.round(v).toLocaleString();
  };

  // Computed values
  const pricePerBps = data.current_price && data.bps && data.bps > 0
    ? (data.current_price / data.bps).toFixed(2)
    : null;
  const earningsYield = data.per && data.per > 0
    ? (100 / data.per).toFixed(1)
    : null;
  const dividendPayoutRatio = data.payout_ratio
    ?? (data.dps && data.eps && data.eps > 0
      ? Number(((data.dps / data.eps) * 100).toFixed(0))
      : null);

  const FREQ_LABELS: Record<string, string> = {
    quarterly:     T("분기 배당 (연 4회)", "Quarterly (4×/yr)",   "四半期配当 (年4回)"),
    "semi-annual": T("반기 배당 (연 2회)", "Semi-annual (2×/yr)", "半期配当 (年2回)"),
    annual:        T("연 1회 배당",         "Annual (1×/yr)",      "年1回配当"),
  };

  const formatDate = (d: string | null) => {
    if (!d) return null;
    const dt = new Date(d);
    return `${dt.getFullYear()}.${String(dt.getMonth() + 1).padStart(2, "0")}.${String(dt.getDate()).padStart(2, "0")}`;
  };

  const exDivFormatted      = formatDate(data.ex_dividend_date);
  const lastDivDateFormatted = formatDate(data.last_dividend_date);
  const nextDivDateFormatted = formatDate(data.next_dividend_date);

  const exDivDays   = data.ex_dividend_date
    ? Math.round((new Date(data.ex_dividend_date).getTime() - Date.now()) / 86400000) : null;
  const lastDivDays = data.last_dividend_date
    ? Math.round((Date.now() - new Date(data.last_dividend_date).getTime()) / 86400000) : null;
  const nextDivDays = data.next_dividend_date
    ? Math.round((new Date(data.next_dividend_date).getTime() - Date.now()) / 86400000) : null;

  // Dividend yield sub-label (market + lang aware)
  const divYieldSub = data.dividend_yield != null
    ? isUS
      ? `$1,000 → $${(10 * data.dividend_yield).toFixed(0)}/yr`
      : isJP
        ? lang === "ja"
          ? `¥100万投資で年¥${Math.round(10000 * data.dividend_yield).toLocaleString()}`
          : `¥1M → ¥${Math.round(10000 * data.dividend_yield).toLocaleString()}/yr`
        : T(
            `100만원 투자 시 연 ${Math.round(10000 * data.dividend_yield).toLocaleString()}원`,
            `₩1M → ₩${Math.round(10000 * data.dividend_yield).toLocaleString()}/yr`,
            `100万ウォン投資で年${Math.round(10000 * data.dividend_yield).toLocaleString()}ウォン`
          )
    : undefined;

  const dpsSub = data.current_price && data.dps
    ? T(
        `현재가 ${data.current_price.toLocaleString()}${currUnit} 대비 ${((data.dps / data.current_price) * 100).toFixed(1)}%`,
        `${((data.dps / data.current_price) * 100).toFixed(1)}% of current price`,
        `現在値比 ${((data.dps / data.current_price) * 100).toFixed(1)}%`
      )
    : undefined;

  const recentDivUnit = isUS
    ? T("/주", "/share", "/株")
    : isJP
      ? T("¥/주", "¥/share", "¥/株")
      : T("원/주", "/share", "ウォン/株");

  return (
    <div className="w-full min-w-0 overflow-x-hidden">
      {/* 연간 실적/추정 테이블 — stock 상세 페이지에서만 표시 */}
      {showAnnual && <AnnualSummaryTable ticker={data.ticker} />}

      <div className="overflow-hidden rounded-xl border border-gray-200 bg-white p-3 sm:p-5 dark:border-gray-800 dark:bg-gray-900">
      <h3 className="mb-4 text-sm font-bold text-gray-900 dark:text-white">
        {T("현재 펀더멘탈", "Current Fundamentals", "現在のファンダメンタル")}
      </h3>

      {/* ── Valuation ── */}
      <div className="mb-4">
        <div className="mb-2 text-[10px] font-semibold uppercase tracking-wider text-gray-400">
          {T("밸류에이션", "Valuation", "バリュエーション")}
        </div>
        <div className="divide-y divide-gray-100 dark:divide-gray-800">
          <MetricRow
            label={T("PER (주가수익비율)", "PER (Price/Earnings)", "PER (株価収益率)")}
            value={fmt(data.per)}
            unit={T("배", "x", "倍")}
            color={gradeColor(data.per, [8, 20], true)}
            sub={earningsYield ? `${T("이익수익률", "Earnings yield", "益回り")} ${earningsYield}%` : undefined}
          />
          <MetricRow
            label={T("PBR (주가순자산비율)", "PBR (Price/Book)", "PBR (株価純資産倍率)")}
            value={fmt(data.pbr, 2)}
            unit={T("배", "x", "倍")}
            color={gradeColor(data.pbr, [0.7, 1.5], true)}
            sub={pricePerBps ? `${T("장부가 대비", "vs Book", "簿価比")} ${pricePerBps}x` : undefined}
          />
          <MetricRow
            label={T("EPS (주당순이익)", "EPS (Earnings/Share)", "EPS (1株当たり純利益)")}
            value={fmtMoney(data.eps)}
            unit={currUnit}
          />
          <MetricRow
            label={T("BPS (주당순자산)", "BPS (Book Value/Share)", "BPS (1株当たり純資産)")}
            value={fmtMoney(data.bps)}
            unit={currUnit}
          />
        </div>
      </div>

      {/* ── Dividend ── */}
      <div className="mb-4">
        <div className="mb-2 text-[10px] font-semibold uppercase tracking-wider text-gray-400">
          {T("배당", "Dividend", "配当")}
        </div>
        <div className="divide-y divide-gray-100 dark:divide-gray-800">
          <MetricRow
            label={T("배당수익률", "Dividend Yield", "配当利回り")}
            value={data.dividend_yield != null ? fmt(data.dividend_yield) : "-"}
            unit="%"
            color={gradeColor(data.dividend_yield, [1, 3])}
            sub={divYieldSub}
          />
          <MetricRow
            label={T("주당배당금 (DPS)", "DPS (Dividend/Share)", "DPS (1株当たり配当金)")}
            value={fmtMoney(data.dps)}
            unit={currUnit}
            sub={dpsSub}
          />
          {data.last_dividend_value != null && (
            <MetricRow
              label={T("최근 배당금", "Recent Dividend", "直近配当金")}
              value={fmtMoney(data.last_dividend_value)}
              unit={recentDivUnit}
              sub={T("직전 지급 배당금액", "Last paid amount", "直前支払配当金額")}
            />
          )}
          <MetricRow
            label={T("배당주기", "Frequency", "配当頻度")}
            value={data.dividend_frequency ? FREQ_LABELS[data.dividend_frequency] || data.dividend_frequency : "-"}
          />
          <MetricRow
            label={T("직전 배당일", "Last Dividend Date", "直前配当日")}
            value={lastDivDateFormatted || "-"}
            sub={
              lastDivDays != null
                ? lastDivDays === 0
                  ? T("오늘 지급", "Paid today", "本日支払")
                  : T(`${lastDivDays}일 전 지급`, `Paid ${lastDivDays}d ago`, `${lastDivDays}日前支払`)
                : undefined
            }
          />
          <MetricRow
            label={T("예정 배당일", "Next Dividend Date", "次回配当予定日")}
            value={nextDivDateFormatted || "-"}
            color={
              nextDivDays != null && nextDivDays >= 0 && nextDivDays <= 30
                ? "text-blue-600 dark:text-blue-400"
                : undefined
            }
            sub={
              nextDivDays != null
                ? nextDivDays > 0
                  ? T(`${nextDivDays}일 후 지급 예정`, `Due in ${nextDivDays}d`, `${nextDivDays}日後支払予定`)
                  : nextDivDays === 0
                    ? T("오늘 지급 예정", "Due today", "本日支払予定")
                    : T(`${Math.abs(nextDivDays)}일 전 지급 완료`, `Paid ${Math.abs(nextDivDays)}d ago`, `${Math.abs(nextDivDays)}日前支払済`)
                : undefined
            }
          />
          <MetricRow
            label={T("배당락일", "Ex-Dividend Date", "権利落ち日")}
            value={exDivFormatted || "-"}
            sub={
              exDivDays != null
                ? exDivDays > 0
                  ? T(`${exDivDays}일 후`, `In ${exDivDays}d`, `${exDivDays}日後`)
                  : exDivDays === 0
                    ? T("오늘", "Today", "今日")
                    : T(`${Math.abs(exDivDays)}일 전`, `${Math.abs(exDivDays)}d ago`, `${Math.abs(exDivDays)}日前`)
                : undefined
            }
          />
          {dividendPayoutRatio != null && (
            <MetricRow
              label={T("배당성향", "Payout Ratio", "配当性向")}
              value={String(typeof dividendPayoutRatio === "number" ? dividendPayoutRatio.toFixed(0) : dividendPayoutRatio)}
              unit="%"
              color={gradeColor(Number(dividendPayoutRatio), [20, 80], false)}
              sub={T("순이익 대비 배당금 비율", "Dividend to net income ratio", "純利益に対する配当比率")}
            />
          )}
        </div>
      </div>

      {/* ── Profitability ── */}
      <div className="mb-4">
        <div className="mb-2 text-[10px] font-semibold uppercase tracking-wider text-gray-400">
          {T("수익성", "Profitability", "収益性")}
        </div>
        <div className="divide-y divide-gray-100 dark:divide-gray-800">
          <MetricRow
            label={T("ROE (자기자본이익률)", "ROE (Return on Equity)", "ROE (自己資本利益率)")}
            value={data.roe != null ? fmt(data.roe) : "-"}
            unit="%"
            color={gradeColor(data.roe, [5, 15])}
            sub={
              data.roe != null
                ? data.roe >= 15
                  ? T("우수한 자본 효율", "Excellent capital efficiency", "優れた資本効率")
                  : data.roe >= 8
                    ? T("양호", "Good", "良好")
                    : data.roe > 0
                      ? T("개선 필요", "Needs improvement", "改善の余地あり")
                      : T("적자", "Deficit", "赤字")
                : undefined
            }
          />
          <MetricRow
            label={T("ROA (총자산이익률)", "ROA (Return on Assets)", "ROA (総資産利益率)")}
            value={data.roa != null ? fmt(data.roa) : "-"}
            unit="%"
            color={gradeColor(data.roa, [2, 8])}
          />
          <MetricRow
            label={T("영업이익률", "Operating Margin", "営業利益率")}
            value={data.operating_margin != null ? fmt(data.operating_margin) : "-"}
            unit="%"
            color={gradeColor(data.operating_margin, [5, 15])}
          />
        </div>
      </div>

      {/* ── Financial Stability ── */}
      <div className="mb-4">
        <div className="mb-2 text-[10px] font-semibold uppercase tracking-wider text-gray-400">
          {T("재무안정성", "Financial Stability", "財務安定性")}
        </div>
        <div className="divide-y divide-gray-100 dark:divide-gray-800">
          <MetricRow
            label={T("부채비율", "Debt Ratio", "負債比率")}
            value={data.debt_ratio != null ? fmt(data.debt_ratio, 0) : "-"}
            unit="%"
            color={gradeColor(data.debt_ratio, [50, 200], true)}
            sub={
              data.debt_ratio != null
                ? data.debt_ratio <= 50
                  ? T("매우 안정", "Very stable", "非常に安定")
                  : data.debt_ratio <= 100
                    ? T("안정", "Stable", "安定")
                    : data.debt_ratio <= 200
                      ? T("보통", "Moderate", "普通")
                      : T("주의", "Caution", "要注意")
                : undefined
            }
          />
          <MetricRow
            label={T("유동비율", "Current Ratio", "流動比率")}
            value={data.current_ratio != null ? fmt(data.current_ratio, 0) : "-"}
            unit="%"
            color={gradeColor(data.current_ratio, [100, 200])}
            sub={
              data.current_ratio != null
                ? data.current_ratio >= 200
                  ? T("단기 지급 여력 충분", "Strong liquidity", "短期支払能力十分")
                  : data.current_ratio >= 100
                    ? T("양호", "Good", "良好")
                    : T("단기 유동성 부족", "Low liquidity", "短期流動性不足")
                : undefined
            }
          />
        </div>
      </div>

      {/* ── Scale ── */}
      <div>
        <div className="mb-2 text-[10px] font-semibold uppercase tracking-wider text-gray-400">
          {T("규모", "Scale", "規模")}
        </div>
        <div className="divide-y divide-gray-100 dark:divide-gray-800">
          <MetricRow
            label={T("시가총액", "Market Cap", "時価総額")}
            value={fmtBig(data.market_cap, isUS, isJP, lang)}
            sub={
              data.market_cap != null
                ? isUS
                  ? data.market_cap >= 200e9
                    ? T("대형주", "Large Cap", "大型株")
                    : data.market_cap >= 10e9
                      ? T("중형주", "Mid Cap", "中型株")
                      : T("소형주", "Small Cap", "小型株")
                  : data.market_cap >= 10e12
                    ? T("대형주", "Large Cap", "大型株")
                    : data.market_cap >= 1e12
                      ? T("중형주", "Mid Cap", "中型株")
                      : T("소형주", "Small Cap", "小型株")
                : undefined
            }
          />
          <MetricRow label={T("매출액", "Revenue", "売上高")} value={fmtBig(data.revenue, isUS, isJP, lang)} />
          <MetricRow
            label={T("영업이익", "Operating Income", "営業利益")}
            value={fmtBig(data.operating_profit, isUS, isJP, lang)}
            color={data.operating_profit != null && data.operating_profit > 0 ? "text-green-600 dark:text-green-400" : data.operating_profit != null ? "text-red-500" : ""}
          />
          <MetricRow
            label={T("당기순이익", "Net Income", "当期純利益")}
            value={fmtBig(data.net_income, isUS, isJP, lang)}
            color={data.net_income != null && data.net_income > 0 ? "text-green-600 dark:text-green-400" : data.net_income != null ? "text-red-500" : ""}
          />
        </div>
      </div>
    </div>
    </div>
  );
}
