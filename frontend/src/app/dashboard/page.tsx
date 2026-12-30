"use client";

import { useState, useEffect, useRef, useMemo, useCallback, Fragment } from "react";
import { useRouter } from "next/navigation";
import StockSearch from "@/components/common/StockSearch";
import StockAnalysisPanel from "@/components/analysis/StockAnalysisPanel";
import { api, APIError, Stock, StockSummary, DashboardData, stockDisplayName } from "@/lib/api";
import { TIMEFRAME_ORDER, DIRECTION_LABELS, DIRECTION_ARROWS } from "@/lib/constants";
import { useLang } from "@/contexts/LanguageContext";
import { usePersonalization } from "@/hooks/usePersonalization";

const PAGE_SIZE = 100;

const GRADE_STYLE: Record<string, string> = {
  A: "bg-[#dcfce7] text-[#15803d] dark:bg-green-900 dark:text-green-300",
  B: "bg-[#dbeafe] text-[#1d4ed8] dark:bg-blue-900 dark:text-blue-300",
  C: "bg-[#fef9c3] text-[#a16207] dark:bg-yellow-900 dark:text-yellow-300",
  D: "bg-[#fecaca] text-[#b91c1c] dark:bg-red-900 dark:text-red-300",
};

const DIR_COLOR: Record<string, string> = {
  bull: "text-green-500",
  bear: "text-red-500",
  neutral: "text-yellow-500",
};

type ViewMode = "card" | "list";
type SortKey = "grade" | "probability" | "alignment" | "change";
type SignalFilter = "all" | "strong" | "moderate" | "weak";
type MarketFilter = "all" | "KOSPI" | "KOSDAQ" | "US" | "TSE";
type IntradayActionFilter = "all" | "execute_buy" | "prepare" | "wait" | "execute_sell";

interface ScreenPreset {
  label: string;
  desc: string;
  grades: string[];
  dirs: string[];
  signal: SignalFilter;
  intraday: IntradayActionFilter;
  minAgreement: number;
  sort: SortKey;
}

const PRESETS: ScreenPreset[] = [
  {
    label: "상승 조건 충족",
    desc: "A/B등급 + 상승추세 + 정렬 67%↑",
    grades: ["A", "B"],
    dirs: ["bull"],
    signal: "all",
    intraday: "all",
    minAgreement: 0.67,
    sort: "probability",
  },
  {
    label: "강한 조건 감지",
    desc: "A/B/C등급 + 장중 매수조건 감지",
    grades: ["A", "B", "C"],
    dirs: ["bull"],
    signal: "all",
    intraday: "execute_buy",
    minAgreement: 0,
    sort: "alignment",
  },
  {
    label: "고정렬 조건",
    desc: "A등급 + 정렬 100% + 높은 확률",
    grades: ["A"],
    dirs: ["bull"],
    signal: "all",
    intraday: "all",
    minAgreement: 1.0,
    sort: "probability",
  },
  {
    label: "반등 조건 후보",
    desc: "하락 종목 중 B등급 이상",
    grades: ["A", "B"],
    dirs: ["bear"],
    signal: "all",
    intraday: "all",
    minAgreement: 0,
    sort: "grade",
  },
];

type DashTab = "all" | "mine";

