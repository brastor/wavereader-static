// 정적 사이트: 요청은 public/data 의 JSON 으로 응답한다.
import { staticFetch } from "./staticData";

export class APIError extends Error {
  constructor(public status: number, message: string) {
    super(message);
    this.name = "APIError";
  }
}

async function fetchAPI<T>(path: string, options?: RequestInit): Promise<T> {
  const res = await staticFetch(path);
  if (!res.ok) {
    throw new APIError(res.status, `API error: ${res.status} ${res.statusText}`);
  }
  if (res.status === 204 || res.headers.get("content-length") === "0") {
    return undefined as T;
  }
  return res.json();
}

export interface Stock {
  id: number;
  ticker: string;
  name: string;
  name_en: string | null;
  market: string;
  sector: string | null;
  sector_code: string | null;
  is_active: boolean;
}

/** name_en 값이 실제 회사명인지 검증 (DB에 잘못 저장된 펀드코드/티커 합성값 필터링). */
function isValidNameEn(nameEn: string | null | undefined, ticker?: string): boolean {
  if (!nameEn || nameEn.length < 2) return false;
  if (nameEn.includes(",")) return false;          // "6695.T,0P0001B6GR,0(6695)150" 패턴
  if (nameEn.includes(".T")) return false;         // 티커 접미사 혼입
  if (ticker && nameEn.startsWith(ticker)) return false; // 티커로 시작
  if (/^[0-9A-Z]{8,}$/.test(nameEn)) return false; // 펀드코드 패턴 (0P0001RIAP 등)
  return true;
}

/**
 * 언어별 종목명 표시 규칙:
 *
 *            │ KOSPI/KOSDAQ      │ TSE               │ US/기타
 * ───────────┼───────────────────┼───────────────────┼──────────────────
 *  ko (한국) │ 한국어명           │ EN명→JP명→티커     │ EN명→티커
 *  en (영어) │ EN명→한국어명→티커 │ EN명→JP명→티커     │ EN명→티커
 *  ja (일본) │ EN명→한국어명→티커 │ JP명→티커          │ EN명→티커
 *
 * - EN명(name_en)이 유효하지 않으면(쉼표 포함/티커 혼입 등) 없는 것으로 처리
 * - name이 없는 경우 최후 fallback은 ticker
 */
export function stockDisplayName(
  stock: { name: string; name_en?: string | null; market?: string; ticker?: string },
  lang: string,
): string {
  const isKRX = stock.market === "KOSPI" || stock.market === "KOSDAQ";
  const isTSE = stock.market === "TSE";
  const validNameEn = isValidNameEn(stock.name_en, stock.ticker) ? stock.name_en : null;
  const fallback = stock.ticker || stock.name || "";

  // ko: KRX는 한국어명 고정, 나머지는 아래 공통 로직
  if (lang === "ko" && isKRX) return stock.name || fallback;

  // ja: TSE는 일본어명 고정, 나머지는 아래 공통 로직
  if (lang === "ja" && isTSE) return stock.name || fallback;

  // 공통: EN명 → native명(한국어/일본어/영어) → 티커
  return validNameEn || stock.name || fallback;
}

export interface StockListResponse {
  items: Stock[];
  total: number;
}

export interface WaveLayer {
  ticker: string;
  timeframe: string;
  analyzed_at: string;
  regime_score: number | null;
  direction: string | null;
  confidence: number | null;
  sr_levels: Record<string, unknown> | null;
}

export interface WaveHierarchy {
  ticker: string;
  layers: WaveLayer[];
  alignment_score: number | null;
  agreement_ratio: number | null;
  overall_direction: string | null;
}

export interface EntryGrade {
  ticker: string;
  graded_at: string;
  grade: string;
  tb_probability: number | null;
  mtf_alignment: number | null;
  explanation: string | null;
  detail: Record<string, unknown> | null;
}

export interface IntradayAnalysis {
  ticker: string;
  l4_momentum: WaveLayer | null;
  l4_detail: Record<string, unknown> | null;
  l5_timing: WaveLayer | null;
  l5_detail: Record<string, unknown> | null;
  l6_entry: WaveLayer | null;
  l6_detail: Record<string, unknown> | null;
  entry_signal: string | null;  // "strong" | "moderate" | "weak" | "none"
  action: string | null;        // "execute_buy" | "execute_sell" | "prepare" | "wait"
}

