"use client";

import { useLang } from "@/contexts/LanguageContext";

export default function Home() {
  const { t } = useLang();
  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:py-20 text-center">
      <h1 className="text-4xl font-bold tracking-tight text-gray-900 dark:text-white sm:text-6xl">
        {t("home_headline")}
        <br />
        <span className="text-blue-600">{t("home_headline2")}</span>
      </h1>

      <p className="mx-auto mt-6 max-w-2xl text-lg text-gray-600 dark:text-gray-400 whitespace-pre-line">
        {t("home_desc")}
      </p>

      <div className="mt-6 flex flex-col sm:flex-row items-center justify-center gap-3 sm:gap-4">
        <a
          href="/dashboard"
          className="w-full sm:w-auto rounded-lg bg-blue-600 px-6 py-3 text-sm font-semibold text-white shadow-sm hover:bg-blue-700 text-center"
        >
          {t("home_start")}
        </a>
        <a
          href="/academy"
          className="w-full sm:w-auto rounded-lg border border-gray-300 px-6 py-3 text-sm font-semibold text-gray-700 hover:bg-gray-50 dark:border-gray-700 dark:text-gray-300 dark:hover:bg-gray-800 text-center"
        >
          Wave Academy
        </a>
      </div>

      {/* Feature highlights */}
      <div className="mt-10 sm:mt-20 grid gap-6 sm:gap-8 sm:grid-cols-2">
        <a href="/dashboard" className="group rounded-xl border border-gray-200 p-6 text-left transition hover:border-blue-300 hover:shadow-md dark:border-gray-800 dark:hover:border-blue-700">
          <div className="mb-3 text-3xl">📊</div>
          <h3 className="text-lg font-semibold text-gray-900 group-hover:text-blue-600 dark:text-white dark:group-hover:text-blue-400">
            {t("home_feat1_title")}
          </h3>
          <p className="mt-2 text-sm text-gray-600 dark:text-gray-400">
            {t("home_feat1_desc")}
          </p>
          <span className="mt-3 inline-block text-xs font-medium text-blue-500 opacity-0 transition group-hover:opacity-100">
            파동분석 바로가기 →
          </span>
        </a>

        <a href="/fundamentals" className="group rounded-xl border border-gray-200 p-6 text-left transition hover:border-blue-300 hover:shadow-md dark:border-gray-800 dark:hover:border-blue-700">
          <div className="mb-3 text-3xl">🎯</div>
          <h3 className="text-lg font-semibold text-gray-900 group-hover:text-blue-600 dark:text-white dark:group-hover:text-blue-400">
            {t("home_feat2_title")}
          </h3>
          <p className="mt-2 text-sm text-gray-600 dark:text-gray-400">
            {t("home_feat2_desc")}
          </p>
          <span className="mt-3 inline-block text-xs font-medium text-blue-500 opacity-0 transition group-hover:opacity-100">
            기업분석 바로가기 →
          </span>
        </a>

      </div>
    </div>
  );
}
