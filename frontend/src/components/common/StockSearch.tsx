"use client";

import { useState, useEffect, useRef } from "react";
import { api, Stock, stockDisplayName } from "@/lib/api";
import { useLang } from "@/contexts/LanguageContext";

interface Props {
  onSelect: (stock: Stock) => void;
}

export default function StockSearch({ onSelect }: Props) {
  const { lang } = useLang();
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<Stock[]>([]);
  const [isOpen, setIsOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (query.length < 1) {
      setResults([]);
      return;
    }
    const timer = setTimeout(async () => {
      try {
        const data = await api.stocks.list({ q: query, limit: 10 });
        setResults(data.items);
        setIsOpen(true);
      } catch {
        setResults([]);
      }
    }, 300);
    return () => clearTimeout(timer);
  }, [query]);

  useEffect(() => {
    function handleClick(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, []);

  return (
    <div ref={ref} className="relative w-full max-w-md">
      <input
        type="text"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder={lang === "ko" ? "종목명 또는 코드 검색 (예: 삼성전자, 005930)" : lang === "ja" ? "銘柄名またはコードで検索 (例: トヨタ, 7203)" : "Search by name or ticker (e.g. Samsung, 005930)"}
        className="w-full rounded-lg border border-gray-300 px-4 py-2.5 text-sm focus:border-blue-500 focus:outline-none dark:border-gray-700 dark:bg-gray-800 dark:text-white"
      />
      {isOpen && results.length > 0 && (
        <ul className="absolute z-50 mt-1 w-full rounded-lg border border-gray-200 bg-white shadow-lg dark:border-gray-700 dark:bg-gray-800">
          {results.map((stock) => (
            <li key={stock.ticker}>
              <button
                onClick={() => {
                  onSelect(stock);
                  setQuery(`${stockDisplayName(stock, lang)} (${stock.ticker})`);
                  setIsOpen(false);
                }}
                className="flex w-full items-center justify-between px-4 py-2.5 text-left text-sm hover:bg-gray-50 dark:hover:bg-gray-700"
              >
                <span className="font-medium text-gray-900 dark:text-white">
                  {stockDisplayName(stock, lang)}
                </span>
                <span className="text-xs text-gray-500">
                  {stock.ticker} · {stock.market}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
