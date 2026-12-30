"use client";

import { IntradayAnalysis } from "@/lib/api";
import { useLang } from "@/contexts/LanguageContext";
import type { AnalysisKey } from "@/lib/i18n-analysis";

interface Props {
  data: IntradayAnalysis;
}

function ScoreBar({ score, label }: { score: number | null; label: string }) {
  const value = score ?? 0;
  const pct = ((value + 1) / 2) * 100;
  const color = value > 0.1 ? "bg-green-500" : value < -0.1 ? "bg-red-500" : "bg-yellow-500";

  return (
    <div>
      <div className="mb-1 flex items-center justify-between text-xs">
        <span className="text-gray-500">{label}</span>
        <span className="font-mono font-medium text-gray-700 dark:text-gray-300">
          {value >= 0 ? "+" : ""}{value.toFixed(3)}
        </span>
      </div>
      <div className="h-2 w-full rounded-full bg-gray-200 dark:bg-gray-700">
        <div
          className={`h-2 rounded-full transition-all ${color}`}
          style={{ width: `${Math.max(2, pct)}%` }}
        />
      </div>
    </div>
  );
}

function DetailChip({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="rounded-lg bg-gray-100 px-2.5 py-1.5 dark:bg-gray-800">
      <div className="text-[10px] text-gray-400">{label}</div>
      <div className="text-xs font-medium text-gray-700 dark:text-gray-300">{String(value)}</div>
    </div>
  );
}

