"use client";

import { staticFetch } from "@/lib/staticData";
import { useEffect, useState, useMemo } from "react";
import { useRouter } from "next/navigation";
import { useLang } from "@/contexts/LanguageContext";

interface EconomicEvent {
  id: number;
  event_date: string;
  event_time: string | null;
  country: string;
  title: string;
  impact: string | null;
  forecast: string | null;
  previous: string | null;
  actual: string | null;
}

const COUNTRY_FLAG: Record<string, string> = {
  US: "🇺🇸", EU: "🇪🇺", GB: "🇬🇧", JP: "🇯🇵", CN: "🇨🇳",
  KR: "🇰🇷", AU: "🇦🇺", CA: "🇨🇦", CH: "🇨🇭", NZ: "🇳🇿",
  SG: "🇸🇬", HK: "🇭🇰", DE: "🇩🇪", FR: "🇫🇷", IN: "🇮🇳",
};

const COUNTRY_NAME: Record<string, Record<string, string>> = {
  ko: {
    US: "미국", EU: "유로존", GB: "영국", JP: "일본", CN: "중국",
    KR: "한국", AU: "호주", CA: "캐나다", CH: "스위스", NZ: "뉴질랜드",
    SG: "싱가포르", HK: "홍콩", DE: "독일", FR: "프랑스", IN: "인도",
  },
  en: {
    US: "US", EU: "Eurozone", GB: "UK", JP: "Japan", CN: "China",
    KR: "Korea", AU: "Australia", CA: "Canada", CH: "Switzerland", NZ: "New Zealand",
    SG: "Singapore", HK: "Hong Kong", DE: "Germany", FR: "France", IN: "India",
  },
};

const IMPACT_STYLE: Record<string, { dot: string; badge: string }> = {
  High:   { dot: "bg-red-500",    badge: "bg-red-100 text-red-700 dark:bg-red-900 dark:text-red-300" },
  Medium: { dot: "bg-orange-400", badge: "bg-orange-100 text-orange-700 dark:bg-orange-900 dark:text-orange-300" },
  Low:    { dot: "bg-yellow-400", badge: "bg-yellow-100 text-yellow-700 dark:bg-yellow-900 dark:text-yellow-300" },
};

const IMPACT_ORDER: Record<string, number> = { High: 0, Medium: 1, Low: 2 };

const TODAY = new Date().toISOString().split("T")[0];

function formatDate(dateStr: string, lang: string) {
  const d = new Date(dateStr);
  return d.toLocaleDateString(lang === "ko" ? "ko-KR" : "en-US", { month: "long", day: "numeric", weekday: "short" });
}

function formatDateShort(dateStr: string, lang: string) {
  const d = new Date(dateStr);
  const mm = d.getMonth() + 1;
  const dd = d.getDate();
  const day = lang === "ko"
    ? ["일", "월", "화", "수", "목", "금", "토"][d.getDay()]
    : ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"][d.getDay()];
  return { md: `${mm}/${dd}`, day };
}

function isToday(dateStr: string) {
  return dateStr === TODAY;
}

