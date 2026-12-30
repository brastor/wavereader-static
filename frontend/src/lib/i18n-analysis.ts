/**
 * Analysis panel translations.
 *
 * HOW TO ADD A NEW LANGUAGE (e.g. Japanese):
 *   1. Add "ja" to the Lang union in src/contexts/LanguageContext.tsx
 *   2. Add a "ja" block here (TypeScript will show errors for any missing keys)
 *   3. Add a "ja" block to src/lib/i18n.ts
 *   4. Add the language toggle option in Navbar.tsx
 */

import type { Lang } from "@/contexts/LanguageContext";

const analysisTranslations = {
  ko: {
    // ── WaveHierarchyView ──────────────────────────────────────
    wave_hierarchy_title: "파동 계층 뷰",
    tf_M_label:   "대세 흐름",
    tf_M_candle:  "월봉",
    tf_W_label:   "중기 추세",
    tf_W_candle:  "주봉",
    tf_D_label:   "매매 구간",
    tf_D_candle:  "일봉",
    tf_60m_label: "당일 흐름",
    tf_60m_candle:"60분봉",
    tf_15m_label: "타이밍 포착",
    tf_15m_candle:"15분봉",
    tf_5m_label:  "정밀 진입",
    tf_5m_candle: "5분봉",

    // ── WaveGauge ─────────────────────────────────────────────
    gauge_title:        "파동 정렬도",
    gauge_strong_align: "강한 정렬",
    gauge_partial_align:"부분 정렬",
    gauge_mixed:        "혼재",
    gauge_conflict:     "강한 갈등",

    // ── Direction labels ──────────────────────────────────────
    dir_bull:    "상승",
    dir_bear:    "하락",
    dir_neutral: "횡보",

    // ── EntryGradeCard ────────────────────────────────────────
    grade_card_title: "파동 상태 등급",
    grade_tb_prob:    "TB 확률",
    grade_mtf_align:  "MTF 정렬도",
    grade_A_label:    "상승파동",
    grade_B_label:    "회복중",
    grade_C_label:    "횡보",
    grade_D_label:    "하락파동",

    // ── GradeExplanation ──────────────────────────────────────
    grade_detail_title: "등급 상세 근거",
    grade_A_advice: "월봉·주봉·일봉이 모두 같은 방향으로 정렬된 상승 파동 구간입니다. 추세 추종 전략에 적합하나, 이미 충분히 오른 구간일 수 있습니다. (참고용)",
    grade_B_advice: "큰 타임프레임(월봉·주봉)은 상승 중이나 단기 조정 중인 회복 구간입니다. 눌림목 진입 전략에 적합합니다. (참고용)",
    grade_C_advice: "타임프레임 간 방향이 혼재되어 있습니다. 추세 결정 전까지 관망하거나 단기 대응에 활용하세요. (참고용)",
    grade_D_advice: "하락 파동이 진행 중입니다. 역발상 관점에서 저점 탐색 전략을 활용할 수 있습니다. (참고용)",
    grade_tf_monthly: "대세 흐름 (월봉)",
    grade_tf_weekly:  "중기 추세 (주봉)",
    grade_tf_daily:   "매매 구간 (일봉)",
    dir_trend_bull:    "상승 추세",
    dir_trend_bear:    "하락 추세",
    dir_trend_neutral: "횡보",
    grade_suffix:      "등급",

    // ── IntradayPanel ─────────────────────────────────────────
    intraday_title:        "단기 신호 추정",
    intraday_daily_derived:"일봉 기반 추정",
    intraday_no_data:      "단기 신호 데이터가 아직 없습니다",
    intraday_disclaimer:   "※ 60분·15분·5분 신호는 실제 단기 캔들 데이터가 아닌 일봉 종가 기준으로 추정된 참고 지표입니다. 장중 실시간 데이터와 다를 수 있으며, 투자 판단의 최종 책임은 이용자 본인에게 있습니다.",

    // Signal strength
    signal_strong_label:   "강한 조건 감지",
    signal_moderate_label: "보통 조건 감지",
    signal_weak_label:     "약한 조건 감지",
    signal_none_label:     "조건 미감지",

    // Action recommendation
    action_buy_label:     "매수 조건 충족",
    action_buy_desc:      "상승 조건 다수 감지. 참고용 정보입니다.",
    action_sell_label:    "매도 조건 감지",
    action_sell_desc:     "하락 압력 감지. 참고용 정보입니다.",
    action_prepare_label: "조건 부분 감지",
    action_prepare_desc:  "일부 조건 충족. 추가 확인이 필요합니다.",
    action_wait_label:    "조건 미충족",
    action_wait_desc:     "분석 조건 미충족. 참고용 정보입니다.",

    // L4 (60-min)
    l4_momentum:  "당일 흐름",
    l4_candle:    "60분봉",
    l4_score:     "모멘텀 스코어",
    l4_vol_ratio: "거래량 배율",
    l4_rsi:       "RSI",
    l4_ma20:      "MA20 거리",
    l4_direction: "방향",
    l4_confidence:"확신도",

    // L5 (15-min)
    l5_timing:      "타이밍 포착",
    l5_candle:      "15분봉",
    l5_score:       "진입 신호 강도",
    l5_entry_prob:  "진입 확률",
    l5_squeeze:     "스퀴즈",
    l5_squeeze_on:  "압축",
    l5_squeeze_off: "해제",
    l5_bb_width:    "BB폭",
    l5_sr_dist:     "지지/저항 위치",
    l5_confidence:  "확신도",

    // L6 (5-min)
    l6_entry:       "정밀 진입",
    l6_candle:      "5분봉",
    l6_score:       "실행 스코어",
    l6_execute:     "실행 점수",
    l6_supply:      "수급",
    l6_supply_bull: "상승 우위",
    l6_supply_bear: "하락 우위",
    l6_candle_today:"당일 캔들",
    l6_tick:        "틱 모멘텀",
    l6_tick_accel:  "가속",
    l6_tick_decel:  "감속",
    l6_confidence:  "확신도",

    // ── ScenarioChart ─────────────────────────────────────────
    scenario_title:       "시나리오 시뮬레이션",
    scenario_subtitle:    "향후 20 거래일",
    scenario_current:     "현재가",
    scenario_currency:    "원",
    scenario_optimistic:  "낙관",
    scenario_base:        "기본",
    scenario_pessimistic: "비관",
    scenario_suffix:      "시나리오",
    scenario_target:      "목표",
    scenario_footer:      "* Phase 3 World Model 기반 시뮬레이션 (현재 규칙 기반 추정)",

    // ── WaveOscillator ────────────────────────────────────────
    oscillator_title: "파동 오실레이터",
    oscillator_wave:  "파동",

    // ── StockAnalysisPanel ────────────────────────────────────
    panel_tab_fundamental: "기업분석",
    panel_tab_wave:        "파동분석",
    panel_loading:         "분석 데이터 로딩 중...",
    panel_close:           "닫기",
    panel_mtf_title:       "멀티타임프레임 분석",
    panel_wave_up:         "상승 파동",
    panel_wave_down:       "하락 파동",
    panel_wave_neutral:    "중립 파동",
    panel_entry_signal:    "진입 신호",
    l4_vol_short:          "거래량",
    l4_momentum_short:     "모멘텀",
  },

  en: {
    // ── WaveHierarchyView ──────────────────────────────────────
    wave_hierarchy_title: "Wave Hierarchy View",
    tf_M_label:   "Macro Flow",
    tf_M_candle:  "Monthly",
    tf_W_label:   "Mid-term",
    tf_W_candle:  "Weekly",
    tf_D_label:   "Trading Zone",
    tf_D_candle:  "Daily",
    tf_60m_label: "Intraday Flow",
    tf_60m_candle:"60-min",
    tf_15m_label: "Timing Signal",
    tf_15m_candle:"15-min",
    tf_5m_label:  "Precision Entry",
    tf_5m_candle: "5-min",

    // ── WaveGauge ─────────────────────────────────────────────
    gauge_title:        "Wave Alignment",
    gauge_strong_align: "Strong Align",
    gauge_partial_align:"Partial Align",
    gauge_mixed:        "Mixed",
    gauge_conflict:     "Conflict",

    // ── Direction labels ──────────────────────────────────────
    dir_bull:    "Bull",
    dir_bear:    "Bear",
    dir_neutral: "Neutral",

    // ── EntryGradeCard ────────────────────────────────────────
    grade_card_title: "Wave State Grade",
    grade_tb_prob:    "TB Probability",
    grade_mtf_align:  "MTF Alignment",
    grade_A_label:    "Uptrend",
    grade_B_label:    "Recovering",
    grade_C_label:    "Consolidating",
    grade_D_label:    "Downtrend",

    // ── GradeExplanation ──────────────────────────────────────
    grade_detail_title: "Grade Detail Basis",
    grade_A_advice: "All timeframes aligned in an uptrend. Suitable for trend-following strategies, but the move may already be extended. (Reference only)",
    grade_B_advice: "Large timeframes (monthly/weekly) rising while short-term is in pullback. Suitable for dip-buying strategies. (Reference only)",
    grade_C_advice: "Mixed signals across timeframes. Watch-and-wait or short-term only until a direction is confirmed. (Reference only)",
    grade_D_advice: "Downtrend in progress. Contrarian strategies may find potential reversal setups from depressed levels. (Reference only)",
    grade_tf_monthly: "Macro Trend (Monthly)",
    grade_tf_weekly:  "Mid-term Trend (Weekly)",
    grade_tf_daily:   "Trading Zone (Daily)",
    dir_trend_bull:    "Uptrend",
    dir_trend_bear:    "Downtrend",
    dir_trend_neutral: "Sideways",
    grade_suffix:      " Grade",

    // ── IntradayPanel ─────────────────────────────────────────
    intraday_title:        "Short-Term Signal Estimate",
    intraday_daily_derived:"Daily-Derived Estimate",
    intraday_no_data:      "No short-term signal data yet",
    intraday_disclaimer:   "※ The 60m / 15m / 5m signals are estimated from daily (end-of-day) closing data — not actual intraday candles. Results may differ from real-time intraday charts. Users are solely responsible for investment decisions.",

    // Signal strength
    signal_strong_label:   "Strong Signal",
    signal_moderate_label: "Moderate Signal",
    signal_weak_label:     "Weak Signal",
    signal_none_label:     "No Signal",

    // Action recommendation
    action_buy_label:     "Buy Condition Met",
    action_buy_desc:      "Multiple bullish conditions detected. For reference only.",
    action_sell_label:    "Sell Signal Detected",
    action_sell_desc:     "Bearish pressure detected. For reference only.",
    action_prepare_label: "Partial Signal Detected",
    action_prepare_desc:  "Some conditions met. Additional confirmation needed.",
    action_wait_label:    "Conditions Not Met",
    action_wait_desc:     "Analysis conditions not met. For reference only.",

    // L4 (60-min)
    l4_momentum:  "Intraday Flow",
    l4_candle:    "60-min",
    l4_score:     "Momentum Score",
    l4_vol_ratio: "Vol. Ratio",
    l4_rsi:       "RSI",
    l4_ma20:      "MA20 Dist.",
    l4_direction: "Direction",
    l4_confidence:"Confidence",

    // L5 (15-min)
    l5_timing:      "Timing Signal",
    l5_candle:      "15-min",
    l5_score:       "Entry Signal Strength",
    l5_entry_prob:  "Entry Prob.",
    l5_squeeze:     "Squeeze",
    l5_squeeze_on:  "On",
    l5_squeeze_off: "Off",
    l5_bb_width:    "BB Width",
    l5_sr_dist:     "S/R Position",
    l5_confidence:  "Confidence",

    // L6 (5-min)
    l6_entry:       "Precision Entry",
    l6_candle:      "5-min",
    l6_score:       "Execution Score",
    l6_execute:     "Execute Score",
    l6_supply:      "Flow",
    l6_supply_bull: "Bull Dominant",
    l6_supply_bear: "Bear Dominant",
    l6_candle_today:"Today's Candle",
    l6_tick:        "Tick Momentum",
    l6_tick_accel:  "Accel.",
    l6_tick_decel:  "Decel.",
    l6_confidence:  "Confidence",

    // ── ScenarioChart ─────────────────────────────────────────
    scenario_title:       "Scenario Simulation",
    scenario_subtitle:    "Next 20 trading days",
    scenario_current:     "Current Price",
    scenario_currency:    "",
    scenario_optimistic:  "Bull",
    scenario_base:        "Base",
    scenario_pessimistic: "Bear",
    scenario_suffix:      "Scenario",
    scenario_target:      "Target",
    scenario_footer:      "* Phase 3 World Model simulation (currently rule-based estimate)",

    // ── WaveOscillator ────────────────────────────────────────
    oscillator_title: "Wave Oscillator",
    oscillator_wave:  "wave",

    // ── StockAnalysisPanel ────────────────────────────────────
    panel_tab_fundamental: "Fundamentals",
    panel_tab_wave:        "Wave Analysis",
    panel_loading:         "Loading analysis data...",
    panel_close:           "Close",
    panel_mtf_title:       "MTF Analysis",
    panel_wave_up:         "Uptrend Wave",
    panel_wave_down:       "Downtrend Wave",
    panel_wave_neutral:    "Neutral Wave",
    panel_entry_signal:    "Entry Signal",
    l4_vol_short:          "Volume",
    l4_momentum_short:     "Momentum",
  },

  ja: {
    // ── WaveHierarchyView ──────────────────────────────────────
    wave_hierarchy_title: "波動階層ビュー",
    tf_M_label:   "大局トレンド",
    tf_M_candle:  "月足",
    tf_W_label:   "中期トレンド",
    tf_W_candle:  "週足",
    tf_D_label:   "トレーディングゾーン",
    tf_D_candle:  "日足",
    tf_60m_label: "日中フロー",
    tf_60m_candle:"60分足",
    tf_15m_label: "タイミング捕捉",
    tf_15m_candle:"15分足",
    tf_5m_label:  "精密エントリー",
    tf_5m_candle: "5分足",

    // ── WaveGauge ─────────────────────────────────────────────
    gauge_title:        "波動整列度",
    gauge_strong_align: "強い整列",
    gauge_partial_align:"部分整列",
    gauge_mixed:        "混在",
    gauge_conflict:     "強い乖離",

    // ── Direction labels ──────────────────────────────────────
    dir_bull:    "上昇",
    dir_bear:    "下落",
    dir_neutral: "横ばい",

    // ── EntryGradeCard ────────────────────────────────────────
    grade_card_title: "波動状態グレード",
    grade_tb_prob:    "TB確率",
    grade_mtf_align:  "MTF整列度",
    grade_A_label:    "上昇波動",
    grade_B_label:    "回復中",
    grade_C_label:    "横ばい",
    grade_D_label:    "下落波動",

    // ── GradeExplanation ──────────────────────────────────────
    grade_detail_title: "グレード詳細根拠",
    grade_A_advice: "月足・週足・日足がすべて同じ方向に整列した上昇波動ゾーンです。トレンドフォロー戦略に適していますが、すでに上昇が十分進んだ区間の可能性があります。(参考用)",
    grade_B_advice: "大きなタイムフレーム（月足・週足）は上昇中で、短期的に調整中の回復ゾーンです。押し目買い戦略に適しています。(参考用)",
    grade_C_advice: "タイムフレーム間で方向が混在しています。方向が確定するまで様子見、または短期対応に活用してください。(参考用)",
    grade_D_advice: "下落波動が進行中です。逆張りの観点から、十分に下げた水準での底値探索戦略に活用できます。(参考用)",
    grade_tf_monthly: "大局トレンド (月足)",
    grade_tf_weekly:  "中期トレンド (週足)",
    grade_tf_daily:   "トレーディングゾーン (日足)",
    dir_trend_bull:    "上昇トレンド",
    dir_trend_bear:    "下落トレンド",
    dir_trend_neutral: "横ばい",
    grade_suffix:      "グレード",

    // ── IntradayPanel ─────────────────────────────────────────
    intraday_title:        "短期シグナル推定",
    intraday_daily_derived:"日足ベース推定",
    intraday_no_data:      "短期シグナルデータがまだありません",
    intraday_disclaimer:   "※ 60分・15分・5分シグナルは実際の短期ローソク足データではなく、日足終値ベースで推定された参考指標です。日中リアルタイムデータと異なる場合があります。投資判断の最終責任は利用者ご自身にあります。",

    // Signal strength
    signal_strong_label:   "強いシグナル",
    signal_moderate_label: "普通のシグナル",
    signal_weak_label:     "弱いシグナル",
    signal_none_label:     "シグナルなし",

    // Action recommendation
    action_buy_label:     "買い条件適合",
    action_buy_desc:      "上昇条件を複数検出。参考情報です。",
    action_sell_label:    "売りシグナル検出",
    action_sell_desc:     "下落圧力を検出。参考情報です。",
    action_prepare_label: "部分シグナル検出",
    action_prepare_desc:  "一部条件適合。追加確認が必要です。",
    action_wait_label:    "条件未適合",
    action_wait_desc:     "分析条件未適合。参考情報です。",

    // L4 (60-min)
    l4_momentum:  "日中フロー",
    l4_candle:    "60分足",
    l4_score:     "モメンタムスコア",
    l4_vol_ratio: "出来高倍率",
    l4_rsi:       "RSI",
    l4_ma20:      "MA20距離",
    l4_direction: "方向",
    l4_confidence:"確信度",

    // L5 (15-min)
    l5_timing:      "タイミング捕捉",
    l5_candle:      "15分足",
    l5_score:       "エントリーシグナル強度",
    l5_entry_prob:  "エントリー確率",
    l5_squeeze:     "スクイーズ",
    l5_squeeze_on:  "圧縮",
    l5_squeeze_off: "解除",
    l5_bb_width:    "BB幅",
    l5_sr_dist:     "支持/抵抗位置",
    l5_confidence:  "確信度",

    // L6 (5-min)
    l6_entry:       "精密エントリー",
    l6_candle:      "5分足",
    l6_score:       "実行スコア",
    l6_execute:     "実行点数",
    l6_supply:      "需給",
    l6_supply_bull: "上昇優位",
    l6_supply_bear: "下落優位",
    l6_candle_today:"当日ローソク",
    l6_tick:        "ティックモメンタム",
    l6_tick_accel:  "加速",
    l6_tick_decel:  "減速",
    l6_confidence:  "確信度",

    // ── ScenarioChart ─────────────────────────────────────────
    scenario_title:       "シナリオシミュレーション",
    scenario_subtitle:    "今後20営業日",
    scenario_current:     "現在値",
    scenario_currency:    "円",
    scenario_optimistic:  "楽観",
    scenario_base:        "基本",
    scenario_pessimistic: "悲観",
    scenario_suffix:      "シナリオ",
    scenario_target:      "目標",
    scenario_footer:      "* Phase 3 World Modelベースシミュレーション（現在ルールベース推定）",

    // ── WaveOscillator ────────────────────────────────────────
    oscillator_title: "波動オシレーター",
    oscillator_wave:  "波動",

    // ── StockAnalysisPanel ────────────────────────────────────
    panel_tab_fundamental: "企業分析",
    panel_tab_wave:        "波動分析",
    panel_loading:         "分析データ読み込み中...",
    panel_close:           "閉じる",
    panel_mtf_title:       "マルチタイムフレーム分析",
    panel_wave_up:         "上昇波動",
    panel_wave_down:       "下落波動",
    panel_wave_neutral:    "中立波動",
    panel_entry_signal:    "エントリーシグナル",
    l4_vol_short:          "出来高",
    l4_momentum_short:     "モメンタム",
  },
} as const satisfies Record<Lang, Record<string, string>>;

export type AnalysisKey = keyof typeof analysisTranslations.ko;

/** Returns the full translation map for the given language. */
export function getAnalysisTrans(lang: Lang): Record<AnalysisKey, string> {
  return analysisTranslations[lang] as Record<AnalysisKey, string>;
}