export default function IntradayPanel({ data }: Props) {
  const { ta } = useLang();

  const SIGNAL_CONFIG: Record<string, { labelKey: AnalysisKey; color: string; bg: string }> = {
    strong:   { labelKey: "signal_strong_label",   color: "text-green-500", bg: "bg-green-500" },
    moderate: { labelKey: "signal_moderate_label", color: "text-blue-500",  bg: "bg-blue-500" },
    weak:     { labelKey: "signal_weak_label",     color: "text-yellow-500",bg: "bg-yellow-500" },
    none:     { labelKey: "signal_none_label",     color: "text-gray-400",  bg: "bg-gray-400" },
  };

  const ACTION_CONFIG: Record<string, { labelKey: AnalysisKey; descKey: AnalysisKey; color: string; icon: string }> = {
    execute_buy:  { labelKey: "action_buy_label",     descKey: "action_buy_desc",     color: "text-green-500 bg-green-50 border-green-200 dark:bg-green-950 dark:border-green-800",  icon: "▲" },
    execute_sell: { labelKey: "action_sell_label",    descKey: "action_sell_desc",    color: "text-red-500 bg-red-50 border-red-200 dark:bg-red-950 dark:border-red-800",           icon: "▼" },
    prepare:      { labelKey: "action_prepare_label", descKey: "action_prepare_desc", color: "text-blue-500 bg-blue-50 border-blue-200 dark:bg-blue-950 dark:border-blue-800",      icon: "◆" },
    wait:         { labelKey: "action_wait_label",    descKey: "action_wait_desc",    color: "text-gray-500 bg-gray-50 border-gray-200 dark:bg-gray-800 dark:border-gray-700",      icon: "━" },
  };

  const signal = SIGNAL_CONFIG[data.entry_signal || "none"];
  const action = ACTION_CONFIG[data.action || "wait"];
  const dirLabel = (dir: string) =>
    dir === "bull" ? ta("dir_bull") : dir === "bear" ? ta("dir_bear") : ta("dir_neutral");

  return (
    <div className="rounded-xl border border-gray-200 bg-white dark:border-gray-800 dark:bg-gray-900">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-gray-100 px-6 py-4 dark:border-gray-800">
        <div className="flex items-center gap-2">
          <h2 className="text-lg font-bold text-gray-900 dark:text-white">
            {ta("intraday_title")}
          </h2>
          <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-medium text-amber-600 dark:bg-amber-900 dark:text-amber-300">
            {ta("intraday_daily_derived")}
          </span>
        </div>
        <div className="flex items-center gap-2">
          <span className={`h-2 w-2 rounded-full ${signal.bg}`} />
          <span className={`text-sm font-medium ${signal.color}`}>{ta(signal.labelKey)}</span>
        </div>
      </div>

      <div className="space-y-5 p-6">
        {/* Action recommendation */}
        <div className={`flex items-center gap-3 rounded-lg border p-4 ${action.color}`}>
          <span className="text-2xl">{action.icon}</span>
          <div>
            <div className="text-sm font-bold">{ta(action.labelKey)}</div>
            <div className="text-xs opacity-80">{ta(action.descKey)}</div>
          </div>
        </div>

        {/* L4: Intraday Momentum (60m) */}
        {data.l4_momentum && (
          <div>
            <div className="mb-2 flex items-center gap-2">
              <span className="rounded bg-purple-100 px-1.5 py-0.5 text-[10px] font-bold text-purple-600 dark:bg-purple-900 dark:text-purple-300">L4</span>
              <span className="text-sm font-medium text-gray-900 dark:text-white">{ta("l4_momentum")}</span>
              <span className="text-xs text-gray-400">{ta("l4_candle")}</span>
            </div>
            <ScoreBar score={data.l4_momentum.regime_score} label={ta("l4_score")} />
            {data.l4_detail && (
              <div className="mt-2 flex flex-wrap gap-2">
                {data.l4_detail.vol_ratio != null && (
                  <DetailChip label={ta("l4_vol_ratio")} value={`${Number(data.l4_detail.vol_ratio).toFixed(1)}x`} />
                )}
                {data.l4_detail.rsi != null && (
                  <DetailChip label={ta("l4_rsi")} value={`${(Number(data.l4_detail.rsi) * 100).toFixed(0)}`} />
                )}
                {data.l4_detail.ma20_distance != null && (
                  <DetailChip label={ta("l4_ma20")} value={`${Number(data.l4_detail.ma20_distance) >= 0 ? "+" : ""}${Number(data.l4_detail.ma20_distance).toFixed(1)}%`} />
                )}
                <DetailChip label={ta("l4_direction")} value={dirLabel(data.l4_momentum.direction || "neutral")} />
                <DetailChip label={ta("l4_confidence")} value={`${Math.round((data.l4_momentum.confidence ?? 0) * 100)}%`} />
              </div>
            )}
          </div>
        )}

        {/* L5: Timing Signal (15m) */}
        {data.l5_timing && (
          <div>
            <div className="mb-2 flex items-center gap-2">
              <span className="rounded bg-orange-100 px-1.5 py-0.5 text-[10px] font-bold text-orange-600 dark:bg-orange-900 dark:text-orange-300">L5</span>
              <span className="text-sm font-medium text-gray-900 dark:text-white">{ta("l5_timing")}</span>
              <span className="text-xs text-gray-400">{ta("l5_candle")}</span>
            </div>
            <ScoreBar score={data.l5_timing.regime_score} label={ta("l5_score")} />
            {data.l5_detail && (
              <div className="mt-2 flex flex-wrap gap-2">
                {data.l5_detail.entry_probability != null && (
                  <DetailChip label={ta("l5_entry_prob")} value={`${(Number(data.l5_detail.entry_probability) * 100).toFixed(0)}%`} />
                )}
                {data.l5_detail.squeeze != null && (
                  <DetailChip label={ta("l5_squeeze")} value={Number(data.l5_detail.squeeze) > 0.3 ? ta("l5_squeeze_on") : ta("l5_squeeze_off")} />
                )}
                {data.l5_detail.bb_width != null && (
                  <DetailChip label={ta("l5_bb_width")} value={`${Number(data.l5_detail.bb_width).toFixed(1)}%`} />
                )}
                {data.l5_detail.sr_distance != null && (
                  <DetailChip label={ta("l5_sr_dist")} value={`${(Number(data.l5_detail.sr_distance) * 100).toFixed(0)}%`} />
                )}
                <DetailChip label={ta("l5_confidence")} value={`${Math.round((data.l5_timing.confidence ?? 0) * 100)}%`} />
              </div>
            )}
          </div>
        )}

        {/* L6: Precision Entry (5m) */}
        {data.l6_entry && (
          <div>
            <div className="mb-2 flex items-center gap-2">
              <span className="rounded bg-red-100 px-1.5 py-0.5 text-[10px] font-bold text-red-600 dark:bg-red-900 dark:text-red-300">L6</span>
              <span className="text-sm font-medium text-gray-900 dark:text-white">{ta("l6_entry")}</span>
              <span className="text-xs text-gray-400">{ta("l6_candle")}</span>
            </div>
            <ScoreBar score={data.l6_entry.regime_score} label={ta("l6_score")} />
            {data.l6_detail && (
              <div className="mt-2 flex flex-wrap gap-2">
                {data.l6_detail.execute_score != null && (
                  <DetailChip label={ta("l6_execute")} value={`${(Number(data.l6_detail.execute_score) * 100).toFixed(0)}%`} />
                )}
                {data.l6_detail.vol_imbalance != null && (
                  <DetailChip label={ta("l6_supply")} value={Number(data.l6_detail.vol_imbalance) > 0 ? ta("l6_supply_bull") : ta("l6_supply_bear")} />
                )}
                {data.l6_detail.today_candle != null && (
                  <DetailChip
                    label={ta("l6_candle_today")}
                    value={`${Number(data.l6_detail.today_candle) >= 0 ? "+" : ""}${Number(data.l6_detail.today_candle).toFixed(2)}%`}
                  />
                )}
                {data.l6_detail.tick_momentum != null && (
                  <DetailChip label={ta("l6_tick")} value={Number(data.l6_detail.tick_momentum) > 0 ? ta("l6_tick_accel") : ta("l6_tick_decel")} />
                )}
                <DetailChip label={ta("l6_confidence")} value={`${Math.round((data.l6_entry.confidence ?? 0) * 100)}%`} />
              </div>
            )}
          </div>
        )}

        {/* No data state */}
        {!data.l4_momentum && !data.l5_timing && !data.l6_entry && (
          <div className="py-8 text-center text-sm text-gray-400">
            {ta("intraday_no_data")}
          </div>
        )}

        {/* Disclaimer */}
        <div className="rounded-lg bg-gray-50 px-3 py-2 dark:bg-gray-800">
          <p className="text-[10px] text-gray-400 leading-relaxed">
            {ta("intraday_disclaimer")}
          </p>
        </div>
      </div>
    </div>
  );
}
