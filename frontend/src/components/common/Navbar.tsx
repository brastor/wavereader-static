"use client";

import { useState, useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import { useLang, type Lang } from "@/contexts/LanguageContext";

const NAV_ITEMS: Record<Lang, { href: string; label: string }[]> = {
  ko: [
    { href: "/dashboard",    label: "파동분석" },
    { href: "/fundamentals", label: "기업분석" },
    { href: "/economic",     label: "경제지표" },
    { href: "/academy",      label: "Academy" },
  ],
  en: [
    { href: "/dashboard",    label: "Wave Analysis" },
    { href: "/fundamentals", label: "Fundamentals" },
    { href: "/economic",     label: "Economic Calendar" },
    { href: "/academy",      label: "Academy" },
  ],
  ja: [
    { href: "/dashboard",    label: "波動分析" },
    { href: "/fundamentals", label: "企業分析" },
    { href: "/economic",     label: "経済指標" },
    { href: "/academy",      label: "Academy" },
  ],
};

const LANG_OPTIONS: { value: Lang; label: string; short: string }[] = [
  { value: "ko", label: "한국어", short: "한" },
  { value: "en", label: "English", short: "EN" },
  { value: "ja", label: "日本語", short: "日" },
];

export default function Navbar() {
  const pathname = usePathname();
  const { lang, setLang } = useLang();

  const [menuOpen, setMenuOpen] = useState(false);
  const [langOpen, setLangOpen] = useState(false);

  const langRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (langRef.current && !langRef.current.contains(e.target as Node)) setLangOpen(false);
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const navItems = NAV_ITEMS[lang];
  const currentLang = LANG_OPTIONS.find((o) => o.value === lang)!;

  return (
    <nav className="border-b border-gray-200 bg-white dark:border-gray-800 dark:bg-gray-900">
      <div className="mx-auto max-w-[1440px] px-6">
        <div className="flex h-[60px] items-center justify-between">
          <div className="flex items-center gap-7">
            <a href="/" className="text-[18px] font-bold tracking-tight text-gray-900 dark:text-white">
              Wave<span className="text-blue-600">Rader</span>
            </a>
            <div className="hidden items-center gap-0.5 sm:flex">
              {navItems.map((item) => (
                <a
                  key={item.href}
                  href={item.href}
                  className={`rounded-md px-3 py-[7px] text-sm ${
                    pathname === item.href
                      ? "bg-[#eff6ff] font-medium text-blue-600 dark:bg-blue-950 dark:text-blue-400"
                      : "text-gray-500 hover:bg-gray-50 hover:text-gray-900 dark:text-gray-400 dark:hover:bg-gray-800 dark:hover:text-white"
                  }`}
                >
                  {item.label}
                </a>
              ))}
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            {/* Search icon */}
            <button
              className="hidden h-8 w-8 items-center justify-center rounded-lg text-gray-500 transition hover:bg-gray-100 hover:text-gray-900 sm:flex dark:text-gray-400 dark:hover:bg-gray-800"
              title="검색"
            >
              <svg width="18" height="18" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                <path strokeLinecap="round" d="M21 21l-4-4m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
              </svg>
            </button>

            {/* Language dropdown */}
            <div ref={langRef} className="relative hidden sm:block">
              <button
                onClick={() => setLangOpen((v) => !v)}
                className="flex items-center gap-1.5 rounded-full border border-gray-200 px-3 py-1.5 text-xs font-medium text-gray-600 transition hover:bg-gray-50 dark:border-gray-700 dark:text-gray-300 dark:hover:bg-gray-800"
              >
                <span>{currentLang.short}</span>
                <svg className={`h-3 w-3 text-gray-400 transition-transform ${langOpen ? "rotate-180" : ""}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                </svg>
              </button>
              {langOpen && (
                <div className="absolute right-0 top-full z-50 mt-1.5 w-36 overflow-hidden rounded-xl border border-gray-200 bg-white shadow-lg dark:border-gray-700 dark:bg-gray-900">
                  {LANG_OPTIONS.map((opt) => (
                    <button
                      key={opt.value}
                      onClick={() => { setLang(opt.value); setLangOpen(false); }}
                      className="flex w-full items-center gap-2.5 px-3.5 py-2.5 text-sm transition hover:bg-gray-50 dark:hover:bg-gray-800"
                    >
                      <span className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-full border-2 transition ${lang === opt.value ? "border-blue-600" : "border-gray-300 dark:border-gray-600"}`}>
                        {lang === opt.value && <span className="h-2 w-2 rounded-full bg-blue-600" />}
                      </span>
                      <span className={`font-medium ${lang === opt.value ? "text-blue-600 dark:text-blue-400" : "text-gray-700 dark:text-gray-300"}`}>
                        {opt.label}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Mobile menu button */}
            <button
              onClick={() => setMenuOpen(!menuOpen)}
              className="rounded-lg p-2 text-gray-500 hover:bg-gray-100 dark:hover:bg-gray-800 sm:hidden"
              aria-label={menuOpen ? "메뉴 닫기" : "메뉴 열기"}
            >
              {menuOpen ? (
                <svg className="h-6 w-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              ) : (
                <svg className="h-6 w-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
                </svg>
              )}
            </button>
          </div>
        </div>

        {/* Mobile menu */}
        {menuOpen && (
          <div className="border-t border-gray-200 pb-2 pt-1 sm:hidden dark:border-gray-800">
            {navItems.map((item) => (
              <a
                key={item.href}
                href={item.href}
                onClick={() => setMenuOpen(false)}
                className={`flex items-center px-4 py-3.5 text-sm font-medium transition ${
                  pathname === item.href
                    ? "border-l-2 border-blue-600 bg-blue-50 text-blue-600 dark:bg-blue-950 dark:text-blue-400"
                    : "text-gray-600 hover:bg-gray-50 dark:text-gray-400 dark:hover:bg-gray-800"
                }`}
              >
                {item.label}
              </a>
            ))}

            <div className="my-2 border-t border-gray-100 dark:border-gray-800" />

            {/* 언어 스위처 */}
            <div className="px-4 py-2">
              <div className="mb-1.5 text-[11px] font-medium uppercase tracking-wide text-gray-400">
                Language
              </div>
              <div className="flex gap-1.5">
                {LANG_OPTIONS.map((opt) => (
                  <button
                    key={opt.value}
                    onClick={() => setLang(opt.value)}
                    className={`rounded-full px-3 py-1.5 text-xs font-medium transition ${
                      lang === opt.value
                        ? "bg-blue-600 text-white"
                        : "bg-gray-100 text-gray-600 dark:bg-gray-800 dark:text-gray-300"
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

          </div>
        )}
      </div>
    </nav>
  );
}
