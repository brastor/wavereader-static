"use client";

import { useEffect, useState } from "react";
import { useLang } from "@/contexts/LanguageContext";

const STORAGE_KEY = "waverader_disclaimer_agreed";

export default function DisclaimerModal() {
  const { lang } = useLang();
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const agreed = localStorage.getItem(STORAGE_KEY);
    if (!agreed) setVisible(true);
  }, []);

  const handleAgree = () => {
    localStorage.setItem(STORAGE_KEY, "1");
    setVisible(false);
  };

  if (!visible) return null;

  return (
    <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
      <div className="w-full max-w-md rounded-2xl border border-gray-200 bg-white shadow-2xl dark:border-gray-700 dark:bg-gray-900">
        {/* Header */}
        <div className="border-b border-gray-100 px-6 py-5 dark:border-gray-800">
          <div className="flex items-center gap-2">
            <span className="text-xl">⚠️</span>
            <h2 className="text-base font-bold text-gray-900 dark:text-white">
              {lang === "ko" ? "서비스 이용 안내 및 면책 동의" : "Terms of Use & Disclaimer"}
            </h2>
          </div>
        </div>

        {/* Body */}
        <div className="px-6 py-5 space-y-4 text-sm text-gray-600 dark:text-gray-400">
          {lang === "ko" ? (
            <>
              <p>
                <span className="font-semibold text-gray-900 dark:text-white">WaveRader</span>는
                주식 시장의 파동 흐름을 분석하는 <span className="font-semibold">참고용 정보 제공 서비스</span>입니다.
              </p>
              <div className="rounded-lg bg-amber-50 border border-amber-200 px-4 py-3 dark:bg-amber-950 dark:border-amber-800">
                <ul className="space-y-2 text-xs text-amber-800 dark:text-amber-300">
                  <li>• 본 서비스는 <strong>투자 권유를 목적으로 하지 않습니다.</strong></li>
                  <li>• 제공되는 모든 분석 정보는 <strong>투자 참고용</strong>이며, 특정 종목의 매수·매도를 권유하는 것이 아닙니다.</li>
                  <li>• 모든 투자 판단과 그에 따른 <strong>손익의 책임은 이용자 본인</strong>에게 있습니다.</li>
                  <li>• 금융투자상품은 <strong>원금 손실이 발생</strong>할 수 있습니다.</li>
                  <li>• 과거의 분석 결과가 미래 수익을 보장하지 않습니다.</li>
                </ul>
              </div>
              <p className="text-xs text-gray-400">
                위 내용을 충분히 이해하고, 투자 결정은 본인의 판단과 책임 하에 이루어짐에 동의합니다.
              </p>
            </>
          ) : (
            <>
              <p>
                <span className="font-semibold text-gray-900 dark:text-white">WaveRader</span> is a{" "}
                <span className="font-semibold">reference information service</span> that analyzes wave patterns in the stock market.
              </p>
              <div className="rounded-lg bg-amber-50 border border-amber-200 px-4 py-3 dark:bg-amber-950 dark:border-amber-800">
                <ul className="space-y-2 text-xs text-amber-800 dark:text-amber-300">
                  <li>• This service is <strong>not intended to solicit investment.</strong></li>
                  <li>• All analysis provided is <strong>for reference only</strong> and does not constitute a recommendation to buy or sell any security.</li>
                  <li>• All investment decisions and <strong>resulting gains or losses are solely the responsibility of the user.</strong></li>
                  <li>• Financial investment products may result in <strong>loss of principal.</strong></li>
                  <li>• Past analysis results do not guarantee future returns.</li>
                </ul>
              </div>
              <p className="text-xs text-gray-400">
                By clicking below, you confirm that you understand the above and agree that investment decisions are made at your own discretion and risk.
              </p>
            </>
          )}
        </div>

        {/* Footer */}
        <div className="border-t border-gray-100 px-6 py-4 dark:border-gray-800">
          <button
            onClick={handleAgree}
            className="w-full rounded-xl bg-blue-600 py-3 text-sm font-semibold text-white transition hover:bg-blue-700 active:scale-95"
          >
            {lang === "ko" ? "내용을 확인했으며 동의합니다" : "I have read and agree to the above"}
          </button>
          <p className="mt-2 text-center text-[10px] text-gray-400">
            {lang === "ko" ? "동의하지 않으시면 서비스 이용이 제한됩니다" : "Service access is restricted without agreement"}
          </p>
        </div>
      </div>
    </div>
  );
}
