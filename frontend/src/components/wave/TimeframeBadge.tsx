"use client";

import { TIMEFRAME_LABELS, DIRECTION_ARROWS } from "@/lib/constants";

interface Props {
  timeframe: string;
  direction: string | null;
  confidence: number | null;
}

export default function TimeframeBadge({
  timeframe,
  direction,
  confidence,
}: Props) {
  const bgColor =
    direction === "bull"
      ? "bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200"
      : direction === "bear"
        ? "bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200"
        : "bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-200";

  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium ${bgColor}`}
    >
      <span>{DIRECTION_ARROWS[direction || "neutral"]}</span>
      <span>{TIMEFRAME_LABELS[timeframe] || timeframe}</span>
      {confidence != null && (
        <span className="opacity-60">{Math.round(confidence * 100)}%</span>
      )}
    </span>
  );
}
