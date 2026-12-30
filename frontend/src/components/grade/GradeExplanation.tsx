"use client";

import { useLang } from "@/contexts/LanguageContext";

interface GradeDetail {
  monthly: { direction: string; score: number };
  weekly:  { direction: string; score: number };
  daily:   { direction: string; score: number };
}

interface Props {
  grade: string;
  detail: GradeDetail | null;
}

const DIRECTION_EMOJI: Record<string, string> = {
  bull: "🟢",
  bear: "🔴",
  neutral: "🟡",
};

const GRADE_ADVICE_KEY = {
  A: "grade_A_advice",
  B: "grade_B_advice",
  C: "grade_C_advice",
  D: "grade_D_advice",
} as const;

const GRADE_LABEL_KEY = {
  A: "grade_A_label",
  B: "grade_B_label",
  C: "grade_C_label",
  D: "grade_D_label",
} as const;

export default function GradeExplanation({ grade, detail }: Props) {
  const { ta } = useLang();

  const adviceKey = GRADE_ADVICE_KEY[grade as keyof typeof GRADE_ADVICE_KEY] ?? "grade_D_advice";
  const labelKey  = GRADE_LABEL_KEY[grade as keyof typeof GRADE_LABEL_KEY]  ?? "grade_D_label";

  const dirTrend = (dir: string) =>
    dir === "bull" ? ta("dir_trend_bull") : dir === "bear" ? ta("dir_trend_bear") : ta("dir_trend_neutral");

  return (
    <div className="rounded-xl border border-gray-200 bg-white p-6 dark:border-gray-800 dark:bg-gray-900">
      <h3 className="mb-4 text-sm font-medium text-gray-500">{ta("grade_detail_title")}</h3>

      {/* Grade interpretation */}
      <div className="mb-4 rounded-lg bg-gray-50 p-3 dark:bg-gray-800">
        <p className="text-sm text-gray-700 dark:text-gray-300">
          <span className="font-bold">{grade}{ta("grade_suffix")} ({ta(labelKey)})</span>
          {" — "}
          {ta(adviceKey)}
        </p>
      </div>

      {/* Timeframe breakdown */}
      {detail && (
        <div className="space-y-3">
          {[
            { emoji: DIRECTION_EMOJI[detail.monthly.direction], label: ta("grade_tf_monthly"), dir: detail.monthly.direction, score: detail.monthly.score },
            { emoji: DIRECTION_EMOJI[detail.weekly.direction],  label: ta("grade_tf_weekly"),  dir: detail.weekly.direction,  score: detail.weekly.score  },
            { emoji: DIRECTION_EMOJI[detail.daily.direction],   label: ta("grade_tf_daily"),   dir: detail.daily.direction,   score: detail.daily.score   },
          ].map(({ emoji, label, dir, score }) => (
            <div key={label} className="flex items-center gap-3">
              <span className="text-lg">{emoji}</span>
              <div className="flex-1">
                <div className="text-sm font-medium">{label}</div>
                <div className="text-xs text-gray-500">
                  {dirTrend(dir)} · Score: {score.toFixed(2)}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