export interface WaveOscillatorPoint {
  time: string;
  slow: number | null;
  mid: number | null;
  fast: number | null;
}

export interface WaveOscillatorData {
  ticker: string;
  timeframe: string;
  slow_label: string;
  mid_label: string;
  fast_label: string;
  points: WaveOscillatorPoint[];
}

export interface WaveLayerSummary {
  timeframe: string;
  regime_score: number;
  direction: string;
}

export interface StockSummary {
  ticker: string;
  name: string;
  name_en: string | null;
  market: string;
  sector: string | null;
  current_price: number | null;
  prev_close: number | null;
  grade: string | null;
  grade_explanation: string | null;
  tb_probability: number | null;
  overall_direction: string | null;
  alignment_score: number | null;
  agreement_ratio: number | null;
  layers: WaveLayerSummary[];
  entry_signal: string | null;
  action: string | null;
}

export interface DashboardData {
  stocks: StockSummary[];
  summary: {
    total_analyzed: number;
    grade_a: number;
    grade_b: number;
    grade_c: number;
    grade_d: number;
    bull_count: number;
    bear_count: number;
    neutral_count: number;
  };
  has_more: boolean;
}

export interface FundamentalRow {
  ticker: string;
  name: string;
  name_en: string | null;
  market: string;
  sector: string | null;
  current_price: number | null;
  market_cap: number | null;
  per: number | null;
  pbr: number | null;
  psr: number | null;
  eps: number | null;
  bps: number | null;
  dps: number | null;
  dividend_yield: number | null;
  roe: number | null;
  roa: number | null;
  operating_margin: number | null;
  debt_ratio: number | null;
  current_ratio: number | null;
  reserve_ratio: number | null;
  revenue: number | null;
  operating_profit: number | null;
  net_income: number | null;
  ex_dividend_date: string | null;
  last_dividend_date: string | null;
  next_dividend_date: string | null;
  last_dividend_value: number | null;
  payout_ratio: number | null;
  dividend_frequency: string | null;
}

export interface FundamentalScreenerData {
  stocks: FundamentalRow[];
  summary: {
    total: number;
    avg_per: number | null;
    avg_pbr: number | null;
    avg_div_yield: number | null;
    low_per_count: number;
    low_pbr_count: number;
    high_div_count: number;
  };
  has_more: boolean;
}

// ── Auth helper ───────────────────────────────────────

function getAuthHeaders(): Record<string, string> {
  if (typeof window === "undefined") return {};
  const token = localStorage.getItem("token");
  return token ? { Authorization: `Bearer ${token}` } : {};
}

async function fetchAuthAPI<T>(path: string, options?: RequestInit): Promise<T> {
  try {
    return await fetchAPI<T>(path, {
      ...options,
      headers: { ...getAuthHeaders(), ...options?.headers },
    });
  } catch (e) {
    if (e instanceof APIError && e.status === 401 && typeof window !== "undefined") {
      localStorage.removeItem("token");
    }
    throw e;
  }
}

// ── Portfolio types ───────────────────────────────────

export interface PortfolioPosition {
  id: number;
  ticker: string;
  buy_price: number;
  quantity: number;
  memo: string | null;
  added_at: string;
}

export interface PositionAnalysis {
  id: number;
  ticker: string;
  name: string;
  name_en: string | null;
  market: string;
  region: string;
  sector: string | null;
  buy_price: number;
  quantity: number;
  memo: string | null;
  current_price: number | null;
  pnl: number | null;
  pnl_pct: number | null;
  fx: number;
  grade: string | null;
  grade_explanation: string | null;
  tb_probability: number | null;
  overall_direction: string | null;
  alignment_score: number | null;
  agreement_ratio: number | null;
  layers: { timeframe: string; regime_score: number; direction: string; confidence: number }[];
}

export interface RegionSummary {
  count: number;
  invest: number;
  current: number;
  pnl: number;
  invest_krw: number;
  current_krw: number;
  pnl_krw: number;
}

