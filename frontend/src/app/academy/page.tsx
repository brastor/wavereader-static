"use client";

import { useRouter } from "next/navigation";
import { useState, useEffect } from "react";
import { useLang } from "@/contexts/LanguageContext";
import { api, BlogPost } from "@/lib/api";
import type { Lang } from "@/contexts/LanguageContext";

const LEVELS: {
  level: number;
  title: Record<Lang, string>;
  description: Record<Lang, string>;
  topics: Record<Lang, string[]>;
  status: "available" | "coming_soon";
}[] = [
  {
    level: 0,
    title: {
      ko: "처음 시작하는 5분 가이드",
      en: "5-Minute Quick Start Guide",
      ja: "5分クイックスタートガイド",
    },
    description: {
      ko: "WaveRader를 처음 접속했다면 여기서 시작하세요. 대시보드 탐색부터 종목 분석, 포트폴리오 등록, 알림 설정까지 핵심 기능을 5분 만에 익힐 수 있습니다.",
      en: "New to WaveRader? Start here. Learn the essentials in 5 minutes — from navigating the dashboard to reading stock analysis, adding to your portfolio, and setting alerts.",
      ja: "WaveRaderが初めてならここからスタート。ダッシュボードの操作から銘柄分析、ポートフォリオ登録、アラート設定まで、主要機能を5分でマスターできます。",
    },
    topics: {
      ko: ["대시보드에서 종목 찾기", "분석 패널 3단계로 읽기", "차트·오실레이터 타이밍", "포트폴리오·알림 설정", "매일 5분 루틴"],
      en: ["Finding Stocks on Dashboard", "Reading the Panel in 3 Steps", "Chart & Oscillator Timing", "Portfolio & Alert Setup", "Daily 5-Min Routine"],
      ja: ["ダッシュボードで銘柄を探す", "分析パネルを3ステップで読む", "チャート・オシレーターのタイミング", "ポートフォリオ・アラート設定", "毎日5分ルーティン"],
    },
    status: "available",
  },
  {
    level: 1,
    title: { ko: "파동의 기초", en: "Wave Basics", ja: "波動の基礎" },
    description: {
      ko: "시장에는 여러 타임프레임의 파동이 겹쳐있습니다. 월봉, 주봉, 일봉이 각각 어떤 의미인지 배워봅시다.",
      en: "Markets move in waves across multiple timeframes. Learn what monthly, weekly, and daily charts each mean.",
      ja: "市場には複数のタイムフレームの波動が重なっています。月足・週足・日足それぞれの意味を学びましょう。",
    },
    topics: {
      ko: ["멀티타임프레임이란?", "월봉/주봉/일봉의 역할", "파동 계층 뷰 읽는 법", "분석 패널 5단계로 읽기"],
      en: ["What is Multi-Timeframe?", "Role of Monthly/Weekly/Daily", "Reading the Wave Hierarchy View", "Reading the Panel in 5 Steps"],
      ja: ["マルチタイムフレームとは？", "月足/週足/日足の役割", "波動階層ビューの読み方", "分析パネルを5ステップで読む"],
    },
    status: "available",
  },
  {
    level: 2,
    title: { ko: "추세 읽기", en: "Reading Trends", ja: "トレンドの読み方" },
    description: {
      ko: "큰 파동의 방향을 먼저 확인하라. 시장 온도계(Regime Score)를 해석하는 방법을 배웁니다.",
      en: "Always check the big wave direction first. Learn to interpret the market thermometer — Regime Score.",
      ja: "まず大きな波動の方向を確認する。市場温度計（Regime Score）の解釈方法を学びます。",
    },
    topics: {
      ko: ["Regime Score란?", "상승/하락/횡보 판단", "EMA 기반 추세 분석", "실전 패턴 3가지"],
      en: ["What is Regime Score?", "Bull/Bear/Neutral judgment", "EMA-based trend analysis", "3 Practical Patterns"],
      ja: ["Regime Scoreとは？", "上昇/下落/横ばいの判断", "EMAベースのトレンド分析", "実践パターン3つ"],
    },
    status: "available",
  },
  {
    level: 3,
    title: { ko: "파동분석 필터 사용법", en: "Wave Analysis Filters", ja: "波動分析フィルターの使い方" },
    description: {
      ko: "대시보드의 등급·방향·정렬도·신호 필터를 조합해 진입 후보 종목을 빠르게 추출하는 방법을 배웁니다.",
      en: "Learn to combine grade, direction, alignment, and signal filters on the dashboard to quickly surface entry candidates.",
      ja: "ダッシュボードのグレード・方向・整列度・シグナルフィルターを組み合わせてエントリー候補銘柄を素早く抽出する方法を学びます。",
    },
    topics: {
      ko: ["등급/방향/정렬도 필터", "신호강도·장중액션 필터", "프리셋 4종 활용법", "실전 3단계 루틴"],
      en: ["Grade / Direction / Alignment", "Signal & Intraday Action", "4 Built-in Presets", "3-Step Daily Routine"],
      ja: ["グレード/方向/整列度フィルター", "シグナル強度・場中アクション", "プリセット4種の活用", "実践3ステップルーティン"],
    },
    status: "available",
  },
  {
    level: 4,
    title: { ko: "기업분석 필터 사용법", en: "Fundamentals Filters", ja: "企業分析フィルターの使い方" },
    description: {
      ko: "PER·PBR·ROE·배당·부채 필터와 10개 프리셋으로 재무 우량주를 골라내는 실전 스크리닝 방법론입니다.",
      en: "Practical screening with PER, PBR, ROE, dividend, and debt filters plus 10 built-in presets to find financially sound stocks.",
      ja: "PER・PBR・ROE・配当・負債フィルターと10種のプリセットで財務優良銘柄を選び出す実践スクリーニング手法です。",
    },
    topics: {
      ko: ["5대 재무 지표 필터", "10개 프리셋 해설", "시장별 기준치 차이"],
      en: ["5 Key Fundamental Filters", "10 Preset Explanations", "Market-specific Thresholds"],
      ja: ["5大財務指標フィルター", "10種プリセット解説", "市場別基準値の違い"],
    },
    status: "available",
  },
  {
    level: 5,
    title: { ko: "펀더멘탈 지표 완전 해설", en: "Fundamental Indicators Deep Dive", ja: "ファンダメンタル指標完全解説" },
    description: {
      ko: "PER·PBR·ROE·EPS·배당·부채비율까지. 기업분석 패널에 표시되는 모든 지표의 계산법·의미·함정을 시장별로 완전히 해설합니다.",
      en: "PER, PBR, ROE, EPS, dividends, debt ratio and more. A complete guide to every indicator in the fundamentals panel — how it's calculated, what it means, and where it can mislead you.",
      ja: "PER・PBR・ROE・EPS・配当・負債比率まで。企業分析パネルに表示されるすべての指標の計算法・意味・落とし穴を市場別に完全解説します。",
    },
    topics: {
      ko: ["가치지표 PER·PBR·PSR", "수익성 EPS·ROE·ROA·영업이익률", "배당 DPS·수익률·성향의 함정", "재무안정성 부채·유동·유보율", "BPS와 자산 기반 평가", "지표 조합으로 종목 성격 분류"],
      en: ["Valuation: PER·PBR·PSR", "Profitability: EPS·ROE·ROA·Op.Margin", "Dividends: DPS·Yield·Payout Traps", "Stability: Debt·Current·Reserves", "BPS & Asset-based Valuation", "Classifying Stocks by Indicator Combos"],
      ja: ["バリュー指標PER・PBR・PSR", "収益性EPS・ROE・ROA・営業利益率", "配当DPS・利回り・性向の落とし穴", "財務安定性・負債・流動・留保率", "BPSと資産ベース評価", "指標の組み合わせで銘柄性格を分類"],
    },
    status: "available",
  },
  {
    level: 6,
    title: { ko: "포트폴리오 관리", en: "Portfolio Management", ja: "ポートフォリオ管理" },
    description: {
      ko: "여러 종목의 파동 상관관계를 관리하고 동반 하락 리스크를 피하는 고급 전략입니다.",
      en: "Manage wave correlations across holdings and avoid correlated drawdown — advanced strategy.",
      ja: "複数銘柄の波動相関を管理し、連動下落リスクを回避する上級戦略です。",
    },
    topics: {
      ko: ["상관관계 분석", "업종 분산", "포트폴리오 리밸런싱"],
      en: ["Correlation Analysis", "Sector Diversification", "Portfolio Rebalancing"],
      ja: ["相関分析", "業種分散", "ポートフォリオリバランス"],
    },
    status: "coming_soon",
  },
];

