"use client";

import { useEffect, useState } from "react";
import { api, AnnualFundamentalRow } from "@/lib/api";
import { useLang } from "@/contexts/LanguageContext";

interface Props {
  ticker: string;
}

function fmt(v: number | null, dec = 2): string {
  if (v == null) return "-";
  return v.toLocaleString(undefined, {
    minimumFractionDigits: dec,
    maximumFractionDigits: dec,
  });
}

function fmtInt(v: number | null): string {
  if (v == null) return "-";
  return Math.round(v).toLocaleString();
}

/** 전년 대비 증감률 계산 */
function growthRate(curr: number | null, prev: number | null): number | null {
  if (curr == null || prev == null || prev === 0) return null;
  return ((curr - prev) / Math.abs(prev)) * 100;
}

function GrowthBadge({ rate }: { rate: number | null }) {
  if (rate == null) return null;
  const positive = rate >= 0;
  return (
    <span
      className={`ml-1 text-[9px] font-semibold ${
        positive ? "text-green-500" : "text-red-400"
      }`}
    >
      {positive ? "▲" : "▼"}{Math.abs(rate).toFixed(0)}%
    </span>
  );
}

interface MetricDef {
  key: keyof AnnualFundamentalRow;
  labelKo: string;
  labelEn: string;
  labelJa: string;
  unit: string;
  fmt: (v: number | null) => string;
  growth?: boolean; // 전년비 표시 여부
}

const METRICS: MetricDef[] = [
  { key: "per",              labelKo: "PER",      labelEn: "PER",      labelJa: "PER",      unit: "x",  fmt: (v) => fmt(v, 2) },
  { key: "pbr",              labelKo: "PBR",      labelEn: "PBR",      labelJa: "PBR",      unit: "x",  fmt: (v) => fmt(v, 2) },
  { key: "roe",              labelKo: "ROE",      labelEn: "ROE",      labelJa: "ROE",      unit: "%",  fmt: (v) => fmt(v, 1) },
  { key: "eps",              labelKo: "EPS",      labelEn: "EPS",      labelJa: "EPS",      unit: "원", fmt: fmtInt, growth: true },
  { key: "bps",              labelKo: "BPS",      labelEn: "BPS",      labelJa: "BPS",      unit: "원", fmt: fmtInt },
  { key: "dps",              labelKo: "DPS",      labelEn: "DPS",      labelJa: "DPS",      unit: "원", fmt: fmtInt },
  { key: "revenue",          labelKo: "매출액",   labelEn: "Revenue",  labelJa: "売上高",   unit: "억", fmt: fmtInt, growth: true },
  { key: "operating_profit", labelKo: "영업이익", labelEn: "Op. Income", labelJa: "営業利益", unit: "억", fmt: fmtInt, growth: true },
  { key: "net_income",       labelKo: "순이익",   labelEn: "Net Income", labelJa: "純利益", unit: "억", fmt: fmtInt, growth: true },
  { key: "operating_margin", labelKo: "영업이익률", labelEn: "Op. Margin", labelJa: "営業利益率", unit: "%", fmt: (v) => fmt(v, 1) },
  { key: "debt_ratio",       labelKo: "부채비율", labelEn: "Debt Ratio", labelJa: "負債比率", unit: "%", fmt: (v) => fmt(v, 0) },
];