export interface PortfolioAnalysisData {
  positions: PositionAnalysis[];
  summary: {
    position_count: number;
    total_invest_krw: number;
    total_current_krw: number;
    total_pnl_krw: number;
    total_pnl_pct: number;
    usd_krw: number;
    jpy_krw: number;
    regions: Record<string, RegionSummary>;
    grade_a: number;
    grade_b: number;
    grade_c: number;
    grade_d: number;
    risk_count: number;
    bull_count: number;
    bear_count: number;
  };
}

// ── Watchlist types ───────────────────────────────────

export interface WatchlistItem {
  id: number;
  ticker: string;
  name: string;
  name_en: string | null;
  market: string;
  sector: string | null;
  grade: string | null;
  overall_direction: string | null;
  agreement_ratio: number | null;
  current_price: number | null;
  price_change_pct: number | null;
  added_at: string;
}

export interface PortfolioHistoryPoint {
  date: string;
  total_value: number;
  total_invest: number;
  pnl: number;
  pnl_pct: number;
}

export interface UserPreference {
  trading_style: string;        // balanced | trend_follow | contrarian
  default_market: string;       // all | KOSPI | KOSDAQ | US | TSE
  default_grade_filter: string; // "" | "A,B" | ...
  default_dir_filter: string;   // "" | "bull" | "bull,bear" | ...
  default_min_agreement: number;
}

// ── Alert types ───────────────────────────────────────

export interface AlertConfig {
  id: number;
  ticker: string;
  alert_type: string;
  threshold: Record<string, unknown> | null;
  channel: string;
  notify_interval: string;
  is_active: boolean;
}

export interface AlertHistoryItem {
  id: number;
  ticker: string | null;
  alert_type: string | null;
  message: string | null;
  sent_at: string;
  is_read: boolean;
}

export interface GradeUpgrade {
  ticker: string;
  name: string;
  market: string | null;
  grade: string;
  prev_grade: string;
  grade_date: string;
  tb_probability: number | null;
  mtf_alignment: number | null;
  explanation: string | null;
}

export interface UpgradePerfItem {
  ticker: string;
  name: string;
  market: string | null;
  grade: string;
  prev_grade: string;
  grade_date: string;
  tb_probability: number | null;
  mtf_alignment: number | null;
  base_close: number | null;
  returns: Record<string, number | null>;
  latest_return: number | null;
  days_elapsed: number | null;
}

export interface GradePerfSummary {
  grade: string;
  count: number;
  avg_return: Record<string, number | null>;
  win_rate: Record<string, number | null>;
}

export interface UpgradePerformance {
  horizons: number[];
  items: UpgradePerfItem[];
  summary: GradePerfSummary[];
}

export interface BlogPost {
  id: number;
  url: string;
  title: string;
  summary: string | null;
  thumbnail_url: string | null;
  published_at: string | null;
  academy_level: number | null;
}

export interface ScenarioItem {
  type: "optimistic" | "base" | "pessimistic";
  probability: number;
  target_low: number;
  target_high: number;
  description: string;
  conditions: string[];
}

export interface ScenarioData {
  ticker: string;
  current_price: number;
  atr: number;
  overall_direction: string;
  scenarios: ScenarioItem[];
}

/** 연간 실적(A) 또는 컨센서스 추정(E) 한 행. */
export interface AnnualFundamentalRow {
  ticker:            string;
  fiscal_year:       number;
  fiscal_month:      number;
  period_type:       "A" | "E";   // A=실적, E=추정
  revenue:           number | null; // 억원
  operating_profit:  number | null; // 억원
  net_income:        number | null; // 억원
  total_assets:      number | null; // 억원
  total_equity:      number | null; // 억원
  total_liabilities: number | null; // 억원
  eps:               number | null; // 원
  bps:               number | null; // 원
  dps:               number | null; // 원
  per:               number | null; // 배
  pbr:               number | null; // 배
  psr:               number | null; // 배
  roe:               number | null; // %
  roa:               number | null; // %
  operating_margin:  number | null; // %
  debt_ratio:        number | null; // %
  dividend_yield:    number | null; // %
  source:            string;
}