export default function AcademyPage() {
  const router = useRouter();
  const { t, lang } = useLang();
  const [blogPosts, setBlogPosts] = useState<BlogPost[]>([]);

  useEffect(() => {
    api.blog.list(5).then(setBlogPosts).catch(() => {});
  }, []);

  return (
    <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="mb-8 text-center">
        <h1 className="text-3xl font-bold text-gray-900 dark:text-white">Wave Academy</h1>
        <p className="mt-2 text-gray-500">{t("acad_subtitle")}</p>
        <p className="mt-1 text-sm text-gray-400">{t("acad_desc")}</p>
      </div>

      {/* ── 블로그 칼럼 섹션 ── */}
      {blogPosts.length > 0 && (
        <div className="mb-8">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-base font-semibold text-gray-700 dark:text-gray-300">
              {lang === "en" ? "Blog" : lang === "ja" ? "ブログ" : "블로그"}
            </h2>
            <a
              href="https://blog.naver.com/waverader"
              target="_blank"
              rel="noopener noreferrer"
              className="text-xs text-blue-500 hover:underline dark:text-blue-400"
            >
              {lang === "en" ? "View all →" : lang === "ja" ? "すべて見る →" : "전체 보기 →"}
            </a>
          </div>

          <div className="divide-y divide-gray-100 rounded-xl border border-gray-200 dark:divide-gray-800 dark:border-gray-800">
            {blogPosts.map((post) => (
              <a
                key={post.id}
                href={post.url}
                target="_blank"
                rel="noopener noreferrer"
                className="group flex items-center gap-3 px-4 py-3.5 transition hover:bg-gray-50 dark:hover:bg-gray-800/50"
              >
                {post.academy_level !== null && (
                  <span className="shrink-0 rounded-md bg-blue-100 px-2 py-0.5 text-[10px] font-bold text-blue-700 dark:bg-blue-900 dark:text-blue-300">
                    {post.academy_level === 0 ? "START" : `L${post.academy_level}`}
                  </span>
                )}
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-gray-800 group-hover:text-blue-600 dark:text-gray-200 dark:group-hover:text-blue-400">
                    {post.title}
                  </p>
                  {post.summary && (
                    <p className="mt-0.5 truncate text-xs text-gray-400 dark:text-gray-500">
                      {post.summary}
                    </p>
                  )}
                </div>
                <svg className="h-4 w-4 shrink-0 text-gray-300 group-hover:text-blue-400 dark:text-gray-600" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
                </svg>
              </a>
            ))}
          </div>
        </div>
      )}

      {/* Mobile: horizontal snap-scroll carousel / Desktop: vertical list */}
      <div className="flex snap-x snap-mandatory gap-3 overflow-x-auto pb-4 sm:flex-col sm:gap-4 sm:overflow-visible sm:snap-none sm:pb-0">
        {LEVELS.map((level, idx) => {
          const isStart = level.level === 0;
          const isAvailable = level.status === "available";
          const isComingSoon = level.status === "coming_soon";
          const stepLabel = isStart ? "START" : `STEP ${level.level}/6`;

          return (
            <div
              key={level.level}
              className={`flex w-[88vw] shrink-0 snap-center flex-col rounded-2xl border p-5 shadow-md transition sm:w-full sm:flex-row sm:items-start sm:gap-5 sm:p-6 sm:shadow-sm sm:hover:shadow-md ${
                isStart
                  ? "cursor-pointer border-blue-400 bg-gradient-to-br from-blue-50 to-blue-100 dark:border-blue-600 dark:from-blue-950 dark:to-blue-900"
                  : isAvailable
                  ? "cursor-pointer border-gray-200 bg-white hover:border-blue-300 dark:border-gray-800 dark:bg-gray-900 dark:hover:border-blue-700"
                  : "border-gray-100 bg-gray-50 opacity-60 dark:border-gray-800 dark:bg-gray-950"
              }`}
              onClick={isAvailable ? () => router.push(`/academy/${level.level}`) : undefined}
            >
              {/* Icon badge — left column on desktop */}
              <div
                className={`mb-3 flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl text-sm font-bold sm:mb-0 sm:mt-1 ${
                  isStart
                    ? "bg-blue-600 text-white"
                    : isAvailable
                    ? "bg-blue-100 text-blue-600 dark:bg-blue-900 dark:text-blue-300"
                    : "bg-gray-200 text-gray-400 dark:bg-gray-800"
                }`}
              >
                {isStart ? (
                  <span className="text-lg font-extrabold leading-none">5분</span>
                ) : (
                  <span className="text-base">{`L${level.level}`}</span>
                )}
              </div>

              {/* Content area */}
              <div className="flex flex-1 flex-col">
                {/* Step indicator + coming soon badge */}
                <div className="mb-2 flex items-center gap-2">
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold tracking-wide ${
                      isStart
                        ? "bg-blue-600 text-white"
                        : isAvailable
                        ? "bg-blue-100 text-blue-600 dark:bg-blue-900 dark:text-blue-300"
                        : "bg-gray-200 text-gray-400 dark:bg-gray-700 dark:text-gray-500"
                    }`}
                  >
                    {stepLabel}
                  </span>
                  {isComingSoon && (
                    <span className="rounded-full bg-gray-200 px-2 py-0.5 text-[10px] font-medium text-gray-500 dark:bg-gray-700">
                      {t("acad_coming_soon")}
                    </span>
                  )}
                </div>

                {/* Title */}
                <h3 className="mb-2 text-xl font-bold leading-snug text-gray-900 dark:text-white">
                  {level.title[lang]}
                </h3>

                {/* Description */}
                <p className="mb-4 text-sm leading-relaxed text-gray-600 dark:text-gray-400">
                  {level.description[lang]}
                </p>

                {/* Topic chips */}
                <div className="mb-5 flex flex-wrap gap-2">
                  {level.topics[lang].map((topic) => (
                    <span
                      key={topic}
                      className="rounded-full bg-gray-100 px-2.5 py-1 text-xs text-gray-600 dark:bg-gray-800 dark:text-gray-400"
                    >
                      {topic}
                    </span>
                  ))}
                </div>

                {/* CTA button — full-width on mobile, auto on desktop */}
                {isAvailable && (
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      router.push(`/academy/${level.level}`);
                    }}
                    className={`mt-auto w-full rounded-full py-3 text-base font-bold text-white transition sm:w-auto sm:px-6 sm:py-2 sm:text-sm ${
                      isStart
                        ? "bg-blue-600 hover:bg-blue-700"
                        : "bg-blue-500 hover:bg-blue-600"
                    }`}
                  >
                    {isStart
                      ? lang === "ko" ? "여기서 시작" : lang === "ja" ? "ここから開始" : "Start Here"
                      : t("acad_start")}
                  </button>
                )}

                {/* Scroll hint arrows — mobile only */}
                <div
                  className={`mt-4 flex items-center sm:hidden ${
                    idx === 0
                      ? "justify-end"
                      : idx === LEVELS.length - 1
                      ? "justify-start"
                      : "justify-between"
                  }`}
                >
                  {idx > 0 && (
                    <span className={`flex items-center gap-1 text-[11px] ${isStart ? "text-blue-300" : "text-gray-300 dark:text-gray-600"}`}>
                      <svg className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                        <path strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7" />
                      </svg>
                      {lang === "ko" ? "이전" : lang === "ja" ? "前へ" : "Prev"}
                    </span>
                  )}
                  {idx < LEVELS.length - 1 && (
                    <span className={`flex items-center gap-1 text-[11px] ${isStart ? "text-blue-300" : "text-gray-300 dark:text-gray-600"}`}>
                      {lang === "ko" ? "다음" : lang === "ja" ? "次へ" : "Next"}
                      <svg className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                        <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
                      </svg>
                    </span>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      <div className="mt-8 rounded-lg bg-yellow-50 p-4 text-xs text-yellow-700 dark:bg-yellow-950 dark:text-yellow-300">
        <strong>{t("acad_disclaimer_label")}</strong> {t("acad_disclaimer_body")}
      </div>
    </div>
  );
}
