"use client";

import { useLang } from "@/contexts/LanguageContext";

interface Props {
  agreementRatio: number;
  alignmentScore: number | null;
  direction: string | null;
}

export default function WaveGauge({ agreementRatio, alignmentScore, direction }: Props) {
  const { ta } = useLang();
  const pct = Math.round(agreementRatio * 100);

  const label =
    pct >= 80 ? ta("gauge_strong_align")
    : pct >= 60 ? ta("gauge_partial_align")
    : pct >= 40 ? ta("gauge_mixed")
    : ta("gauge_conflict");

  const barColor =
    pct >= 80 ? "bg-green-500"
    : pct >= 60 ? "bg-blue-500"
    : pct >= 40 ? "bg-yellow-500"
    : "bg-red-500";

  const dirLabel = direction === "bull" ? ta("dir_bull") : direction === "bear" ? ta("dir_bear") : ta("dir_neutral");

  return (
    <div>
      <div className="mb-1 flex items-center justify-between">
        <span className="text-sm font-medium text-gray-700 dark:text-gray-300">
          {ta("gauge_title")}
        </span>
        <span className="text-sm text-gray-500">
          {label} · {dirLabel}
        </span>
      </div>
      <div className="h-3 w-full overflow-hidden rounded-full bg-gray-200 dark:bg-gray-700">
        <div
          className={`h-full rounded-full transition-all ${barColor}`}
          style={{ width: `${pct}%` }}
        />
      </div>
      <div className="mt-1 text-right text-xs text-gray-400">{pct}%</div>
    </div>
  );
}