export const api = {
  stocks: {
    list: (params?: { q?: string; market?: string; offset?: number; limit?: number }) => {
      const query = new URLSearchParams();
      if (params?.q) query.set("q", params.q);
      if (params?.market) query.set("market", params.market);
      if (params?.offset) query.set("offset", String(params.offset));
      if (params?.limit) query.set("limit", String(params.limit));
      return fetchAPI<StockListResponse>(`/api/v1/stocks?${query}`);
    },
    get: (ticker: string) => fetchAPI<Stock>(`/api/v1/stocks/${ticker}`),
  },
  wave: {
    hierarchy: (ticker: string) => fetchAPI<WaveHierarchy>(`/api/v1/wave/${ticker}`),
    history: (ticker: string, timeframe = "D", limit = 30) =>
      fetchAPI<WaveLayer[]>(`/api/v1/wave/${ticker}/history?timeframe=${timeframe}&limit=${limit}`),
    intraday: (ticker: string) => fetchAPI<IntradayAnalysis>(`/api/v1/wave/${ticker}/intraday`),
    oscillator: (ticker: string, timeframe = "D", limit = 200) =>
      fetchAPI<WaveOscillatorData>(`/api/v1/wave/${ticker}/oscillator?timeframe=${timeframe}&limit=${limit}`),
  },
  grade: {
    get: (ticker: string) => fetchAPI<EntryGrade | null>(`/api/v1/grade/${ticker}`),
    history: (ticker: string, limit = 30) =>
      fetchAPI<EntryGrade[]>(`/api/v1/grade/${ticker}/history?limit=${limit}`),
  },
  dashboard: {
    summary: (params?: { limit?: number; offset?: number }) => {
      const qs = new URLSearchParams();
      if (params?.limit  != null) qs.set("limit",  String(params.limit));
      if (params?.offset != null) qs.set("offset", String(params.offset));
      const q = qs.toString();
      return fetchAPI<DashboardData>(`/api/v1/dashboard/summary${q ? `?${q}` : ""}`);
    },
  },
  fundamentals: {
    screener: (params?: { limit?: number; offset?: number }) => {
      const qs = new URLSearchParams();
      if (params?.limit  != null) qs.set("limit",  String(params.limit));
      if (params?.offset != null) qs.set("offset", String(params.offset));
      const q = qs.toString();
      return fetchAPI<FundamentalScreenerData>(`/api/v1/fundamentals/screener${q ? `?${q}` : ""}`);
    },
    annual: (ticker: string) =>
      fetchAPI<AnnualFundamentalRow[]>(`/api/v1/fundamentals/${ticker}/annual`),
  },
  portfolio: {
    list: () => fetchAuthAPI<PortfolioPosition[]>("/api/v1/portfolio"),
    add: (data: { ticker: string; buy_price: number; quantity: number; memo?: string }) =>
      fetchAuthAPI<PortfolioPosition>("/api/v1/portfolio", {
        method: "POST",
        body: JSON.stringify(data),
      }),
    update: (id: number, data: { buy_price?: number; quantity?: number; memo?: string }) =>
      fetchAuthAPI<PortfolioPosition>(`/api/v1/portfolio/${id}`, {
        method: "PATCH",
        body: JSON.stringify(data),
      }),
    remove: (id: number) =>
      fetchAuthAPI<void>(`/api/v1/portfolio/${id}`, { method: "DELETE" }),
    analysis: () => fetchAuthAPI<PortfolioAnalysisData>("/api/v1/portfolio/analysis"),
    history: (days = 90) =>
      fetchAuthAPI<PortfolioHistoryPoint[]>(`/api/v1/portfolio/history?days=${days}`),
  },
  scenarios: {
    get: (ticker: string, timeframe = "D") =>
      fetchAPI<ScenarioData>(`/api/v1/scenarios/${ticker}?timeframe=${timeframe}`),
  },
  alerts: {
    list: () => fetchAuthAPI<AlertConfig[]>("/api/v1/alerts"),
    create: (data: { ticker: string; alert_type: string; threshold?: Record<string, unknown>; channel?: string; notify_interval?: string }) =>
      fetchAuthAPI<AlertConfig>("/api/v1/alerts", {
        method: "POST",
        body: JSON.stringify(data),
      }),
    update: (id: number, data: { alert_type?: string; channel?: string; notify_interval?: string }) =>
      fetchAuthAPI<AlertConfig>(`/api/v1/alerts/${id}`, {
        method: "PATCH",
        body: JSON.stringify(data),
      }),
    toggle: (id: number) =>
      fetchAuthAPI<AlertConfig>(`/api/v1/alerts/${id}/toggle`, { method: "PATCH" }),
    remove: (id: number) =>
      fetchAuthAPI<void>(`/api/v1/alerts/${id}`, { method: "DELETE" }),
    history: (unreadOnly = false) =>
      fetchAuthAPI<AlertHistoryItem[]>(`/api/v1/alerts/history?unread_only=${unreadOnly}`),
    unreadCount: () =>
      fetchAuthAPI<{ count: number }>("/api/v1/alerts/history/unread-count"),
    markRead: (id: number) =>
      fetchAuthAPI<void>(`/api/v1/alerts/history/${id}/read`, { method: "PATCH" }),
    markAllRead: () =>
      fetchAuthAPI<void>("/api/v1/alerts/history/read-all", { method: "PATCH" }),
  },
  watchlist: {
    list: () => fetchAuthAPI<WatchlistItem[]>("/api/v1/watchlist"),
    tickers: () => fetchAuthAPI<string[]>("/api/v1/watchlist/tickers"),
    add: (ticker: string) =>
      fetchAuthAPI<{ ticker: string; status: string }>("/api/v1/watchlist", {
        method: "POST",
        body: JSON.stringify({ ticker }),
      }),
    remove: (ticker: string) =>
      fetchAuthAPI<void>(`/api/v1/watchlist/${ticker}`, { method: "DELETE" }),
  },
  preferences: {
    get: () => fetchAuthAPI<UserPreference>("/api/v1/preferences"),
    update: (data: Partial<UserPreference>) =>
      fetchAuthAPI<UserPreference>("/api/v1/preferences", {
        method: "PATCH",
        body: JSON.stringify(data),
      }),
  },
  auth: {
    me: () => fetchAuthAPI<{ id: number; email: string; name: string | null; plan: string; is_admin: boolean; notify_in_app: boolean; notify_push: boolean }>("/api/v1/auth/me"),
    changePassword: (current_password: string | null, new_password: string) =>
      fetchAuthAPI<{ ok: boolean }>("/api/v1/auth/change-password", {
        method: "POST",
        body: JSON.stringify({ current_password, new_password }),
      }),
    deleteAccount: () =>
      fetchAuthAPI<{ ok: boolean }>("/api/v1/auth/me", { method: "DELETE" }),
  },
  push: {
    vapidKey: () => fetchAPI<{ public_key: string }>("/api/v1/push/vapid-key"),
    subscribe: (data: { endpoint: string; p256dh: string; auth: string }) =>
      fetchAuthAPI<{ status: string }>("/api/v1/push/subscribe", {
        method: "POST",
        body: JSON.stringify(data),
      }),
    unsubscribe: (data: { endpoint: string; p256dh: string; auth: string }) =>
      fetchAuthAPI<{ status: string }>("/api/v1/push/subscribe", {
        method: "DELETE",
        body: JSON.stringify(data),
      }),
  },
  blog: {
    list: (limit = 10, academyLevel?: number) => {
      const params = new URLSearchParams({ limit: String(limit) });
      if (academyLevel !== undefined) params.append("academy_level", String(academyLevel));
      return fetchAPI<BlogPost[]>(`/api/v1/blog?${params}`);
    },
  },
  report: {
    gradeUpgrades: (date?: string, days = 1) => {
      const params = new URLSearchParams({ days: String(days) });
      if (date) params.append("date", date);
      return fetchAuthAPI<GradeUpgrade[]>(`/api/v1/grade/upgrades?${params}`);
    },
    upgradePerformance: (date?: string, days = 1) => {
      const params = new URLSearchParams({ days: String(days) });
      if (date) params.append("date", date);
      return fetchAuthAPI<UpgradePerformance>(`/api/v1/grade/upgrades/performance?${params}`);
    },
  },
};