/* ────────── QuickAddModal ────────── */
function QuickAddModal({
  ticker,
  name,
  currentPrice,
  onAdd,
  onClose,
}: {
  ticker: string;
  name: string;
  currentPrice: number | null;
  onAdd: (ticker: string, price: number, qty: number) => Promise<void>;
  onClose: () => void;
}) {
  const { t } = useLang();
  const [price, setPrice] = useState(currentPrice ? String(Math.round(currentPrice)) : "");
  const [qty, setQty] = useState("1");
  const [saving, setSaving] = useState(false);

  const handleAdd = async () => {
    const p = parseFloat(price);
    const q = parseInt(qty);
    if (!p || !q || p <= 0 || q <= 0) return;
    setSaving(true);
    try {
      await onAdd(ticker, p, q);
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40"
      onClick={onClose}
    >
      <div
        className="w-80 rounded-2xl bg-white p-5 shadow-xl dark:bg-gray-900"
        onClick={(e) => e.stopPropagation()}
      >
        <h3 className="text-sm font-bold text-gray-900 dark:text-white">
          {t("dash_portfolio_add")}
        </h3>
        <p className="mt-0.5 text-xs text-gray-500">
          {name} ({ticker})
        </p>
        <div className="mt-4 space-y-3">
          <div>
            <label className="mb-1 block text-xs text-gray-500">{t("port_buy_price")}</label>
            <input
              type="number"
              value={price}
              onChange={(e) => setPrice(e.target.value)}
              className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none dark:border-gray-700 dark:bg-gray-800 dark:text-white"
              placeholder="0"
              autoFocus
            />
          </div>
          <div>
            <label className="mb-1 block text-xs text-gray-500">{t("port_qty")}</label>
            <input
              type="number"
              value={qty}
              onChange={(e) => setQty(e.target.value)}
              className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none dark:border-gray-700 dark:bg-gray-800 dark:text-white"
              min="1"
            />
          </div>
        </div>
        <div className="mt-4 flex gap-2">
          <button
            onClick={handleAdd}
            disabled={saving}
            className="flex-1 rounded-lg bg-blue-600 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50"
          >
            {saving ? t("dash_adding") : t("port_add")}
          </button>
          <button
            onClick={onClose}
            className="rounded-lg border border-gray-300 px-4 py-2 text-sm text-gray-600 hover:bg-gray-50 dark:border-gray-700 dark:text-gray-400"
          >
            {t("port_memo_cancel")}
          </button>
        </div>
      </div>
    </div>
  );
}

/* ────────── MiniBar ────────── */
function MiniBar({ score }: { score: number }) {
  const pct = ((score + 1) / 2) * 100;
  const color = score > 0.1 ? "bg-green-500" : score < -0.1 ? "bg-red-500" : "bg-yellow-400";
  return (
    <div className="h-1.5 w-full rounded-full bg-gray-200 dark:bg-gray-700">
      <div className={`h-1.5 rounded-full ${color}`} style={{ width: `${Math.max(3, pct)}%` }} />
    </div>
  );
}

/* ────────── StockCard (카드뷰) ────────── */
const TF_KR: Record<string, string> = {
  M: "月", W: "週", D: "日", "60m": "60m", "15m": "15m", "5m": "5m",
};
const TF_ORDER_CARD = ["M", "W", "D", "60m", "15m", "5m"];

function StockCard({
  stock,
  selected,
  onClick,
  starred,
  inPortfolio,
  onStar,
  onAdd,
}: {
  stock: StockSummary;
  selected: boolean;
  onClick: () => void;
  starred?: boolean;
  inPortfolio?: boolean;
  onStar?: (e: React.MouseEvent) => void;
  onAdd?: (e: React.MouseEvent) => void;
}) {
  const { lang, t } = useLang();
  const pctChange =
    stock.current_price && stock.prev_close
      ? ((stock.current_price - stock.prev_close) / stock.prev_close) * 100
      : null;

  const layerMap: Record<string, StockSummary["layers"][0]> = {};
  for (const l of stock.layers) layerMap[l.timeframe] = l;
  const dirLabel = (dir: string) => t(`dir_${dir}` as any);

  const barColor = (dir: string) =>
    dir === "bull" ? "bg-green-500" : dir === "bear" ? "bg-red-400" : "bg-amber-400";

  return (
    <div
      onClick={onClick}
      className={`cursor-pointer rounded-xl border p-3 transition ${
        selected
          ? "border-blue-500 bg-blue-50 shadow-md ring-1 ring-blue-400 dark:bg-blue-950/50 dark:ring-blue-600"
          : "border-gray-200 bg-white hover:border-blue-300 hover:shadow-sm dark:border-gray-800 dark:bg-gray-900 dark:hover:border-blue-700"
      }`}
    >
      {/* Row 1: Name + grade */}
      <div className="flex items-center justify-between gap-1">
        <div className="flex items-center gap-1 min-w-0">
          <span className="truncate text-sm font-bold text-gray-900 dark:text-white">
            {stockDisplayName(stock, lang)}
          </span>
          <span className="shrink-0 text-[10px] text-gray-400">{stock.ticker}</span>
        </div>
        {stock.grade && (
          <span className={`shrink-0 rounded px-1.5 py-0.5 text-xs font-bold ${GRADE_STYLE[stock.grade]}`}>
            {stock.grade}
          </span>
        )}
      </div>

      {/* Row 2: Price + change */}
      <div className="mt-1.5 flex items-baseline gap-1.5">
        {stock.current_price ? (
          <>
            <span className="text-base font-semibold text-gray-900 dark:text-white">
              {stock.current_price.toLocaleString()}
            </span>
            {pctChange != null && (
              <span className={`text-xs font-medium ${pctChange >= 0 ? "text-red-500" : "text-blue-500"}`}>
                {pctChange >= 0 ? "+" : ""}{pctChange.toFixed(2)}%
              </span>
            )}
          </>
        ) : (
          <span className="text-sm text-gray-400">-</span>
        )}
      </div>

      {/* Row 3: TF colored bars */}
      <div className="mt-2.5 flex gap-[3px]">
        {TF_ORDER_CARD.map((tf) => {
          const layer = layerMap[tf];
          return (
            <div key={tf} className="flex flex-1 flex-col items-center gap-0.5">
              <div
                className={`h-2 w-full rounded-sm ${
                  layer ? barColor(layer.direction) : "bg-gray-200 dark:bg-gray-700"
                }`}
              />
              <span className="text-[8px] text-gray-400 font-mono">{TF_KR[tf]}</span>
            </div>
          );
        })}
      </div>

      {/* Row 4: direction + alignment + action buttons */}
      <div className="mt-2 flex items-center justify-between border-t border-gray-100 pt-2 dark:border-gray-800">
        <span className={`text-xs font-medium ${DIR_COLOR[stock.overall_direction || "neutral"]}`}>
          {DIRECTION_ARROWS[stock.overall_direction || "neutral"]}
          {" "}{dirLabel(stock.overall_direction || "neutral")}
          {stock.agreement_ratio != null && (
            <span className="text-gray-400">
              {" · "}{t("col_alignment")} {Math.round(stock.agreement_ratio * 6)}/6
            </span>
          )}
        </span>
        <div className="flex items-center gap-1">
          {stock.tb_probability != null && (
            <span className="text-[10px] text-gray-400">
              {Math.round(stock.tb_probability * 100)}%
            </span>
          )}
          {onStar && (
            <button
              onClick={onStar}
              className={`rounded p-1 text-sm transition hover:scale-110 ${
                starred ? "text-yellow-400" : "text-gray-300 hover:text-yellow-400"
              }`}
              title={starred ? "관심 목록에서 제거" : "관심 목록에 추가"}
            >
              {starred ? "★" : "☆"}
            </button>
          )}
          {onAdd && (
            <button
              onClick={onAdd}
              className={`rounded p-1 text-xs transition hover:scale-110 ${
                inPortfolio ? "text-blue-400" : "text-gray-300 hover:text-blue-500"
              }`}
              title={inPortfolio ? "포트폴리오에 있음" : "포트폴리오에 추가"}
            >
              {inPortfolio ? "📋" : "＋"}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

/* ────────── StockRow (리스트뷰) ────────── */
function StockRow({
  stock,
  selected,
  onClick,
  checked,
  onCheck,
  starred,
  inPortfolio,
  onStar,
  onAdd,
}: {
  stock: StockSummary;
  selected: boolean;
  onClick: () => void;
  checked?: boolean;
  onCheck?: (e: React.MouseEvent) => void;
  starred?: boolean;
  inPortfolio?: boolean;
  onStar?: (e: React.MouseEvent) => void;
  onAdd?: (e: React.MouseEvent) => void;
}) {
  const { lang, t } = useLang();
  const pctChange =
    stock.current_price && stock.prev_close
      ? ((stock.current_price - stock.prev_close) / stock.prev_close) * 100
      : null;
  const dirLabel = (dir: string) => t(`dir_${dir}` as any);

  return (
    <tr
      onClick={onClick}
      className={`cursor-pointer border-b transition ${
        selected
          ? "bg-blue-50 dark:bg-blue-950/50"
          : "hover:bg-gray-50 dark:hover:bg-gray-800/50"
      } border-gray-100 dark:border-gray-800`}
    >
      {/* 체크박스 */}
      {onCheck && (
        <td className="pl-3 py-2.5" onClick={onCheck}>
          <input
            type="checkbox"
            readOnly
            checked={!!checked}
            className="accent-blue-600 cursor-pointer"
          />
        </td>
      )}
      {/* 종목명 */}
      <td className="py-2.5 pl-3 pr-2">
        <div className="flex items-center gap-2">
          <span className="text-sm font-medium text-gray-900 dark:text-white">{stockDisplayName(stock, lang)}</span>
          <span className="text-xs text-gray-400">{stock.ticker}</span>
        </div>
      </td>
      {/* 등급 */}
      <td className="px-2 py-2.5 text-center">
        {stock.grade && (
          <span className={`rounded px-1.5 py-0.5 text-xs font-bold ${GRADE_STYLE[stock.grade]}`}>
            {stock.grade}
          </span>
        )}
      </td>
      {/* 방향 */}
      <td className="px-2 py-2.5 text-center">
        <span className={`text-xs font-medium ${DIR_COLOR[stock.overall_direction || "neutral"]}`}>
          {DIRECTION_ARROWS[stock.overall_direction || "neutral"]}{" "}
          {dirLabel(stock.overall_direction || "neutral")}
        </span>
      </td>
      {/* 현재가 */}
      <td className="px-2 py-2.5 text-right">
        {stock.current_price ? (
          <span className="text-sm font-medium text-gray-900 dark:text-white">
            {stock.current_price.toLocaleString()}
          </span>
        ) : (
          <span className="text-xs text-gray-400">-</span>
        )}
      </td>
      {/* 등락률 */}
      <td className="px-2 py-2.5 text-right">
        {pctChange != null ? (
          <span className={`text-xs font-medium ${pctChange >= 0 ? "text-red-500" : "text-blue-500"}`}>
            {pctChange >= 0 ? "+" : ""}{pctChange.toFixed(2)}%
          </span>
        ) : (
          <span className="text-xs text-gray-400">-</span>
        )}
      </td>
      {/* 정렬도 */}
      <td className="px-2 py-2.5 text-center">
        {stock.agreement_ratio != null ? (
          <span className="text-xs text-gray-600 dark:text-gray-400">
            {Math.round(stock.agreement_ratio * 100)}%
          </span>
        ) : (
          <span className="text-xs text-gray-400">-</span>
        )}
      </td>
      {/* 확률 */}
      <td className="px-2 py-2.5 text-center">
        {stock.tb_probability != null ? (
          <span className="text-xs text-gray-600 dark:text-gray-400">
            {Math.round(stock.tb_probability * 100)}%
          </span>
        ) : (
          <span className="text-xs text-gray-400">-</span>
        )}
      </td>
      {/* 신호 */}
      <td className="px-2 py-2.5 text-center">
        {stock.entry_signal && stock.entry_signal !== "none" ? (
          <span
            className={`rounded-full px-1.5 py-0.5 text-[10px] font-medium ${
              stock.entry_signal === "strong"
                ? "bg-green-100 text-green-600 dark:bg-green-900 dark:text-green-300"
                : stock.entry_signal === "moderate"
                  ? "bg-blue-100 text-blue-600 dark:bg-blue-900 dark:text-blue-300"
                  : "bg-yellow-100 text-yellow-600 dark:bg-yellow-900 dark:text-yellow-300"
            }`}
          >
            {stock.entry_signal === "strong" ? "강" : stock.entry_signal === "moderate" ? "중" : "약"}
          </span>
        ) : (
          <span className="text-[10px] text-gray-300 dark:text-gray-600">-</span>
        )}
      </td>
      {/* 액션 버튼 */}
      <td className="px-2 py-2.5 pr-3 text-right" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-end gap-1">
          {onStar && (
            <button
              onClick={onStar}
              className={`text-sm transition hover:scale-110 ${
                starred ? "text-yellow-400" : "text-gray-300 hover:text-yellow-400"
              }`}
              title={starred ? "관심 목록에서 제거" : "관심 목록에 추가"}
            >
              {starred ? "★" : "☆"}
            </button>
          )}
          {onAdd && (
            <button
              onClick={onAdd}
              className={`text-xs transition hover:scale-110 ${
                inPortfolio ? "text-blue-400" : "text-gray-300 hover:text-blue-500"
              }`}
              title={inPortfolio ? "포트폴리오에 있음" : "포트폴리오에 추가"}
            >
              {inPortfolio ? "📋" : "＋"}
            </button>
          )}
        </div>
      </td>
    </tr>
  );
}

/* ────────── CardIcon / ListIcon ────────── */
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

/* ────────── Dashboard Page ────────── */
export default function DashboardPage() {
  const router = useRouter();
  const { t, lang } = useLang();
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);

  // View & selection
  const [viewMode, setViewMode] = useState<ViewMode>("card");
  const [selectedTicker, setSelectedTicker] = useState<string | null>(null);
  const [displayCount, setDisplayCount] = useState(PAGE_SIZE);

  // Manual filters (user-set via toggle buttons)
  const [gradeFilter, setGradeFilter] = useState<string[]>([]);
  const [dirFilter, setDirFilter] = useState<string[]>([]);
  const [signalFilter, setSignalFilter] = useState<SignalFilter>("all");
  const [marketFilter, setMarketFilter] = useState<MarketFilter>("all");
  const [intradayFilter, setIntradayFilter] = useState<IntradayActionFilter>("all");
  const [minAgreement, setMinAgreement] = useState(0);
  const [sortKey, setSortKey] = useState<SortKey>("grade");
  const [searchText, setSearchText] = useState("");

  // Preset layer (independent from manual filters, AND-combined)
  const [activePreset, setActivePreset] = useState<number | null>(null);

  const [filterOpen, setFilterOpen] = useState(true);
  useEffect(() => {
    if (window.innerWidth < 640) setFilterOpen(false);
  }, []);

  // ── 개인화 기능 ──
  const { loggedIn, watchlistSet, portfolioSet, preferences, toggleWatchlist, addToPortfolio, refresh: refreshPersonalization } = usePersonalization();
  const [dashTab, setDashTab] = useState<DashTab>("all");
  const [selectedTickers, setSelectedTickers] = useState<Set<string>>(new Set());
  const [quickAddTarget, setQuickAddTarget] = useState<StockSummary | null>(null);
  const [bulkAdding, setBulkAdding] = useState(false);

  // 저장된 성향 설정을 초기 필터로 한 번만 적용
  const prefsApplied = useRef(false);
  useEffect(() => {
    if (!preferences || prefsApplied.current) return;
    prefsApplied.current = true;
    if (preferences.default_market && preferences.default_market !== "all")
      setMarketFilter(preferences.default_market as MarketFilter);
    if (preferences.default_grade_filter)
      setGradeFilter(preferences.default_grade_filter.split(",").filter(Boolean));
    if (preferences.default_dir_filter)
      setDirFilter(preferences.default_dir_filter.split(",").filter(Boolean));
    if (preferences.default_min_agreement > 0)
      setMinAgreement(preferences.default_min_agreement);
  }, [preferences]);


  useEffect(() => {

    // Phase 1: first 50 stocks — render immediately
    api.dashboard.summary({ limit: 50, offset: 0 })
      .then((first) => {
        setData(first);
        setLoading(false);

        if (!first.has_more) return;

        // Phase 2+: fetch remaining in background, page by page until has_more=false
        setLoadingMore(true);
        const BATCH = 5000;
        const fetchNext = (offset: number) => {
          api.dashboard.summary({ limit: BATCH, offset })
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
      .catch((e: any) => {
        if (e instanceof APIError && (e.status === 401 || e.status === 403)) {
          localStorage.removeItem("token");
          router.replace("/login?redirect=/dashboard");
          return;
        }
        setLoading(false);
      });
  }, [router]);

  const handleSelect = (stock: Stock) => {
    setSelectedTicker(stock.ticker);
  };

  const handleStockClick = (ticker: string) => {
    setSelectedTicker((prev) => (prev === ticker ? null : ticker));
  };

  const applyPreset = (index: number) => {
    setActivePreset((prev) => (prev === index ? null : index));
    setDisplayCount(PAGE_SIZE);
    setSelectedTicker(null);
  };

  const resetFilters = () => {
    setGradeFilter([]);
    setDirFilter([]);
    setSignalFilter("all");
    setMarketFilter("all");
    setIntradayFilter("all");
    setMinAgreement(0);
    setSortKey("grade");
    setDisplayCount(PAGE_SIZE);
    setSearchText("");
    setActivePreset(null);
  };

  const toggleFilter = (arr: string[], val: string, setter: (v: string[]) => void) => {
    setter(arr.includes(val) ? arr.filter((v) => v !== val) : [...arr, val]);
  };

  const preset = activePreset != null ? PRESETS[activePreset] : null;
  const effectiveSortKey = preset ? preset.sort : sortKey;

  const filtered = useMemo(() => {
    if (!data) return [];

    // Merge: manual filter takes priority; preset fills in unset categories
    const effGrades = gradeFilter.length > 0 ? gradeFilter : (preset?.grades ?? []);
    const effDirs = dirFilter.length > 0 ? dirFilter : (preset?.dirs ?? []);
    const effSignal = signalFilter !== "all" ? signalFilter : (preset?.signal ?? "all");
    const effIntraday = intradayFilter !== "all" ? intradayFilter : (preset?.intraday ?? "all");
    const effAgreement = minAgreement > 0 ? minAgreement : (preset?.minAgreement ?? 0);

    let result = data.stocks.filter((s) => {
      // 내 종목 탭: 관심목록 또는 포트폴리오에 있는 종목만
      if (dashTab === "mine" && !watchlistSet.has(s.ticker) && !portfolioSet.has(s.ticker)) return false;
      if (effGrades.length > 0 && (!s.grade || !effGrades.includes(s.grade))) return false;
      if (effDirs.length > 0 && (!s.overall_direction || !effDirs.includes(s.overall_direction))) return false;
      if (effSignal !== "all" && s.entry_signal !== effSignal) return false;
      if (marketFilter !== "all") {
        if (marketFilter === "US") {
          if (s.market !== "NYSE" && s.market !== "NASDAQ" && s.market !== "AMEX") return false;
        } else if (marketFilter === "TSE") {
          if (s.market !== "TSE") return false;
        } else {
          if (s.market !== marketFilter) return false;
        }
      }
      if (effIntraday !== "all" && s.action !== effIntraday) return false;
      if (effAgreement > 0 && (s.agreement_ratio == null || s.agreement_ratio < effAgreement)) return false;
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
      return true;
    });

    const gradeOrder: Record<string, number> = { A: 0, B: 1, C: 2, D: 3 };
    const sk = effectiveSortKey;
    result.sort((a, b) => {
      switch (sk) {
        case "grade":
          return (gradeOrder[a.grade || "D"] ?? 4) - (gradeOrder[b.grade || "D"] ?? 4);
        case "probability":
          return (b.tb_probability ?? 0) - (a.tb_probability ?? 0);
        case "alignment":
          return (b.alignment_score ?? 0) - (a.alignment_score ?? 0);
        case "change": {
          const aChg = a.current_price && a.prev_close ? (a.current_price - a.prev_close) / a.prev_close : 0;
          const bChg = b.current_price && b.prev_close ? (b.current_price - b.prev_close) / b.prev_close : 0;
          return bChg - aChg;
        }
        default:
          return 0;
      }
    });

    return result;
  }, [data, gradeFilter, dirFilter, signalFilter, marketFilter, intradayFilter, minAgreement, effectiveSortKey, searchText, preset, dashTab, watchlistSet, portfolioSet]);

  // ── 일괄 추가 핸들러 ──
  const handleBulkAdd = useCallback(async () => {
    if (!loggedIn || selectedTickers.size === 0) return;
    setBulkAdding(true);
    try {
      for (const ticker of selectedTickers) {
        const stock = data?.stocks.find((s) => s.ticker === ticker);
        if (!stock || portfolioSet.has(ticker)) continue;
        await addToPortfolio(ticker, stock.current_price ?? 0, 1);
      }
      setSelectedTickers(new Set());
      await refreshPersonalization();
    } finally {
      setBulkAdding(false);
    }
  }, [loggedIn, selectedTickers, data, portfolioSet, addToPortfolio, refreshPersonalization]);

  const toggleSelectTicker = useCallback((ticker: string) => {
    setSelectedTickers((prev) => {
      const next = new Set(prev);
      if (next.has(ticker)) next.delete(ticker); else next.add(ticker);
      return next;
    });
  }, []);

  const selectedStock = selectedTicker
    ? data?.stocks.find((s) => s.ticker === selectedTicker)
    : null;

  const hasAnyFilter =
    gradeFilter.length > 0 ||
    dirFilter.length > 0 ||
    signalFilter !== "all" ||
    marketFilter !== "all" ||
    intradayFilter !== "all" ||
    minAgreement > 0 ||
    searchText.length > 0 ||
    activePreset != null;

  /* ─── Stock list section (cards or list) ─── */
  const stockListSection = (
    <>
      {/* 탭: 전체 / 내 종목 + 일괄 추가 */}
      <div className="mb-3 flex items-center gap-2 flex-wrap">
        {/* 일괄 추가 */}
        {loggedIn && selectedTickers.size > 0 && (
          <button
            onClick={handleBulkAdd}
            disabled={bulkAdding}
            className="rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-blue-700 disabled:opacity-50"
          >
            {bulkAdding ? t("dash_adding") : `${selectedTickers.size}${t("dash_bulk_add_suffix")}`}
          </button>
        )}
        {loggedIn && selectedTickers.size > 0 && (
          <button
            onClick={() => setSelectedTickers(new Set())}
            className="text-xs text-gray-400 hover:text-gray-600"
          >
            {t("dash_deselect")}
          </button>
        )}
      </div>

      {/* Results header + view toggle */}
      <div className="mb-3 flex items-center justify-between">
        <span className="flex items-center gap-2 text-sm font-medium text-gray-700 dark:text-gray-300">
          {`${Math.min(displayCount, filtered.length)}개 표시 / 총 ${filtered.length}개${hasAnyFilter || dashTab === "mine" ? ` (전체 ${data?.stocks.length ?? 0}개 중)` : ""}`}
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
              viewMode === "card"
                ? "bg-blue-600 text-white"
                : "text-gray-400 hover:text-gray-600 dark:hover:text-gray-300"
            }`}
            title="카드뷰"
          >
            <CardIcon />
          </button>
          <button
            onClick={() => setViewMode("list")}
            className={`rounded-md p-1.5 transition ${
              viewMode === "list"
                ? "bg-blue-600 text-white"
                : "text-gray-400 hover:text-gray-600 dark:hover:text-gray-300"
            }`}
            title="리스트뷰"
          >
            <ListIcon />
          </button>
        </div>
      </div>

      {filtered.length > 0 ? (
        <>
          {viewMode === "card" ? (
            /* ── Card view ── */
            <div className={`grid gap-3 ${selectedTicker ? "grid-cols-2" : "sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4"}`}>
              {filtered.slice(0, displayCount).map((stock) => (
                <StockCard
                  key={stock.ticker}
                  stock={stock}
                  selected={stock.ticker === selectedTicker}
                  onClick={() => handleStockClick(stock.ticker)}
                  starred={watchlistSet.has(stock.ticker)}
                  inPortfolio={portfolioSet.has(stock.ticker)}
                  onStar={loggedIn ? (e) => { e.stopPropagation(); toggleWatchlist(stock.ticker); } : undefined}
                  onAdd={loggedIn ? (e) => { e.stopPropagation(); setQuickAddTarget(stock); } : undefined}
                />
              ))}
            </div>
          ) : (
            /* ── List view ── */
            <div className="overflow-x-auto rounded-xl border border-gray-200 dark:border-gray-800">
              <table className="w-full text-left">
                <thead>
                  <tr className="border-b border-gray-200 bg-gray-50 dark:border-gray-700 dark:bg-gray-900">
                    {loggedIn && <th className="w-8 py-2 pl-3" />}
                    <th className="py-2 pl-3 pr-2 text-xs font-medium text-gray-500">{t("col_stock")}</th>
                    <th className="px-2 py-2 text-center text-xs font-medium text-gray-500">{t("col_grade")}</th>
                    <th className="px-2 py-2 text-center text-xs font-medium text-gray-500">{t("col_direction")}</th>
                    <th className="px-2 py-2 text-right text-xs font-medium text-gray-500">{t("col_price")}</th>
                    <th className="px-2 py-2 text-right text-xs font-medium text-gray-500">{t("col_change")}</th>
                    <th className="px-2 py-2 text-center text-xs font-medium text-gray-500">{t("col_alignment")}</th>
                    <th className="px-2 py-2 text-center text-xs font-medium text-gray-500">{t("col_probability")}</th>
                    <th className="px-2 py-2 text-center text-xs font-medium text-gray-500">{t("col_signal")}</th>
                    {loggedIn && <th className="py-2 pr-3 text-right text-xs font-medium text-gray-500">{t("dash_action_col")}</th>}
                  </tr>
                </thead>
                <tbody>
                  {filtered.slice(0, displayCount).map((stock) => (
                    <StockRow
                      key={stock.ticker}
                      stock={stock}
                      selected={stock.ticker === selectedTicker}
                      onClick={() => handleStockClick(stock.ticker)}
                      checked={selectedTickers.has(stock.ticker)}
                      onCheck={loggedIn ? (e) => { e.stopPropagation(); toggleSelectTicker(stock.ticker); } : undefined}
                      starred={watchlistSet.has(stock.ticker)}
                      inPortfolio={portfolioSet.has(stock.ticker)}
                      onStar={loggedIn ? (e) => { e.stopPropagation(); toggleWatchlist(stock.ticker); } : undefined}
                      onAdd={loggedIn ? (e) => { e.stopPropagation(); setQuickAddTarget(stock); } : undefined}
                    />
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* 더 보기 버튼 */}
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
        <div className="rounded-xl border border-dashed border-gray-300 p-12 text-center dark:border-gray-700">
          <p className="text-sm text-gray-400">{t("dash_no_result")}</p>
          <button onClick={resetFilters} className="mt-2 text-xs text-blue-500 hover:underline">
            {t("dash_reset")}
          </button>
        </div>
      )}
    </>
  );

  return (
    <div className="mx-auto max-w-[1920px] px-4 py-4 sm:px-6 sm:py-8 lg:px-8">
      {/* Header */}
      <div className="mb-4 sm:mb-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-gray-900 dark:text-white">{t("dash_title")}</h1>
          <p className="mt-0.5 text-xs sm:text-sm text-gray-500">{t("dash_subtitle")}</p>
        </div>
        <StockSearch onSelect={handleSelect} />
      </div>

      {loading ? (
        <div className="py-20 text-center text-gray-400 animate-pulse">{t("dash_loading")}</div>
      ) : data && data.stocks.length > 0 ? (
        <>
          {/* Summary strip */}
          <div className="mb-4 flex flex-wrap items-center gap-x-4 gap-y-1 rounded-lg border border-gray-200 px-4 py-2 text-xs dark:border-gray-800">
            <span className="text-gray-500">{t("dash_analyzed")} <strong className="text-gray-900 dark:text-white">{data.summary.total_analyzed}</strong></span>
            <span className="text-gray-400">·</span>
            <span className="text-gray-500">{t("dash_bullish")} <strong className="text-green-500">{data.summary.bull_count}</strong></span>
            <span className="text-gray-400">·</span>
            <span className="text-gray-500">{t("dash_grade_a")} <strong className="text-green-600">{data.summary.grade_a}</strong> <span className="text-gray-400">B {data.summary.grade_b}</span></span>
            <span className="text-gray-400">·</span>
            <span className="text-gray-500">{t("dash_risk")} <strong className="text-red-500">{data.summary.grade_d}</strong></span>
          </div>

          {/* Screening presets */}
          {(() => {
            const presetIcons = ["✓", "✓", "!", "↑"];
            const presetIconBg = ["bg-green-500", "bg-blue-500", "bg-orange-400", "bg-red-500"];
            return (
              <div className="mb-4 grid grid-cols-2 gap-2">
                {PRESETS.map((p, i) => (
                  <button
                    key={i}
                    onClick={() => applyPreset(i)}
                    className={`rounded-xl border p-3 text-left transition ${
                      activePreset === i
                        ? "border-blue-500 bg-blue-50 dark:bg-blue-950"
                        : "border-gray-200 hover:border-gray-300 dark:border-gray-700 dark:hover:border-gray-600"
                    }`}
                  >
                    <div className="flex items-center gap-2 mb-1">
                      <span
                        className={`flex h-5 w-5 shrink-0 items-center justify-center rounded text-[10px] font-bold text-white ${presetIconBg[i]}`}
                      >
                        {presetIcons[i]}
                      </span>
                      <div
                        className={`text-xs font-bold ${
                          activePreset === i ? "text-blue-600 dark:text-blue-400" : "text-gray-900 dark:text-white"
                        }`}
                      >
                        {t(`preset_${i}_label` as Parameters<typeof t>[0])}
                      </div>
                    </div>
                    <div className="ml-7 text-[10px] text-gray-400">
                      {t(`preset_${i}_desc` as Parameters<typeof t>[0])}
                    </div>
                  </button>
                ))}
              </div>
            );
          })()}

          {/* Filter panel */}
          <div className="mb-4 rounded-xl border border-gray-200 bg-gray-50 dark:border-gray-800 dark:bg-gray-900/50">
            {/* Toggle header */}
            <button
              onClick={() => setFilterOpen((v) => !v)}
              className="flex w-full items-center justify-between px-3 py-2.5 sm:px-4 sm:py-3"
            >
              <div className="flex items-center gap-2">
                <svg className="h-4 w-4 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 4h18M7 8h10M10 12h4" />
                </svg>
                <span className="text-sm font-medium text-gray-700 dark:text-gray-300">{t("dash_filter_label")}</span>
                {hasAnyFilter && (
                  <span className="rounded-full bg-blue-600 px-2 py-0.5 text-xs font-medium text-white">
                    {[
                      gradeFilter.length,
                      dirFilter.length,
                      signalFilter !== "all" ? 1 : 0,
                      marketFilter !== "all" ? 1 : 0,
                      intradayFilter !== "all" ? 1 : 0,
                      minAgreement > 0 ? 1 : 0,
                      activePreset != null ? 1 : 0,
                    ].reduce((a, b) => a + b, 0)}{t("dash_filter_active_suffix")}
                  </span>
                )}
              </div>
              <svg
                className={`h-4 w-4 text-gray-400 transition-transform ${filterOpen ? "rotate-180" : ""}`}
                fill="none" stroke="currentColor" viewBox="0 0 24 24"
              >
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
              </svg>
            </button>

            {filterOpen && (
            <div className="border-t border-gray-200 p-3 sm:p-4 dark:border-gray-700">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-2 sm:gap-x-6 sm:gap-y-3">
              {/* Grade */}
              <div className="flex items-center gap-1.5">
                <span className="text-xs text-gray-500 w-8">{t("f_grade")}</span>
                {["A", "B", "C", "D"].map((g) => (
                  <button
                    key={g}
                    onClick={() => toggleFilter(gradeFilter, g, setGradeFilter)}
                    className={`rounded-full px-2.5 py-1 text-xs font-medium transition ${
                      gradeFilter.includes(g)
                        ? GRADE_STYLE[g]
                        : "bg-gray-200 text-gray-500 dark:bg-gray-700 dark:text-gray-400"
                    }`}
                  >
                    {g}
                  </button>
                ))}
              </div>
              {/* Direction */}
              <div className="flex items-center gap-1.5">
                <span className="text-xs text-gray-500 w-8">{t("f_direction")}</span>
                {(["bull", "bear", "neutral"] as const).map((d) => (
                  <button
                    key={d}
                    onClick={() => toggleFilter(dirFilter, d, setDirFilter)}
                    className={`rounded-full px-2.5 py-1 text-xs font-medium transition ${
                      dirFilter.includes(d)
                        ? d === "bull"
                          ? "bg-green-100 text-green-700 dark:bg-green-900 dark:text-green-300"
                          : d === "bear"
                            ? "bg-red-100 text-red-700 dark:bg-red-900 dark:text-red-300"
                            : "bg-yellow-100 text-yellow-700 dark:bg-yellow-900 dark:text-yellow-300"
                        : "bg-gray-200 text-gray-500 dark:bg-gray-700 dark:text-gray-400"
                    }`}
                  >
                    {d === "bull" ? t("f_bull") : d === "bear" ? t("f_bear") : t("f_neutral")}
                  </button>
                ))}
              </div>
              {/* Signal */}
              <div className="flex items-center gap-1.5">
                <span className="text-xs text-gray-500 w-8">{t("f_signal")}</span>
                {(["all", "strong", "moderate", "weak"] as const).map((s) => (
                  <button
                    key={s}
                    onClick={() => setSignalFilter(s)}
                    className={`rounded-full px-2.5 py-1 text-xs font-medium transition ${
                      signalFilter === s
                        ? "bg-blue-600 text-white"
                        : "bg-gray-200 text-gray-500 dark:bg-gray-700 dark:text-gray-400"
                    }`}
                  >
                    {s === "all" ? t("f_all") : s === "strong" ? t("f_strong") : s === "moderate" ? t("f_moderate") : t("f_weak")}
                  </button>
                ))}
              </div>
              {/* Intraday action */}
              <div className="flex items-center gap-1.5">
                <span className="text-xs text-gray-500 w-8 shrink-0">{t("f_intraday")}</span>
                {(
                  [
                    ["all",          "f_all",             "bg-blue-600 text-white",  "bg-gray-200 text-gray-500 dark:bg-gray-700 dark:text-gray-400"],
                    ["execute_buy",  "f_intraday_buy",    "bg-green-600 text-white", "bg-gray-200 text-gray-500 dark:bg-gray-700 dark:text-gray-400"],
                    ["prepare",      "f_intraday_prepare","bg-blue-500 text-white",  "bg-gray-200 text-gray-500 dark:bg-gray-700 dark:text-gray-400"],
                    ["wait",         "f_intraday_wait",   "bg-gray-500 text-white",  "bg-gray-200 text-gray-500 dark:bg-gray-700 dark:text-gray-400"],
                    ["execute_sell", "f_intraday_sell",   "bg-red-600 text-white",   "bg-gray-200 text-gray-500 dark:bg-gray-700 dark:text-gray-400"],
                  ] as const
                ).map(([val, labelKey, activeClass, inactiveClass]) => (
                  <button
                    key={val}
                    onClick={() => setIntradayFilter(val)}
                    className={`rounded-full px-2.5 py-1 text-xs font-medium transition ${
                      intradayFilter === val ? activeClass : inactiveClass
                    }`}
                  >
                    {t(labelKey)}
                  </button>
                ))}
              </div>
              {/* Market */}
              <div className="flex items-center gap-1.5">
                <span className="text-xs text-gray-500 w-8">{t("f_market")}</span>
                {(["all", "KOSPI", "KOSDAQ", "US", "TSE"] as const).map((m) => (
                  <button
                    key={m}
                    onClick={() => setMarketFilter(m)}
                    className={`rounded-full px-2.5 py-1 text-xs font-medium transition ${
                      marketFilter === m
                        ? m === "US"
                          ? "bg-indigo-600 text-white"
                          : m === "TSE"
                          ? "bg-red-600 text-white"
                          : "bg-blue-600 text-white"
                        : "bg-gray-200 text-gray-500 dark:bg-gray-700 dark:text-gray-400"
                    }`}
                  >
                    {m === "all"
                      ? t("f_all") || "전체"
                      : m === "US"
                      ? "🇺🇸 US"
                      : m === "TSE"
                      ? "🇯🇵 JP"
                      : m}
                  </button>
                ))}
              </div>
            </div>

            {/* Second row */}
            <div className="mt-2 sm:mt-3 flex flex-wrap items-center gap-x-3 gap-y-2 sm:gap-x-6 sm:gap-y-3 border-t border-gray-200 pt-2 sm:pt-3 dark:border-gray-700">
              {/* Agreement */}
              <div className="flex items-center gap-2">
                <span className="text-xs text-gray-500">{t("f_alignment")}</span>
                <input
                  type="range"
                  min={0}
                  max={100}
                  step={10}
                  value={minAgreement * 100}
                  onChange={(e) => setMinAgreement(Number(e.target.value) / 100)}
                  className="w-24 accent-blue-600"
                />
                <span className="text-xs font-medium text-gray-700 dark:text-gray-300 w-10">
                  {minAgreement > 0 ? `${Math.round(minAgreement * 100)}%↑` : t("f_all")}
                </span>
              </div>
              {/* Sort */}
              <div className="flex items-center gap-1.5">
                <span className="text-xs text-gray-500">{t("f_sort")}</span>
                {(
                  [
                    ["grade",       "sort_grade"],
                    ["probability", "sort_probability"],
                    ["alignment",   "sort_alignment"],
                    ["change",      "sort_change"],
                  ] as const
                ).map(([key, labelKey]) => (
                  <button
                    key={key}
                    onClick={() => setSortKey(key)}
                    className={`rounded px-2 py-1 text-xs transition ${
                      sortKey === key
                        ? "bg-blue-600 text-white"
                        : "text-gray-500 hover:bg-gray-200 dark:hover:bg-gray-700"
                    }`}
                  >
                    {t(labelKey)}
                  </button>
                ))}
              </div>
              {/* Search */}
              <div className="flex-1 min-w-[150px]">
                <input
                  type="text"
                  value={searchText}
                  onChange={(e) => setSearchText(e.target.value)}
                  placeholder={t("f_search_placeholder")}
                  className="w-full rounded-lg border border-gray-300 px-3 py-1.5 text-xs focus:border-blue-500 focus:outline-none dark:border-gray-600 dark:bg-gray-800 dark:text-white"
                />
              </div>
              {/* Reset */}
              {hasAnyFilter && (
                <button
                  onClick={resetFilters}
                  className="rounded-lg px-3 py-1.5 text-xs text-gray-500 hover:bg-gray-200 dark:hover:bg-gray-700"
                >
                  {t("dash_reset_short")}
                </button>
              )}
            </div>
            </div>
            )}
          </div>

          {/* ─── Main content: split layout ─── */}
          <div className={selectedTicker ? "flex flex-col lg:flex-row lg:items-start lg:gap-5" : ""}>

            {/* 종목 리스트 */}
            <div className={
              selectedTicker
                ? "h-[50vh] overflow-y-auto overscroll-contain border border-gray-200 rounded-xl dark:border-gray-700 lg:w-[480px] lg:flex-shrink-0 lg:h-[calc(100vh-300px)] lg:sticky lg:top-20"
                : "w-full"
            }>
              <div className={selectedTicker ? "p-2" : ""}>
                {stockListSection}
              </div>
            </div>

            {/* 분석 패널 */}
            {selectedTicker && selectedStock && (
              <div className="h-[50vh] overflow-y-auto overscroll-contain lg:flex-1 lg:h-[calc(100vh-300px)] lg:sticky lg:top-20">
                <StockAnalysisPanel
                  key={selectedTicker}
                  ticker={selectedTicker}
                  stockName={stockDisplayName(selectedStock, lang)}
                  onClose={() => setSelectedTicker(null)}
                />
              </div>
            )}
          </div>

          {/* 면책 고지 */}
          <div className="mt-6 rounded-lg bg-gray-50 px-4 py-3 dark:bg-gray-900">
            <p className="text-[11px] text-gray-400 leading-relaxed text-center">
              {t("dash_disclaimer")}
            </p>
          </div>
        </>
      ) : (
        <div className="rounded-xl border border-gray-200 p-12 text-center dark:border-gray-800">
          <p className="text-gray-400">{t("dash_no_analysis")}</p>
          <p className="mt-2 text-xs text-gray-400">{t("dash_no_analysis_desc")}</p>
        </div>
      )}

      {/* Disclaimer */}
      <div className="mt-8 rounded-lg bg-gray-50 p-3 text-center text-[10px] text-gray-400 dark:bg-gray-800">
        본 스크리닝 결과는 투자 자문이 아닌 정보 제공 목적입니다. 투자 판단은 본인의 책임하에 이루어져야 합니다.
      </div>

      {/* 빠른 포트폴리오 추가 모달 */}
      {quickAddTarget && (
        <QuickAddModal
          ticker={quickAddTarget.ticker}
          name={stockDisplayName(quickAddTarget, lang)}
          currentPrice={quickAddTarget.current_price}
          onAdd={async (ticker, price, qty) => {
            await addToPortfolio(ticker, price, qty);
            await refreshPersonalization();
          }}
          onClose={() => setQuickAddTarget(null)}
        />
      )}
    </div>
  );
}
