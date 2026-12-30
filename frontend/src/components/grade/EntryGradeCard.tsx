"use client";

import { EntryGrade } from "@/lib/api";
import { GRADE_COLORS } from "@/lib/constants";
import { useLang } from "@/contexts/LanguageContext";

interface Props {
  grade: EntryGrade;
}

const GRADE_LABEL_KEY = { A: "grade_A_label", B: "grade_B_label", C: "grade_C_label", D: "grade_D_label" } as const;

export default function EntryGradeCard({ grade }: Props) {
  const { ta, lang } = useLang();
  const colors = GRADE_COLORS[grade.grade] || GRADE_COLORS.D;
  const labelKey = GRADE_LABEL_KEY[grade.grade as keyof typeof GRADE_LABEL_KEY] ?? "grade_D_label";

  return (
    <div className={`w-full overflow-hidden rounded-xl border p-4 sm:p-6 ${colors}`}>
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-medium opacity-80">{ta("grade_card_title")}</h3>
        <span className="text-xs opacity-60">
          {new Date(grade.graded_at).toLocaleDateString(lang === "ko" ? "ko-KR" : lang === "ja" ? "ja-JP" : "en-US")}
        </span>
      </div>

      <div className="mt-3 flex items-baseline gap-3">
        <span className="font-extrabold leading-none" style={{ fontSize: "56px", letterSpacing: "-0.04em" }}>{grade.grade}</span>
        <span className="text-sm font-medium">{ta(labelKey)}</span>
      </div>

      {/* Probability bars */}
      <div className="mt-4 space-y-2.5">
        {grade.tb_probability != null && (
          <div>
            <div className="flex justify-between text-xs">
              <span>{ta("grade_tb_prob")}</span>
              <span>{Math.round(grade.tb_probability * 100)}%</span>
            </div>
            <div className="mt-1.5 h-[6px] rounded-full bg-white/30">
              <div
                className="h-full rounded-full bg-current transition-all"
                style={{ width: `${grade.tb_probability * 100}%` }}
              />
            </div>
          </div>
        )}
        {grade.mtf_alignment != null && (
          <div>
            <div className="flex justify-between text-xs">
              <span>{ta("grade_mtf_align")}</span>
              <span>{Math.round(grade.mtf_alignment * 100)}%</span>
            </div>
            <div className="mt-1.5 h-[6px] rounded-full bg-white/30">
              <div
                className="h-full rounded-full bg-current transition-all"
                style={{ width: `${grade.mtf_alignment * 100}%` }}
              />
            </div>
          </div>
        )}
      </div>

      {/* Explanation — use i18n translation in EN mode (backend stores Korean) */}
      {(grade.explanation || lang !== "ko") && (
        <p className="mt-4 text-sm opacity-80">
          {lang !== "ko"
            ? ta(`grade_${grade.grade}_advice` as Parameters<typeof ta>[0])
            : grade.explanation}
        </p>
      )}
    </div>
  );
}
