import type { Metadata, Viewport } from "next";
import "@/styles/globals.css";
import Navbar from "@/components/common/Navbar";
import DisclaimerModal from "@/components/common/DisclaimerModal";
import { LanguageProvider } from "@/contexts/LanguageContext";

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#2563eb",
};

export const metadata: Metadata = {
  title: "WaveRader - 주식 시장의 파동 언어를 읽는 AI",
  description:
    "멀티타임프레임 파동 분석으로 시장의 흐름을 한눈에 파악하세요. AI가 파동의 언어를 번역해드립니다.",
  manifest: "/manifest.json",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "WaveRader",
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="ko">
      <body className="min-h-screen bg-gray-50 dark:bg-gray-950">
        <LanguageProvider>
            <DisclaimerModal />
            <Navbar />
            <main className="overflow-x-hidden">{children}</main>
        </LanguageProvider>
      </body>
    </html>
  );
}