export default function EconomicPage() {
  const router = useRouter();
  const { t, lang } = useLang();
  const [events, setEvents] = useState<EconomicEvent[]>([]);

  const [loading, setLoading] = useState(true);
  const [impactFilter, setImpactFilter] = useState<string>("all");
  const [selectedCountries, setSelectedCountries] = useState<string[]>([]);
  const [selectedDates, setSelectedDates] = useState<string[]>([TODAY]);

  const fetchEvents = async () => {
    try {
      const res = await staticFetch("/api/v1/economic-calendar");
      if (res.ok) setEvents(await res.json());
    } catch {}
    finally { setLoading(false); }
  };

  useEffect(() => { fetchEvents(); }, []);

  const countries = useMemo(() => {
    const set = new Set(events.map(e => e.country));
    return Array.from(set).sort();
  }, [events]);

  const allDates = useMemo(() => {
    const set = new Set(events.map(e => e.event_date));
    return Array.from(set).sort();
  }, [events]);

  const toggleCountry = (c: string) => {
    setSelectedCountries(prev =>
      prev.includes(c) ? prev.filter(x => x !== c) : [...prev, c]
    );
  };

  const toggleDate = (d: string) => {
    setSelectedDates(prev =>
      prev.includes(d) ? prev.filter(x => x !== d) : [...prev, d]
    );
  };

  const filtered = useMemo(() => {
    return events.filter(e => {
      if (impactFilter !== "all" && e.impact !== impactFilter) return false;
      if (selectedCountries.length > 0 && !selectedCountries.includes(e.country)) return false;
      if (selectedDates.length > 0 && !selectedDates.includes(e.event_date)) return false;
      return true;
    });
  }, [events, impactFilter, selectedCountries, selectedDates]);

  const grouped = useMemo(() => {
    const map = new Map<string, EconomicEvent[]>();
    for (const ev of filtered) {
      const key = ev.event_date;
      if (!map.has(key)) map.set(key, []);
      map.get(key)!.push(ev);
    }
    for (const [, arr] of map) {
      arr.sort((a, b) => (IMPACT_ORDER[a.impact ?? "Low"] ?? 3) - (IMPACT_ORDER[b.impact ?? "Low"] ?? 3));
    }
    return Array.from(map.entries()).sort(([a], [b]) => a.localeCompare(b));
  }, [filtered]);

  const highCount = events.filter(e => e.impact === "High").length;

  const impactLabel = (v: string) =>
    v === "High" ? t("impact_high") : v === "Medium" ? t("impact_medium") : t("impact_low");

  return (
    <div className="mx-auto max-w-4xl px-4 py-6 sm:px-6">
      {/* Header */}
      <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-bold text-gray-900 dark:text-white sm:text-2xl">
            {t("econ_title")}
          </h1>
          <p className="mt-0.5 text-xs text-gray-500">
            {t("econ_subtitle")}
          </p>
        </div>
      </div>

      {/* Summary */}
      <div className="mb-4 grid grid-cols-3 gap-3">
        {[
          { label: t("econ_total"), value: events.length, color: "text-gray-900 dark:text-white" },
          { label: t("econ_high"), value: highCount, color: "text-red-600 dark:text-red-400" },
          { label: t("econ_period"), value: "-7/+7", color: "text-blue-600 dark:text-blue-400" },
        ].map(({ label, value, color }) => (
          <div key={label} className="rounded-xl border border-gray-200 p-3 dark:border-gray-800">
            <div className="text-[10px] text-gray-400">{label}</div>
            <div className={`text-xl font-bold ${color}`}>{value}</div>
          </div>
        ))}
      </div>

      {/* Date filter */}
      <div className="mb-3">
        <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-hide">
          <span className="shrink-0 text-xs text-gray-400">{t("econ_date")}</span>
          <button
            onClick={() => setSelectedDates([])}
            className={`shrink-0 rounded-lg px-3 py-1.5 text-xs font-medium transition ${
              selectedDates.length === 0
                ? "bg-blue-600 text-white"
                : "bg-gray-100 text-gray-500 dark:bg-gray-800 dark:text-gray-400"
            }`}
          >
            {t("f_all")}
          </button>
          {allDates.map(d => {
            const { md, day } = formatDateShort(d, lang);
            const isSelected = selectedDates.includes(d);
            const todayDate = isToday(d);
            return (
              <button
                key={d}
                onClick={() => toggleDate(d)}
                className={`shrink-0 flex flex-col items-center rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                  isSelected
                    ? "bg-blue-600 text-white"
                    : todayDate
                    ? "border border-blue-400 bg-blue-50 text-blue-600 dark:bg-blue-950 dark:text-blue-300"
                    : "bg-gray-100 text-gray-500 dark:bg-gray-800 dark:text-gray-400"
                }`}
              >
                <span className="leading-tight">{md}</span>
                <span className={`text-[9px] leading-tight ${isSelected ? "text-blue-200" : todayDate ? "text-blue-400" : "text-gray-400"}`}>
                  {todayDate ? t("econ_today") : day}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Impact + Country filters */}
      <div className="mb-4 flex flex-wrap gap-2">
        {/* Impact */}
        <div className="flex items-center gap-1">
          <span className="text-xs text-gray-400">{t("econ_impact")}</span>
          {(["all", "High", "Medium", "Low"] as const).map(v => (
            <button
              key={v}
              onClick={() => setImpactFilter(v)}
              className={`rounded-full px-2.5 py-1 text-xs font-medium transition ${
                impactFilter === v
                  ? v === "High" ? "bg-red-500 text-white"
                    : v === "Medium" ? "bg-orange-400 text-white"
                    : v === "Low" ? "bg-yellow-400 text-white"
                    : "bg-blue-600 text-white"
                  : "bg-gray-100 text-gray-500 dark:bg-gray-800 dark:text-gray-400"
              }`}
            >
              {v === "all" ? t("f_all") : impactLabel(v)}
            </button>
          ))}
        </div>
        {/* Country (multi-select) */}
        <div className="flex items-center gap-1 overflow-x-auto pb-1">
          <span className="shrink-0 text-xs text-gray-400">{t("econ_country")}</span>
          <button
            onClick={() => setSelectedCountries([])}
            className={`rounded-full px-2.5 py-1 text-xs font-medium transition ${selectedCountries.length === 0 ? "bg-blue-600 text-white" : "bg-gray-100 text-gray-500 dark:bg-gray-800 dark:text-gray-400"}`}
          >
            {t("f_all")}
          </button>
          {countries.map(c => (
            <button
              key={c}
              onClick={() => toggleCountry(c)}
              className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-medium transition ${selectedCountries.includes(c) ? "bg-blue-600 text-white" : "bg-gray-100 text-gray-500 dark:bg-gray-800 dark:text-gray-400"}`}
            >
              {COUNTRY_FLAG[c] ?? ""} {c}
            </button>
          ))}
        </div>
      </div>

      {/* Content */}
      {loading ? (
        <div className="py-20 text-center text-sm text-gray-400 animate-pulse">
          {t("econ_loading")}
        </div>
      ) : grouped.length === 0 ? (
        <div className="rounded-xl border border-dashed border-gray-300 py-16 text-center dark:border-gray-700">
          <p className="text-sm text-gray-400">{t("econ_no_data")}</p>
        </div>
      ) : (
        <div className="space-y-6">
          {grouped.map(([dateKey, dayEvents]) => (
            <div key={dateKey}>
              {/* Date header */}
              <div className={`mb-2 flex items-center gap-2 ${isToday(dateKey) ? "text-blue-600 dark:text-blue-400" : "text-gray-700 dark:text-gray-300"}`}>
                <span className="text-sm font-bold">{formatDate(dateKey, lang)}</span>
                {isToday(dateKey) && (
                  <span className="rounded bg-blue-100 px-1.5 py-0.5 text-[10px] font-bold text-blue-600 dark:bg-blue-900 dark:text-blue-300">
                    {t("econ_today")}
                  </span>
                )}
                <span className="text-xs text-gray-400">{dayEvents.length}{t("econ_events")}</span>
              </div>

              {/* Events */}
              <div className="overflow-x-auto rounded-xl border border-gray-200 dark:border-gray-800">
                <table className="w-full min-w-[720px] table-fixed text-sm">
                  <thead>
                    <tr className="border-b border-gray-100 bg-gray-50 dark:border-gray-800 dark:bg-gray-900">
                      <th className="w-14 px-3 py-2 text-left text-[10px] font-medium text-gray-400 whitespace-nowrap">{t("econ_col_time")}</th>
                      <th className="w-20 px-3 py-2 text-left text-[10px] font-medium text-gray-400 whitespace-nowrap">{t("econ_col_country")}</th>
                      <th className="px-3 py-2 text-left text-[10px] font-medium text-gray-400 whitespace-nowrap">{t("econ_col_event")}</th>
                      <th className="w-14 sm:w-20 px-3 py-2 text-center text-[10px] font-medium text-gray-400 whitespace-nowrap">{t("econ_col_impact")}</th>
                      <th className="w-16 px-3 py-2 text-right text-[10px] font-medium text-gray-400 whitespace-nowrap">{t("econ_col_prev")}</th>
                      <th className="w-16 px-3 py-2 text-right text-[10px] font-medium text-gray-400 whitespace-nowrap">{t("econ_col_forecast")}</th>
                      <th className="w-16 px-3 py-2 text-right text-[10px] font-medium text-gray-400 whitespace-nowrap">{t("econ_col_actual")}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
                    {dayEvents.map(ev => {
                      const imp = IMPACT_STYLE[ev.impact ?? ""] ?? IMPACT_STYLE["Low"];
                      const hasActual = ev.actual && ev.actual !== "";
                      return (
                        <tr key={ev.id} className="bg-white hover:bg-gray-50 dark:bg-gray-900 dark:hover:bg-gray-800">
                          <td className="px-3 py-2.5 text-xs text-gray-400 whitespace-nowrap">
                            {ev.event_time || "—"}
                          </td>
                          <td className="px-3 py-2.5 whitespace-nowrap">
                            <div className="flex items-center gap-1">
                              <span>{COUNTRY_FLAG[ev.country] ?? "🌐"}</span>
                              <span className="text-xs text-gray-500">{COUNTRY_NAME[lang]?.[ev.country] ?? ev.country}</span>
                            </div>
                          </td>
                          <td className="px-3 py-2.5">
                            <span className="text-xs font-medium text-gray-800 dark:text-gray-200">
                              {ev.title}
                            </span>
                          </td>
                          <td className="px-3 py-2.5 text-center">
                            {/* mobile: dot only */}
                            <span className={`sm:hidden inline-block h-2.5 w-2.5 rounded-full ${imp.dot}`} />
                            {/* desktop: full pill badge */}
                            <span className={`hidden sm:inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-medium ${imp.badge}`}>
                              <span className={`h-1.5 w-1.5 rounded-full ${imp.dot}`} />
                              {ev.impact ? impactLabel(ev.impact) : impactLabel("Low")}
                            </span>
                          </td>
                          <td className="px-3 py-2.5 text-right text-xs text-gray-500 font-mono">
                            {ev.previous || "—"}
                          </td>
                          <td className="px-3 py-2.5 text-right text-xs text-gray-500 font-mono">
                            {ev.forecast || "—"}
                          </td>
                          <td className="px-3 py-2.5 text-right font-mono">
                            {hasActual ? (
                              <span className={`text-xs font-bold ${
                                ev.actual !== ev.forecast ? "text-blue-600 dark:text-blue-400" : "text-gray-700 dark:text-gray-300"
                              }`}>
                                {ev.actual}
                              </span>
                            ) : (
                              <span className="text-xs text-gray-300 dark:text-gray-600">{t("econ_pending")}</span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Disclaimer */}
      <div className="mt-8 rounded-lg bg-gray-50 px-4 py-3 dark:bg-gray-900">
        <p className="text-[10px] text-gray-400 text-center leading-relaxed">
          {t("econ_disclaimer")}
        </p>
      </div>
    </div>
  );
}