export default function AnnualSummaryTable({ ticker }: Props) {
  const { lang } = useLang();
  const [rows, setRows]     = useState<AnnualFundamentalRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError]   = useState(false);

  useEffect(() => {
    setLoading(true);
    setError(false);
    api.fundamentals.annual(ticker)
      .then((data) => {
        setRows(data ?? []);
        setLoading(false);
      })
      .catch(() => {
        setError(true);
        setLoading(false);
      });
  }, [ticker]);

  const T = (ko: string, en: string, ja?: string) =>
    lang === "en" ? en : lang === "ja" ? (ja ?? en) : ko;

  if (loading) {
    return (
      <div className="mb-4 rounded-xl border border-gray-200 bg-white p-4 dark:border-gray-800 dark:bg-gray-900">
        <div className="h-4 w-32 animate-pulse rounded bg-gray-200 dark:bg-gray-700 mb-3" />
        <div className="space-y-2">
          {[...Array(5)].map((_, i) => (
            <div key={i} className="h-3 w-full animate-pulse rounded bg-gray-100 dark:bg-gray-800" />
          ))}
        </div>
      </div>
    );
  }

  if (error || rows.length === 0) return null;

  // 컬럼 헤더 구성
  const cols = rows.map((r) => ({
    key:   `${r.fiscal_year}/${String(r.fiscal_month).padStart(2, "0")}`,
    label: `${r.fiscal_year}/${String(r.fiscal_month).padStart(2, "0")}`,
    type:  r.period_type,
    row:   r,
  }));

  return (
    <div className="mb-4 overflow-hidden rounded-xl border border-gray-200 bg-white dark:border-gray-800 dark:bg-gray-900">
      {/* 헤더 */}
      <div className="flex items-center justify-between px-4 pt-4 pb-2">
        <h4 className="text-sm font-bold text-gray-900 dark:text-white">
          {T("연간 투자지표", "Annual Indicators", "年間投資指標")}
        </h4>
        <div className="flex items-center gap-2 text-[10px] text-gray-400">
          <span className="flex items-center gap-1">
            <span className="inline-block h-2 w-2 rounded-full bg-gray-300 dark:bg-gray-600" />
            {T("실적", "Actual", "実績")}(A)
          </span>
          <span className="flex items-center gap-1">
            <span className="inline-block h-2 w-2 rounded-full bg-blue-400" />
            {T("추정", "Estimate", "推定")}(E)
          </span>
        </div>
      </div>

      {/* 스크롤 테이블 */}
      <div className="overflow-x-auto pb-1">
        <table className="w-full text-right text-xs">
          {/* 컬럼 헤더 행 */}
          <thead>
            <tr>
              {/* 지표명 컬럼 */}
              <th className="sticky left-0 z-10 bg-white px-4 py-1.5 text-left text-[10px] font-medium text-gray-400 dark:bg-gray-900">
                {T("지표", "Metric", "指標")}
              </th>
              {cols.map((col) => (
                <th
                  key={col.key}
                  className={`min-w-[88px] px-3 py-1.5 text-[10px] font-semibold ${
                    col.type === "E"
                      ? "text-blue-500 dark:text-blue-400"
                      : "text-gray-500 dark:text-gray-400"
                  }`}
                >
                  <div>{col.label}</div>
                  <div
                    className={`text-[9px] font-normal ${
                      col.type === "E"
                        ? "text-blue-400"
                        : "text-gray-400"
                    }`}
                  >
                    ({col.type})
                  </div>
                </th>
              ))}
            </tr>
          </thead>

          {/* 데이터 행 */}
          <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
            {METRICS.map((metric) => {
              const label =
                lang === "en" ? metric.labelEn
                : lang === "ja" ? metric.labelJa
                : metric.labelKo;

              return (
                <tr
                  key={String(metric.key)}
                  className="hover:bg-gray-50 dark:hover:bg-gray-800/50"
                >
                  {/* 지표명 */}
                  <td className="sticky left-0 z-10 bg-white px-4 py-1.5 text-left text-[11px] text-gray-500 dark:bg-gray-900 dark:text-gray-400 whitespace-nowrap">
                    {label}
                    {metric.unit && (
                      <span className="ml-0.5 text-[9px] text-gray-400">
                        ({metric.unit})
                      </span>
                    )}
                  </td>

                  {/* 연도별 값 */}
                  {cols.map((col, colIdx) => {
                    const val     = col.row[metric.key] as number | null;
                    const prevVal = colIdx > 0
                      ? (cols[colIdx - 1].row[metric.key] as number | null)
                      : null;
                    const rate = metric.growth ? growthRate(val, prevVal) : null;
                    const isEstimate = col.type === "E";

                    return (
                      <td
                        key={col.key}
                        className={`px-3 py-1.5 font-medium tabular-nums ${
                          isEstimate
                            ? "text-blue-600 dark:text-blue-400"
                            : "text-gray-800 dark:text-gray-200"
                        }`}
                      >
                        {metric.fmt(val)}
                        {rate != null && <GrowthBadge rate={rate} />}
                      </td>
                    );
                  })}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* 출처 */}
      <div className="px-4 pb-3 pt-1 text-[9px] text-gray-300 dark:text-gray-600">
        {T(
          "출처: 네이버 금융 / DART 전자공시 | 단위: 억원(재무), 원(주당), %(비율), 배(밸류에이션)",
          "Source: Naver Finance / DART | Unit: 100M KRW (financials), KRW (per share), % (ratios), x (valuation)",
          "出典: Naver Finance / DART | 単位: 億ウォン(財務), ウォン(1株), %(比率), 倍(バリュエーション)"
        )}
      </div>
    </div>
  );
}
