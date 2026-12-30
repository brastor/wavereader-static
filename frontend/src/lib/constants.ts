/** Timeframe display order */
export const TIMEFRAME_ORDER = ["M", "W", "D", "60m", "15m", "5m"];

/** Direction arrow glyphs — language-neutral */
export const DIRECTION_ARROWS: Record<string, string> = {
  bull:    "▲",
  bear:    "▼",
  neutral: "━",
};

/** Grade color classes — language-neutral */
export const GRADE_COLORS: Record<string, string> = {
  A: "text-green-500 bg-green-50 border-green-200",
  B: "text-blue-500 bg-blue-50 border-blue-200",
  C: "text-yellow-500 bg-yellow-50 border-yellow-200",
  D: "text-red-500 bg-red-50 border-red-200",
};

// ── Deprecated label maps ──────────────────────────────────────────────────
// These were Korean-only constants used before i18n was introduced.
// They are kept here for backward compatibility with components not yet
// migrated to useLang(). Prefer ta() from useLang() for new code.
export const TIMEFRAME_LABELS: Record<string, string> = {
  M: "대세 흐름", W: "중기 추세", D: "매매 구간",
  "60m": "당일 흐름", "15m": "타이밍 포착", "5m": "정밀 진입",
};

export const DIRECTION_LABELS: Record<string, string> = {
  bull: "상승", bear: "하락", neutral: "횡보",
};

export const GRADE_LABELS: Record<string, string> = {
  A: "상승파동", B: "회복중", C: "횡보", D: "하락파동",
};
