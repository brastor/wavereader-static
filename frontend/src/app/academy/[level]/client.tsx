"use client";

import { useParams, useRouter } from "next/navigation";
import { useState, useEffect } from "react";
import { useLang } from "@/contexts/LanguageContext";
import { api, BlogPost } from "@/lib/api";
import type { Lang } from "@/contexts/LanguageContext";

type LevelContent = {
  title: Record<Lang, string>;
  sections: { heading: Record<Lang, string>; body: Record<Lang, string> }[];
};

const CONTENT: Record<string, LevelContent> = {
  "0": {
    title: { ko: "처음 시작하는 5분 가이드", en: "5-Minute Quick Start Guide", ja: "5分クイックスタートガイド" },
    sections: [
      {
        heading: { ko: "WaveReader란 무엇인가?", en: "What is WaveReader?", ja: "WaveReaderとは何か？" },
        body: {
          ko: "WaveReader는 AI가 6개 타임프레임(월봉→주봉→일봉→60분→15분→5분)을 동시에 분석해 주식의 '지금 상태'를 한눈에 보여주는 플랫폼입니다.\n\n핵심 기능 4가지:\n• 파동분석 대시보드: 수백 개 종목의 파동 상태를 필터로 빠르게 스크리닝\n• 기업분석: PER·ROE·배당 등 재무지표 스크리닝\n• 포트폴리오: 보유 종목의 손익·파동 상태를 한눈에 관리\n• 알림: 조건 설정 시 파동 변화 자동 알림\n\n이 가이드는 처음 접속한 분이 5분 안에 핵심 사용법을 익히도록 설계되었습니다. 가이드를 마친 후 Academy L1부터 순서대로 학습하면 각 지표의 원리를 더 깊이 이해할 수 있습니다.",
          en: "WaveReader is a platform where AI simultaneously analyzes 6 timeframes (monthly→weekly→daily→60m→15m→5m) to show you the current state of any stock at a glance.\n\n4 core features:\n• Wave Analysis Dashboard: Quickly screen hundreds of stocks by wave state using filters\n• Fundamentals: Screen by financial metrics like PER, ROE, dividends\n• Portfolio: Manage P&L and wave status of your holdings in one view\n• Alerts: Automatic notifications when wave conditions you set are triggered\n\nThis guide is designed for first-time users to master the essentials in under 5 minutes. After finishing, study Academy levels L1 onward to understand the logic behind each indicator in more depth.",
          ja: "WaveReaderはAIが6つのタイムフレーム（月足→週足→日足→60分→15分→5分）を同時分析して株の「今の状態」を一目で表示するプラットフォームです。\n\n4つのコア機能：\n• 波動分析ダッシュボード：フィルターで数百銘柄の波動状態を素早くスクリーニング\n• 企業分析：PER・ROE・配当などの財務指標スクリーニング\n• ポートフォリオ：保有銘柄の損益・波動状態を一元管理\n• アラート：設定した条件で波動変化を自動通知\n\nこのガイドは初めてのユーザーが5分以内に主要な使い方をマスターできるよう設計されています。ガイドを終えたらAcademy L1から順番に学んで各指標の原理をより深く理解しましょう。",
        },
      },
      {
        heading: {
          ko: "STEP 1 — 대시보드에서 오늘의 종목 찾기",
          en: "STEP 1 — Finding Today's Stocks on the Dashboard",
          ja: "STEP 1 — ダッシュボードで今日の銘柄を探す",
        },
        body: {
          ko: "상단 메뉴에서 '파동분석'을 클릭합니다.\n\n① 시장 선택 (KOSPI · KOSDAQ · NASDAQ · NYSE · TSE)\n원하는 시장을 선택합니다. 처음에는 한 시장만 선택하는 것을 권장합니다.\n\n② 프리셋 활용 — 초보자 추천\n화면 상단의 프리셋 버튼 중 하나를 클릭하면 필터가 자동으로 설정됩니다.\n• 강한상승: A등급 + 전체 상승 정렬. 가장 강한 추세 종목만 표시\n• 상승주목: 장중 매수 액션 발생 종목. 오늘 진입 후보\n• 조정중반등: 큰 흐름 상승, 단기 조정 중인 종목 (B등급 구간)\n\n③ 종목 클릭\n리스트에서 종목 행을 클릭하면 오른쪽에 분석 패널이 열립니다.\n\n━━ 첫 시작 추천 루틴 ━━\n'상승주목' 프리셋 클릭\n  → 정렬도 67% 이상 종목 선택\n  → 오른쪽 분석 패널 확인\n단 3번의 클릭으로 오늘의 진입 후보를 확인할 수 있습니다.\n\n종목이 너무 많이 나오면 시장 필터로 KOSPI 또는 NASDAQ 등 하나만 먼저 선택하세요.",
          en: "Click 'Wave Analysis' in the top menu.\n\n① Select Market (KOSPI · KOSDAQ · NASDAQ · NYSE · TSE)\nChoose your market. For beginners, start with just one market.\n\n② Use Presets — Recommended for Beginners\nClick a preset button at the top of the screen to auto-configure the filters.\n• Strong Bull: Grade A + full bullish alignment. Shows only the strongest trending stocks\n• Uptrend Watch: Stocks with intraday buy action today. Entry candidates for today\n• Bounce in Pullback: Big trend up, daily in short-term pullback (Grade B zone)\n\n③ Click a Stock\nClick a row in the list to open the analysis panel on the right.\n\n━━ Recommended First Routine ━━\nClick 'Uptrend Watch' preset\n  → Select a stock with alignment ≥67%\n  → Review the analysis panel on the right\nJust 3 clicks to find today's entry candidates.\n\nIf too many stocks appear, use the market filter to narrow down to KOSPI or NASDAQ first.",
          ja: "上部メニューの「波動分析」をクリックします。\n\n① 市場選択（KOSPI・KOSDAQ・NASDAQ・NYSE・TSE）\n好みの市場を選択します。最初は1つの市場だけに絞ることを推奨します。\n\n② プリセット活用 — 初心者向け推奨\n画面上部のプリセットボタンをクリックするとフィルターが自動設定されます。\n• 強い上昇：Aグレード＋全体上昇整列。最も強いトレンドの銘柄のみ表示\n• 上昇注目：場中買いアクション発生銘柄。本日のエントリー候補\n• 調整中反発：大きなトレンドは上昇、短期調整中の銘柄（Bグレードゾーン）\n\n③ 銘柄をクリック\nリストの行をクリックすると右側に分析パネルが開きます。\n\n━━ 最初のおすすめルーティン ━━\n「上昇注目」プリセットをクリック\n  → 整列度67%以上の銘柄を選択\n  → 右側の分析パネルを確認\nたった3クリックで本日のエントリー候補を確認できます。\n\n銘柄が多すぎる場合は、市場フィルターでKOSPIまたはNASDAQなど1つを先に選択してください。",
        },
      },
      {
        heading: {
          ko: "STEP 2 — 분석 패널 3단계로 읽기",
          en: "STEP 2 — Reading the Analysis Panel in 3 Steps",
          ja: "STEP 2 — 分析パネルを3ステップで読む",
        },
        body: {
          ko: "종목을 클릭하면 오른쪽에 분석 패널이 열립니다.\n\n【1단계】 등급 배지 확인 (A / B / C / D)\n• A등급 (초록): 월봉·주봉·일봉 모두 상승 정렬. 추세 신뢰도 최고\n• B등급 (파랑): 큰 흐름 상승, 단기 조정 중. 반등 진입 구간\n• C등급 (노랑): 방향 혼재. 관망 권장\n• D등급 (빨강): 하락 진행 중. 진입 자제\n\n【2단계】 파동 계층 바 스캔\n월봉 → 주봉 → 일봉 순서로 방향 화살표를 확인합니다.\n\n↑ ↑ ↑  모두 상승 → 강한 추세 (A등급 전형)\n↑ ↑ ↓  큰 흐름 상승 + 단기 조정 → 반등 포착 구간 (B등급 최적)\n↑ ↓ ↑  방향 혼재 → 관망 (C등급)\n\n정렬도가 67% 이상이면 신뢰도 높은 신호입니다.\n\n【3단계】 장중 액션 확인\n패널 하단 인트라데이 패널의 오늘 권장 행동을 봅니다.\n• 매수 → 오늘 진입 검토\n• 준비 → 내일 주시\n• 대기 → 지금은 관망\n\n이 3단계만 익히면 수백 개 종목 중 오늘 볼 종목을 10초 안에 판단할 수 있습니다.\n\n핵심 원칙: A등급은 '추세가 강하다'는 뜻이지 '지금 당장 최적 진입'을 보장하지 않습니다. 월봉·주봉이 bull인 상황에서 일봉이 잠시 역행해 B등급이 된 구간이 오히려 유리한 진입 타이밍인 경우가 많습니다.",
          en: "Clicking a stock opens the analysis panel on the right.\n\n【Step 1】 Check the Grade Badge (A / B / C / D)\n• Grade A (green): Monthly, weekly, daily all bullishly aligned. Highest trend confidence\n• Grade B (blue): Big trend up, short-term pullback. Bounce entry zone\n• Grade C (yellow): Mixed signals. Recommend wait-and-see\n• Grade D (red): Downtrend in progress. Avoid entry\n\n【Step 2】 Scan the Wave Hierarchy Bars\nCheck direction arrows monthly → weekly → daily.\n\n↑ ↑ ↑  All up → Strong trend (classic Grade A)\n↑ ↑ ↓  Big trend up + short-term pullback → Bounce zone (optimal Grade B)\n↑ ↓ ↑  Mixed signals → Wait (Grade C)\n\nAlignment score ≥67% = high-confidence signal.\n\n【Step 3】 Check the Intraday Action\nLook at the recommended action in the Intraday Panel at the bottom.\n• Execute Buy → Consider entry today\n• Prepare → Watch tomorrow\n• Wait → Stay on sideline now\n\nMastering these 3 steps lets you decide which of hundreds of stocks deserve attention today — in under 10 seconds.\n\nKey principle: Grade A means 'the trend is strong' — not 'optimal entry right now.' When monthly and weekly are bull but the daily briefly counter-trends to Grade B, that pullback is often the more favorable entry timing.",
          ja: "銘柄をクリックすると右側に分析パネルが開きます。\n\n【ステップ1】グレードバッジを確認（A / B / C / D）\n• Aグレード（緑）：月足・週足・日足すべてが上昇整列。トレンド信頼度最高\n• Bグレード（青）：大きなトレンドは上昇、短期調整中。反発エントリーゾーン\n• Cグレード（黄）：方向混在。様子見を推奨\n• Dグレード（赤）：下落進行中。エントリー自制\n\n【ステップ2】波動階層バーをスキャン\n月足→週足→日足の順に方向矢印を確認します。\n\n↑ ↑ ↑  全て上昇 → 強いトレンド（Aグレードの典型）\n↑ ↑ ↓  大きなトレンド上昇＋短期調整 → 反発狙いゾーン（Bグレード最適）\n↑ ↓ ↑  方向混在 → 様子見（Cグレード）\n\n整列度67%以上なら信頼性の高いシグナルです。\n\n【ステップ3】場中アクションを確認\nパネル下部のイントラデイパネルで本日の推奨行動を見ます。\n• 買い → 本日エントリー検討\n• 準備 → 明日注目\n• 待機 → 今は観望\n\nこの3ステップをマスターすれば、数百銘柄の中から今日見るべき銘柄を10秒以内に判断できます。\n\n重要原則：Aグレードは「トレンドが強い」という意味であり、「今すぐ最適なエントリー」を保証するものではありません。月足・週足がbullの状況で日足が一時的に逆行してBグレードになっているゾーンが、むしろ有利なエントリータイミングになることが多いです。",
        },
      },
      {
        heading: {
          ko: "STEP 3 — 차트와 오실레이터로 타이밍 확인",
          en: "STEP 3 — Confirming Entry Timing with Charts & Oscillator",
          ja: "STEP 3 — チャートとオシレーターでタイミングを確認",
        },
        body: {
          ko: "분석 패널 또는 종목 상세 페이지(종목명 클릭)에서 차트를 확인합니다.\n\n【캔들 차트 (TradingChart)】\n• 타임프레임 탭 D(일) / W(주) / M(월) / 60m / 15m으로 전환하며 확인\n• 일봉(D)에서 최근 지지선·저항선 위치를 파악\n• 현재 가격이 지지선 근처 → 반등 가능성 높음\n\n【파동 오실레이터 (WaveOscillator)】\n차트 아래 막대 그래프입니다.\n• 파란 막대(양수): 파동 에너지가 상승 방향\n• 빨간 막대(음수): 파동 에너지가 하락 방향\n• 막대가 0선을 상향 돌파하는 시점 → 단기 반등 신호\n\n【인트라데이 패널 (L4 / L5 / L6)】\n60분·15분·5분 신호를 종합한 당일 타이밍 가이드입니다.\n• 여러 타임프레임에서 동시에 매수 신호 → 진입 강도 높음\n\n━━ 최적 진입 체크리스트 ━━\n□ 월봉·주봉 bull (방향 확인)\n□ 일봉 잠시 조정 또는 반등 시작 (타이밍 확인)\n□ 오실레이터 0선 돌파 또는 상향 (모멘텀 확인)\n□ 60분 인트라데이 매수 신호 (진입 트리거)\n\n위 4가지가 겹치는 순간이 확률 높은 진입 구간입니다.",
          en: "Check the chart in the analysis panel or on the stock detail page (click the stock name).\n\n【Candlestick Chart (TradingChart)】\n• Switch between timeframe tabs: D (daily) / W (weekly) / M (monthly) / 60m / 15m\n• On the daily (D), identify recent support and resistance levels\n• Current price near support → Higher bounce probability\n\n【Wave Oscillator (WaveOscillator)】\nThe bar chart displayed below the main chart.\n• Blue bars (positive): Wave energy leaning bullish\n• Red bars (negative): Wave energy leaning bearish\n• Bars crossing above the 0 line → Short-term bounce signal\n\n【Intraday Panel (L4 / L5 / L6)】\nSame-day timing guide combining 60m, 15m, and 5m signals.\n• Buy signals appearing across multiple timeframes simultaneously → Strong entry confidence\n\n━━ Optimal Entry Checklist ━━\n□ Monthly + Weekly bull (direction confirmed)\n□ Daily in brief pullback or starting to bounce (timing confirmed)\n□ Oscillator crossing or above 0 line (momentum confirmed)\n□ 60m intraday buy signal (entry trigger)\n\nWhen all 4 overlap, you are in a high-probability entry zone.",
          ja: "分析パネルまたは銘柄詳細ページ（銘柄名クリック）でチャートを確認します。\n\n【ローソク足チャート（TradingChart）】\n• タイムフレームタブ D（日）/ W（週）/ M（月）/ 60m / 15m で切り替えて確認\n• 日足（D）で直近のサポート・レジスタンス水準を把握\n• 現在価格がサポート付近 → 反発可能性が高い\n\n【波動オシレーター（WaveOscillator）】\nメインチャートの下に表示される棒グラフです。\n• 青い棒（プラス）：波動エネルギーが上昇方向\n• 赤い棒（マイナス）：波動エネルギーが下落方向\n• 棒が0ラインを上抜けするタイミング → 短期反発シグナル\n\n【イントラデイパネル（L4 / L5 / L6）】\n60分・15分・5分シグナルを統合した当日タイミングガイドです。\n• 複数のタイムフレームで同時に買いシグナル → エントリー確度が高い\n\n━━ 最適エントリーチェックリスト ━━\n□ 月足・週足 bull（方向確認）\n□ 日足が一時調整または反発開始（タイミング確認）\n□ オシレーターが0ライン突破または上方（モメンタム確認）\n□ 60分場中の買いシグナル（エントリートリガー）\n\n上記4つが重なる瞬間が高確率のエントリーゾーンです。",
        },
      },
      {
        heading: {
          ko: "STEP 4 — 포트폴리오 등록과 알림 설정",
          en: "STEP 4 — Portfolio Registration & Alert Setup",
          ja: "STEP 4 — ポートフォリオ登録とアラート設定",
        },
        body: {
          ko: "관심 종목을 찾았다면 포트폴리오에 기록하고 알림을 설정하세요.\n\n【포트폴리오 등록】\n① 상단 메뉴 '포트폴리오' 클릭\n② '+ 종목 추가' 버튼 클릭\n③ 종목명 또는 티커 검색 후 선택\n④ 매수가·수량 입력 → 저장\n⑤ 포트폴리오 화면에서 현재 파동 등급과 손익이 함께 표시됩니다\n\n【알림 설정】\n① 상단 메뉴 '알림' 클릭\n② '+ 새 알림' 클릭\n③ 종목 선택 후 조건 설정:\n   • 등급 변화: 예) C등급이 A등급이 되면 알림\n   • 방향 전환: 예) 일봉이 bear → bull 전환 시\n   • Regime Score: 예) 월봉 score가 0.5를 넘으면\n④ 저장 → 조건 충족 시 화면에 알림 표시\n\n관심 종목에 '일봉 bull 전환' 알림을 설정해두면 WaveReader가 대신 감시하므로 매일 수동으로 확인하지 않아도 됩니다.",
          en: "Once you've found a stock of interest, log it in your portfolio and set alerts.\n\n【Portfolio Registration】\n① Click 'Portfolio' in the top menu\n② Click '+ Add Stock'\n③ Search for a stock name or ticker and select it\n④ Enter buy price and quantity → Save\n⑤ The portfolio screen shows current wave grade and P&L together\n\n【Alert Setup】\n① Click 'Alerts' in the top menu\n② Click '+ New Alert'\n③ Select a stock and configure your condition:\n   • Grade change: e.g., alert when Grade C becomes Grade A\n   • Direction change: e.g., when daily turns from bear → bull\n   • Regime Score: e.g., when monthly score exceeds 0.5\n④ Save → Get notified on screen when conditions are met\n\nSet a 'daily bull crossover' alert for stocks you're watching — WaveReader will monitor for you so you don't need to check manually every day.",
          ja: "気になる銘柄が見つかったら、ポートフォリオに記録してアラートを設定しましょう。\n\n【ポートフォリオ登録】\n① 上部メニューの「ポートフォリオ」をクリック\n② 「+ 銘柄追加」ボタンをクリック\n③ 銘柄名またはティッカーを検索して選択\n④ 購入価格・数量を入力 → 保存\n⑤ ポートフォリオ画面で現在の波動グレードと損益が同時に表示されます\n\n【アラート設定】\n① 上部メニューの「アラート」をクリック\n② 「+ 新しいアラート」をクリック\n③ 銘柄を選択して条件を設定：\n   • グレード変化：例）CグレードがAグレードになったら通知\n   • 方向転換：例）日足がbear→bull転換時\n   • Regime Score：例）月足scoreが0.5を超えたら\n④ 保存 → 条件を満たすと画面に通知表示\n\n気になる銘柄に「日足bull転換」アラートを設定しておけばWaveReaderが代わりに監視するので、毎日手動で確認する必要がなくなります。",
        },
      },
      {
        heading: {
          ko: "매일 5분 루틴 — 습관이 되면 시장이 보인다",
          en: "Daily 5-Minute Routine — Build the Habit, Read the Market",
          ja: "毎日5分ルーティン — 習慣化すれば市場が見えてくる",
        },
        body: {
          ko: "WaveReader를 가장 효과적으로 활용하는 방법은 '짧고 규칙적인 루틴'입니다.\n\n━━ 매일 아침 5분 루틴 ━━\n1분  대시보드 → '상승주목' 프리셋 → A/B등급 종목 훑기\n2분  전날 관심 종목의 등급·방향 변화 확인\n1분  새로 등장한 A등급 종목 파동 패널 빠르게 확인\n1분  오늘 진입 검토 종목 차트에서 지지·저항 확인\n\n━━ 주 1회 (주말) 10분 루틴 ━━\n• 월봉·주봉 방향이 바뀐 종목 파악 (큰 흐름 변화 추적)\n• 포트폴리오 파동 등급 일괄 검토\n• 지난 한 주 진입·청산 기록 및 전략 점검\n\n━━ 흔한 실수 3가지 ━━\n✗ A등급이라서 무조건 매수 → 반드시 장중액션(매수/준비) 확인\n✗ 너무 많은 종목을 동시에 추적 → 시장 하나에 집중\n✗ 확률이 높다고 큰 비중으로 진입 → 분할 매수로 리스크 관리\n\n이 루틴이 습관이 되면 복잡한 차트를 오래 보지 않아도 시장 흐름을 빠르게 파악할 수 있게 됩니다.\n\n다음 단계: Academy L1부터 순서대로 학습하면 각 지표의 원리와 실전 활용법을 더 깊이 이해할 수 있습니다.",
          en: "The most effective way to use WaveReader is to build a short, consistent routine.\n\n━━ Daily Morning Routine (5 minutes) ━━\n1 min   Dashboard → 'Uptrend Watch' preset → Scan Grade A/B stocks\n2 min   Check grade and direction changes for stocks you watched yesterday\n1 min   Quickly review wave panel for newly appeared Grade A stocks\n1 min   Check support/resistance on the chart for today's entry candidates\n\n━━ Weekly Routine (weekends, 10 minutes) ━━\n• Identify stocks where monthly/weekly direction changed (track big-picture shifts)\n• Review wave grades of all portfolio holdings at once\n• Log entries/exits from the past week and review strategy\n\n━━ 3 Common Mistakes ━━\n✗ Buying just because Grade A → Always confirm Intraday Action (Buy/Prepare) first\n✗ Tracking too many stocks at once → Focus on one market\n✗ Large position because probability is high → Use scaled entries to manage risk\n\nOnce this routine becomes a habit, you can quickly read market flow without staring at charts for long.\n\nNext step: Study Academy levels L1 onward in order to deepen your understanding of each indicator's logic and practical application.",
          ja: "WaveReaderを最も効果的に活用する方法は「短くて規則的なルーティン」です。\n\n━━ 毎朝ルーティン（5分）━━\n1分  ダッシュボード → 「上昇注目」プリセット → A/Bグレード銘柄をスキャン\n2分  前日の注目銘柄のグレード・方向の変化を確認\n1分  新たに登場したAグレード銘柄の波動パネルを素早く確認\n1分  本日エントリー検討銘柄のチャートでサポート・レジスタンスを確認\n\n━━ 週1回ルーティン（週末 10分）━━\n• 月足・週足の方向が変わった銘柄を把握（大局の変化を追跡）\n• ポートフォリオ銘柄の波動グレードをまとめて確認\n• 先週の売買を記録して戦略を点検\n\n━━ よくある失敗3つ ━━\n✗ Aグレードだからと無条件に買い → 必ず場中アクション（買い/準備）を確認\n✗ 多すぎる銘柄を同時に追う → 1つの市場に集中\n✗ 確率が高いから大きな比率でエントリー → 分割購入でリスク管理\n\nこのルーティンが習慣になると、複雑なチャートを長時間眺めなくても市場の流れを素早く把握できるようになります。\n\n次のステップ：Academy L1から順番に学ぶと、各指標の原理と実践的な活用法をより深く理解できます。",
        },
      },
    ],
  },
  "1": {
    title: { ko: "L1. 파동의 기초", en: "L1. Wave Basics", ja: "L1. 波動の基礎" },
    sections: [
      {
        heading: { ko: "멀티타임프레임이란?", en: "What is Multi-Timeframe?", ja: "マルチタイムフレームとは？" },
        body: {
          ko: "주식 시장에서 가격은 여러 시간 단위의 파동이 겹쳐서 움직입니다. 월봉에서 보이는 대세 상승 추세 안에서도, 주봉에서는 조정이 올 수 있고, 일봉에서는 급락이 발생할 수 있습니다. 멀티타임프레임(MTF) 분석은 이 모든 시간축을 동시에 관찰하여 '지금 이 가격이 큰 흐름에서 어디에 위치하는가'를 파악하는 방법론입니다.",
          en: "Stock prices move as overlapping waves across multiple time units. Even inside a macro uptrend visible on the monthly chart, there can be corrections on the weekly chart and sharp drops on the daily. Multi-Timeframe (MTF) analysis observes all these time axes simultaneously to understand 'where is the current price within the bigger picture?'",
          ja: "株式市場では価格は複数の時間単位の波動が重なって動きます。月足で見える大きな上昇トレンドの中でも、週足では調整が来ることがあり、日足では急落が発生することもあります。マルチタイムフレーム（MTF）分析はすべての時間軸を同時に観察して「現在の価格が大きな流れのどこに位置するか」を把握する手法です。",
        },
      },
      {
        heading: { ko: "월봉 / 주봉 / 일봉의 역할", en: "Role of Monthly / Weekly / Daily", ja: "月足 / 週足 / 日足の役割" },
        body: {
          ko: "WaveReader는 6개 타임프레임을 체인으로 분석합니다.\n\n• L1 월봉 (대세 흐름): 시장의 큰 방향을 결정합니다. 월봉이 상승이면 '큰 파도가 밀어주는' 상태입니다.\n• L2 주봉 (중기 추세): 월봉 방향 안에서의 중기 흐름입니다. 주봉이 월봉과 같은 방향이면 추세가 견고합니다.\n• L3 일봉 (매매 구간): 실제 매매 타이밍을 잡는 단위입니다. 일봉에서 반등 신호가 나올 때, 월봉·주봉이 같은 방향이면 성공 확률이 높아집니다.\n\n핵심 원리: '큰 파동 방향으로 작은 파동의 반등을 잡는다'",
          en: "WaveReader analyzes 6 timeframes as a chain.\n\n• L1 Monthly (macro flow): Determines the big market direction. Monthly uptrend = 'big wave pushing you.'\n• L2 Weekly (mid-term trend): Mid-term flow within the monthly direction. Weekly aligned with monthly = strong trend.\n• L3 Daily (trading zone): The unit for capturing actual entry timing. When the daily shows a bounce signal and monthly + weekly agree, success probability rises.\n\nCore principle: 'Catch small-wave bounces in the direction of the big wave'",
          ja: "WaveReaderは6つのタイムフレームをチェーンで分析します。\n\n• L1 月足（大勢の流れ）: 市場の大きな方向性を決定します。月足が上昇なら「大波が後押しする」状態です。\n• L2 週足（中期トレンド）: 月足方向の中での中期的な流れです。週足が月足と同じ方向なら、トレンドが堅固です。\n• L3 日足（売買区間）: 実際の売買タイミングを計る単位です。日足で反発シグナルが出た時、月足・週足が同じ方向なら成功確率が高まります。\n\nコア原則：「大波の方向に沿って小波の反発を狙う」",
        },
      },
      {
        heading: { ko: "파동 계층 뷰 읽는 법", en: "Reading the Wave Hierarchy View", ja: "波動階層ビューの読み方" },
        body: {
          ko: "WaveReader 대시보드에서 종목을 검색하면 파동 계층 뷰가 표시됩니다.\n\n• Regime Score (-1 ~ +1): 각 타임프레임의 방향성을 수치로 표현합니다. +1에 가까울수록 강한 상승, -1에 가까울수록 강한 하락입니다.\n• 방향 표시: bull(상승), bear(하락), neutral(횡보)로 구분됩니다.\n• 정렬도 (Agreement): 여러 타임프레임이 같은 방향을 가리키는 비율입니다. 100%에 가까울수록 추세가 명확합니다.\n• MTF Alignment Score: 타임프레임별 가중치(월 40%, 주 35%, 일 25%)를 적용한 종합 점수입니다.",
          en: "Search a ticker in the WaveReader dashboard to display the Wave Hierarchy View.\n\n• Regime Score (-1 ~ +1): Expresses each timeframe's directionality numerically. Closer to +1 = strong bullish, closer to -1 = strong bearish.\n• Direction labels: bull (uptrend), bear (downtrend), neutral (sideways).\n• Agreement: The ratio of timeframes pointing in the same direction. Closer to 100% = clearer trend.\n• MTF Alignment Score: Composite score applying weights per timeframe (monthly 40%, weekly 35%, daily 25%).",
          ja: "WaveReaderダッシュボードで銘柄を検索すると波動階層ビューが表示されます。\n\n• Regime Score（-1〜+1）: 各タイムフレームの方向性を数値で表します。+1に近いほど強い上昇、-1に近いほど強い下落です。\n• 方向表示: bull（上昇）、bear（下落）、neutral（横ばい）に区分されます。\n• 整列度（Agreement）: 複数のタイムフレームが同じ方向を示す比率です。100%に近いほどトレンドが明確です。\n• MTF Alignment Score: タイムフレーム別の重み（月40%、週35%、日25%）を適用した総合スコアです。",
        },
      },
      {
        heading: {
          ko: "종목 분석 패널 5단계로 읽기",
          en: "Reading the Analysis Panel in 5 Steps",
          ja: "分析パネルを5ステップで読む",
        },
        body: {
          ko: "종목을 클릭하면 오른쪽에 분석 패널이 열립니다. 처음에는 복잡해 보이지만 아래 순서대로 읽으면 10초 안에 파악됩니다.\n\n① 등급 배지 (A / B / C / D)\n패널 상단에 표시됩니다. 이것 하나로 '지금 이 종목의 파동 상태'를 먼저 파악합니다.\n\n② 타임프레임별 막대 훑기\n월봉 → 주봉 → 일봉 순서로 방향 화살표를 확인합니다.\n  ↑ ↑ ↑  →  모두 상승 (A등급 전형)\n  ↑ ↑ ↓  →  큰 흐름 상승, 단기 조정 중 (B등급 진입 구간)\n  ↑ ↓ ↑  →  혼재 (C등급, 관망)\n\n③ Regime Score 숫자 확인\n각 타임프레임의 숫자: +0.5 이상 → 강한 추세 / 0 근처 → 방향 불명확 / -0.5 이하 → 강한 하락\n\n④ 정렬도 · 확률\n정렬도 67% 이상 + 확률 65% 이상이면 신뢰도 높은 신호입니다.\n\n⑤ 장중액션\n매수 → 오늘 진입 검토 / 준비 → 내일 주시 / 대기 → 관망\n\n이 5단계를 익히면 대시보드에서 수백 개 종목 중 오늘 볼 종목을 빠르게 추릴 수 있습니다.",
          en: "Click a stock to open the analysis panel on the right. It looks complex at first, but reading in order takes under 10 seconds.\n\n① Grade Badge (A / B / C / D)\nShown at the top of the panel. Grasp the overall wave state from this single indicator first.\n\n② Scan the timeframe bars\nCheck the direction arrows from monthly → weekly → daily.\n  ↑ ↑ ↑  →  All rising (classic Grade A)\n  ↑ ↑ ↓  →  Big trend up, short-term pullback (Grade B entry zone)\n  ↑ ↓ ↑  →  Mixed signals (Grade C, wait-and-see)\n\n③ Check Regime Score numbers\nEach timeframe's number: above +0.5 → strong trend / near 0 → unclear / below -0.5 → strong decline\n\n④ Agreement · Probability\nAgreement ≥67% + Probability ≥65% = high-confidence signal.\n\n⑤ Intraday Action\nExecute Buy → consider entry today / Prepare → watch tomorrow / Wait → stay on sideline\n\nOnce you learn these 5 steps, you can quickly filter which stocks deserve attention today from hundreds in the dashboard.",
          ja: "銘柄をクリックすると右側に分析パネルが開きます。最初は複雑に見えますが、順番通りに読むと10秒以内に把握できます。\n\n① グレードバッジ（A / B / C / D）\nパネル上部に表示されます。まずこれ一つでこの銘柄の波動状態を把握します。\n\n② タイムフレームバーをスキャン\n月足→週足→日足の順に方向矢印を確認します。\n  ↑ ↑ ↑  →  全て上昇（Aグレードの典型）\n  ↑ ↑ ↓  →  大きな流れ上昇、短期調整中（Bグレードのエントリーゾーン）\n  ↑ ↓ ↑  →  混在（Cグレード、様子見）\n\n③ Regime Score数値確認\n+0.5以上 → 強いトレンド / 0付近 → 方向不明 / -0.5以下 → 強い下落\n\n④ 整列度・確率\n整列度67%以上 + 確率65%以上 = 信頼性の高いシグナル\n\n⑤ 場中アクション\n買い → 本日エントリー検討 / 準備 → 明日注目 / 待機 → 観望",
        },
      },
    ],
  },
  "2": {
    title: { ko: "L2. 추세 읽기", en: "L2. Reading Trends", ja: "L2. トレンドの読み方" },
    sections: [
      {
        heading: { ko: "Regime Score란?", en: "What is Regime Score?", ja: "Regime Scoreとは？" },
        body: {
          ko: "Regime Score는 WaveReader의 핵심 지표로, 현재 시장이 상승(bull) / 하락(bear) / 횡보(neutral) 중 어떤 국면(regime)에 있는지를 -1에서 +1 사이의 숫자로 표현합니다.\n\n계산 방식:\n• EMA(지수이동평균) 기울기: 50일 EMA가 올라가는 중인지 내려가는 중인지 (가중치 60%)\n• 가격 vs EMA 위치: 현재 가격이 EMA 위에 있는지 아래에 있는지 (가중치 40%)\n\n이 두 요소를 결합하면 '추세의 방향'과 '추세에 대한 현재 위치'를 동시에 파악할 수 있습니다.",
          en: "Regime Score is WaveReader's core indicator — it expresses which market regime (bull / bear / neutral) the market is currently in, as a number between -1 and +1.\n\nHow it's calculated:\n• EMA slope: Is the 50-day EMA pointing up or down? (weight 60%)\n• Price vs EMA position: Is the current price above or below the EMA? (weight 40%)\n\nCombining these two factors lets you understand both the 'direction of the trend' and 'current position relative to the trend' simultaneously.",
          ja: "Regime ScoreはWaveReaderのコア指標で、現在の市場が上昇（bull）/下落（bear）/横ばい（neutral）のどの局面にあるかを-1から+1の数値で表します。\n\n計算方法：\n• EMA（指数移動平均）の傾き: 50日EMAが上昇中か下落中か（重み60%）\n• 価格対EMAの位置: 現在価格がEMAの上か下か（重み40%）\n\nこの2要素を組み合わせることで、「トレンドの方向」と「トレンドに対する現在位置」を同時に把握できます。",
        },
      },
      {
        heading: { ko: "상승 / 하락 / 횡보 판단", en: "Bull / Bear / Neutral Judgment", ja: "上昇 / 下落 / 横ばいの判断" },
        body: {
          ko: "Regime Score에 따른 시장 국면 판단:\n\n• +0.5 이상: 강한 상승 추세. EMA가 가파르게 상승하고 가격이 EMA 위에 있음.\n• +0.1 ~ +0.5: 약한 상승. 추세는 있으나 강하지 않음.\n• -0.1 ~ +0.1: 횡보 구간. 방향성 없이 등락을 반복.\n• -0.5 ~ -0.1: 약한 하락. 하락 추세 시작 또는 하락 둔화.\n• -0.5 이하: 강한 하락 추세. 매수 진입은 위험.\n\n실전 팁: 월봉 Regime Score가 +0.3 이상이면 '큰 물결'이 밀어주는 상태이므로, 일봉에서 일시적 하락(bear)이 나와도 반등 가능성이 높습니다.",
          en: "Market regime judgment by Regime Score:\n\n• +0.5 or above: Strong uptrend. EMA steeply rising, price above EMA.\n• +0.1 ~ +0.5: Weak uptrend. Trending but not strongly.\n• -0.1 ~ +0.1: Sideways range. Oscillating without direction.\n• -0.5 ~ -0.1: Weak downtrend. Beginning of decline or slowing decline.\n• -0.5 or below: Strong downtrend. Buying is risky.\n\nPractical tip: If the monthly Regime Score is +0.3 or above, the 'big wave' is pushing — so even if the daily shows a temporary bear signal, rebound probability is high.",
          ja: "Regime Scoreによる相場局面の判断：\n\n• +0.5以上：強い上昇トレンド。EMAが急上昇し、価格がEMAの上にある。\n• +0.1〜+0.5：弱い上昇。トレンドはあるが強くない。\n• -0.1〜+0.1：横ばい区間。方向感なく上下を繰り返す。\n• -0.5〜-0.1：弱い下落。下落トレンドの始まりまたは下落鈍化。\n• -0.5以下：強い下落トレンド。買いエントリーは危険。\n\n実践的ヒント：月足のRegime Scoreが+0.3以上なら「大波」が後押ししている状態なので、日足で一時的な下落（bear）が出ても反発可能性が高い。",
        },
      },
      {
        heading: { ko: "EMA 기반 추세 분석", en: "EMA-based Trend Analysis", ja: "EMAベースのトレンド分析" },
        body: {
          ko: "EMA(Exponential Moving Average)는 최근 가격에 더 높은 가중치를 부여하는 이동평균입니다.\n\nWaveReader에서 사용하는 EMA 전략:\n\n1. EMA 기울기 관찰: EMA가 위를 향하면 상승 추세, 아래를 향하면 하락 추세\n2. 가격-EMA 교차: 가격이 EMA를 상향 돌파하면 매수 신호의 시작\n3. 여러 EMA 비교: 단기 EMA가 장기 EMA 위에 있으면 상승 정렬(골든크로스)\n\n주의사항: EMA 단독으로는 '후행 지표'입니다. WaveReader는 여러 타임프레임의 EMA를 동시에 분析하여 이 한계를 보완합니다.",
          en: "EMA (Exponential Moving Average) is a moving average that assigns higher weight to recent prices.\n\nEMA strategy used in WaveReader:\n\n1. EMA slope observation: EMA pointing up = uptrend, pointing down = downtrend\n2. Price-EMA crossover: Price crossing above EMA = start of a buy signal\n3. Multiple EMA comparison: Short-term EMA above long-term EMA = bullish alignment (golden cross)\n\nNote: EMA alone is a 'lagging indicator.' WaveReader analyzes EMAs across multiple timeframes simultaneously to compensate for this limitation.",
          ja: "EMA（指数移動平均）は最近の価格により高い重みを付ける移動平均です。\n\nWaveReaderで使用するEMA戦略：\n\n1. EMAの傾き観察：EMAが上向きなら上昇トレンド、下向きなら下落トレンド\n2. 価格-EMAのクロス：価格がEMAを上抜けすると買いシグナルの始まり\n3. 複数EMAの比較：短期EMAが長期EMAの上にあれば上昇整列（ゴールデンクロス）\n\n注意点：EMA単独では「遅行指標」です。WaveReaderは複数タイムフレームのEMAを同時分析してこの限界を補完します。",
        },
      },
      {
        heading: {
          ko: "실전 패턴 3가지 — 숫자로 배우기",
          en: "3 Practical Patterns — Learning by Numbers",
          ja: "実践パターン3つ — 数字で学ぶ",
        },
        body: {
          ko: "추상적인 개념보다 실제 숫자를 보면서 배우는 게 훨씬 빠릅니다.\n\n━━ 패턴 1: A등급 완전정렬 (추세 유지 구간) ━━\n월봉 +0.81 ↑  /  주봉 +0.67 ↑  /  일봉 +0.54 ↑\n등급 A  ·  정렬도 100%  ·  확률 78%\n→ 해석: 모든 타임프레임이 같은 방향입니다. 추세 신뢰도는 최고이지만 이미 충분히 오른 구간일 수 있습니다. 신규 진입보다 보유 중이라면 유지 판단에 활용합니다.\n\n━━ 패턴 2: B등급 조정 진입 (가장 좋은 진입 구간) ━━\n월봉 +0.74 ↑  /  주봉 +0.52 ↑  /  일봉 -0.31 ↓\n등급 B  ·  정렬도 67%  ·  확률 71%  ·  장중액션: 준비\n→ 해석: 큰 흐름(월봉·주봉)은 상승 중인데 일봉이 잠시 조정을 받고 있습니다. 마치 밀려오는 파도 위에서 잠깐 낮아진 구간을 잡는 것과 같습니다. 실전에서 가장 자주 활용되는 진입 패턴입니다. 장중액션이 '준비→매수'로 바뀌는 순간이 진입 타이밍입니다.\n\n━━ 패턴 3: C등급 혼재 신호 (관망 구간) ━━\n월봉 +0.18 →  /  주봉 -0.22 ↓  /  일봉 +0.43 ↑\n등급 C  ·  정렬도 33%  ·  확률 54%\n→ 해석: 타임프레임마다 방향이 다릅니다. 어느 쪽으로 추세가 결정될지 모르는 상태입니다. 이런 종목은 매수 후 방향이 반대로 결정되면 손실로 이어집니다. 방향이 결정되어 등급이 B 이상으로 올라오는 것을 확인하고 진입하는 것이 안전합니다.\n\n핵심 원칙: 초보자는 패턴 2(B등급 + 큰 타임프레임 bull + 장중액션 매수/준비)만 찾아도 충분합니다.",
          en: "Learning from real numbers is much faster than abstract concepts.\n\n━━ Pattern 1: Grade A Full Alignment (trend-continuation zone) ━━\nMonthly +0.81 ↑  /  Weekly +0.67 ↑  /  Daily +0.54 ↑\nGrade A  ·  Alignment 100%  ·  Probability 78%\n→ Interpretation: All timeframes agree. Trend reliability is highest, but the stock may have already run significantly. Better for holding decisions than new entries.\n\n━━ Pattern 2: Grade B Pullback Entry (best entry zone) ━━\nMonthly +0.74 ↑  /  Weekly +0.52 ↑  /  Daily -0.31 ↓\nGrade B  ·  Alignment 67%  ·  Probability 71%  ·  Intraday: Prepare\n→ Interpretation: The big trend (monthly/weekly) is rising while the daily is briefly pulling back. Like catching a dip on a rising tide. This is the most commonly used entry pattern in practice. The moment Intraday Action changes from 'Prepare → Execute Buy' is the entry signal.\n\n━━ Pattern 3: Grade C Mixed Signals (wait-and-see zone) ━━\nMonthly +0.18 →  /  Weekly -0.22 ↓  /  Daily +0.43 ↑\nGrade C  ·  Alignment 33%  ·  Probability 54%\n→ Interpretation: Each timeframe points differently — unclear which direction will win. Entering here risks the trend resolving against you. Wait for Grade B or above before entering.\n\nCore rule: Beginners only need to look for Pattern 2 (Grade B + higher timeframes bull + Intraday = Prepare/Execute Buy).",
          ja: "抽象的な概念より実際の数字で学ぶ方がはるかに速いです。\n\n━━ パターン1：Aグレード完全整列（トレンド継続ゾーン）━━\n月足+0.81↑ / 週足+0.67↑ / 日足+0.54↑\nAグレード・整列度100%・確率78%\n→ 解釈：すべてのタイムフレームが一致。信頼性は最高ですが、すでに十分上昇した後の可能性があります。新規エントリーより保有継続判断に活用。\n\n━━ パターン2：Bグレード調整エントリー（最も良いエントリーゾーン）━━\n月足+0.74↑ / 週足+0.52↑ / 日足-0.31↓\nBグレード・整列度67%・確率71%・場中アクション：準備\n→ 解釈：大きなトレンド（月足・週足）は上昇中で日足が一時調整しています。実践で最もよく使われるエントリーパターン。\n\n━━ パターン3：Cグレード混在シグナル（様子見ゾーン）━━\n月足+0.18→ / 週足-0.22↓ / 日足+0.43↑\nCグレード・整列度33%・確率54%\n→ 解釈：各タイムフレームの方向がバラバラ。方向が決まるまで待つのが安全です。",
        },
      },
    ],
  },
  "3": {
    title: { ko: "L3. 파동분석 필터 사용법", en: "L3. Wave Analysis Filters", ja: "L3. 波動分析フィルターの使い方" },
    sections: [
      {
        heading: { ko: "등급 · 방향 · 정렬도 필터", en: "Grade · Direction · Alignment Filters", ja: "グレード・方向・整列度フィルター" },
        body: {
          ko: "파동분석 대시보드 상단에는 종목을 추리는 세 가지 핵심 필터가 있습니다.\n\n▸ 등급 (A / B / C / D)\n월봉·주봉·일봉의 정렬 일치도(agreement_ratio)와 반등 확률(tb_probability)을 결합한 점수입니다.\n• A등급: 모든 타임프레임이 같은 방향으로 정렬된 상태. 추세 신뢰도는 가장 높지만, 이미 상승이 충분히 진행된 '과열 구간'일 수 있습니다. A등급을 '지금 당장 최적 진입'으로 해석하지 마세요.\n• B등급: 큰 타임프레임(월봉·주봉)은 상승이나 일봉이 아직 역행 중인 상태. 큰 흐름 안에서 조정이 마무리되는 구간으로, 실전에서 진입 타이밍으로 자주 활용됩니다.\n• C등급: 방향이 혼재. 추세가 결정될 때까지 관망하거나 단기 대응에 활용.\n• D등급: 하락 파동이 진행 중인 상태. 역발상 관점에서 저점 탐색 전략에 활용할 수 있습니다.\n\n▸ 방향 (bull / bear / neutral)\n종목의 전반적인 파동 방향입니다. bull은 상승 추세, bear는 하락 추세, neutral은 방향이 불명확한 횡보입니다.\n\n▸ 정렬도 슬라이더 (0 ~ 100%)\n여러 타임프레임이 같은 방향을 가리키는 비율입니다. 67% 이상이면 월봉·주봉·일봉 중 최소 2개가 일치, 100%는 세 개 모두 일치한 상태입니다.\n\n핵심 원칙: A등급은 '추세가 강하게 진행 중'임을 의미하지, '지금이 최적 진입 시점'을 보장하지 않습니다. 월봉·주봉이 bull인 상황에서 일봉이 잠시 역행해 B등급이 된 구간이 오히려 유리한 진입 타이밍인 경우가 많습니다.",
          en: "The top of the wave analysis dashboard has three key filters to narrow down stocks.\n\n▸ Grade (A / B / C / D)\nA score combining timeframe agreement ratio and bounce probability (tb_probability).\n• Grade A: All timeframes aligned in the same direction. Trend reliability is highest, but this often means the move is already well underway — a potentially overheated zone. Don't interpret Grade A as 'optimal entry right now.'\n• Grade B: Higher timeframes (monthly/weekly) are bullish but the daily is still counter-trending. This is a pullback within a larger uptrend finishing its correction — often the most actionable entry timing in practice.\n• Grade C: Mixed signals across timeframes. Watch-and-wait or short-term only until a direction is confirmed.\n• Grade D: Downtrend in progress. Contrarian strategies may find potential reversal setups from depressed levels.\n\n▸ Direction (bull / bear / neutral)\nThe overall wave direction of the stock. Bull = uptrend, bear = downtrend, neutral = unclear sideways.\n\n▸ Alignment Slider (0 ~ 100%)\nThe percentage of timeframes pointing in the same direction. 67% or above means at least 2 of monthly/weekly/daily agree; 100% means all three agree.\n\nKey principle: Grade A means 'the trend is strongly in motion' — not 'now is the optimal entry point.' When monthly and weekly are bull but the daily briefly counter-trends to Grade B, that pullback is often the more favorable entry timing.",
          ja: "波動分析ダッシュボード上部には銘柄を絞り込む3つの重要フィルターがあります。\n\n▸ グレード（A / B / C / D）\nタイムフレームの整列一致度（agreement_ratio）と反発確率（tb_probability）を組み合わせたスコアです。\n• Aグレード：すべてのタイムフレームが同じ方向に整列した状態。トレンドの信頼性は最も高いですが、すでに上昇が十分に進んだ「過熱ゾーン」である可能性があります。Aグレードを「今すぐ最適なエントリー」と解釈しないでください。\n• Bグレード：大きなタイムフレーム（月足・週足）は上昇だが、日足はまだ逆行中の状態。大きなトレンドの中で調整が終わりつつあるゾーンで、実践のエントリータイミングとしてよく活用されます。\n• Cグレード：方向が混在。方向が確定するまで様子見、または短期対応に活用。\n• Dグレード：下落波動が進行中の状態。逆張りの観点から十分に下げた水準での底値探索戦略に活用できます。\n\n▸ 方向（bull / bear / neutral）\n銘柄全体の波動方向です。bullは上昇トレンド、bearは下落トレンド、neutralは方向が不明確な横ばいです。\n\n▸ 整列度スライダー（0〜100%）\n複数のタイムフレームが同じ方向を示す割合です。67%以上なら月足・週足・日足のうち最低2つが一致、100%はすべて一致した状態です。\n\n重要原則：Aグレードは「トレンドが強く進行中」を意味し、「今が最適なエントリーポイント」を保証するものではありません。月足・週足がbullの状況で日足が一時的に逆行してBグレードになっているゾーンが、むしろ有利なエントリータイミングになることが多いです。",
        },
      },
      {
        heading: { ko: "신호강도 · 장중액션 필터", en: "Signal Strength · Intraday Action Filters", ja: "シグナル強度・場中アクションフィルター" },
        body: {
          ko: "▸ 신호강도 (강 / 중 / 약)\n파동 패턴의 반등 강도를 나타냅니다.\n• 강(strong): 여러 조건이 동시에 충족되는 고확률 반등 구간\n• 중(moderate): 일부 조건 충족, 추세 확인 후 진입 권장\n• 약(weak): 초기 신호 단계, 분할 매수나 소량 진입에 적합\n\n▸ 장중액션 (매수 / 준비 / 대기 / 매도)\n실시간으로 계산된 당일 권장 행동입니다.\n• 매수(execute_buy): 현재 진입 조건이 충족된 상태\n• 준비(prepare): 조건에 근접, 주문 준비 권장\n• 대기(wait): 아직 조건 미달, 관망 유지\n• 매도(execute_sell): 목표가 도달 또는 파동 이탈 신호\n\n실전 팁: '장중액션 = 매수'인 종목만 필터링하면 오늘 당장 진입을 검토할 후보를 즉시 추릴 수 있습니다.",
          en: "▸ Signal Strength (strong / moderate / weak)\nRepresents the bounce intensity of the wave pattern.\n• Strong: Multiple conditions met simultaneously — high-probability bounce zone\n• Moderate: Some conditions met — confirm trend before entering\n• Weak: Early signal stage — suitable for scaled or small entry\n\n▸ Intraday Action (execute_buy / prepare / wait / execute_sell)\nReal-time recommended action for the day.\n• Execute Buy: Entry conditions are currently met\n• Prepare: Close to conditions — prepare your order\n• Wait: Conditions not yet met — stay on the sideline\n• Execute Sell: Target reached or wave breakout signal\n\nPractical tip: Filtering for 'Intraday Action = execute_buy' instantly surfaces stocks worth considering for entry today.",
          ja: "▸ シグナル強度（強 / 中 / 弱）\n波動パターンの反発強度を表します。\n• 強（strong）：複数の条件が同時に満たされた高確率の反発ゾーン\n• 中（moderate）：一部の条件を満たす — トレンド確認後にエントリー推奨\n• 弱（weak）：初期シグナル段階 — 分割購入や少量エントリーに適している\n\n▸ 場中アクション（買い / 準備 / 待機 / 売り）\nリアルタイムで計算された当日の推奨行動です。\n• 買い（execute_buy）：現在エントリー条件が満たされている状態\n• 準備（prepare）：条件に近づいている — 注文準備を推奨\n• 待機（wait）：まだ条件未達 — 観望を維持\n• 売り（execute_sell）：目標価格到達または波動離脱シグナル\n\n実践的ヒント：「場中アクション = 買い」の銘柄だけフィルタリングすると、今日すぐにエントリーを検討すべき候補を即座に抽出できます。",
        },
      },
      {
        heading: { ko: "프리셋 4종 활용법", en: "4 Built-in Presets", ja: "プリセット4種の活用法" },
        body: {
          ko: "프리셋은 자주 쓰는 필터 조합을 한 번에 적용하는 단축키입니다. 대시보드 상단에서 선택할 수 있습니다.\n\n① 상승 조건 충족\n조건: A/B등급 + bull + 정렬도 67%↑\n쓰임새: 기본 매수 후보 스크리닝. 가장 많이 사용되는 조합.\n\n② 강한 조건 감지\n조건: A/B/C등급 + bull + 장중액션 매수\n쓰임새: 오늘 당일 진입 가능한 종목 탐색. 신호 발생 즉시 확인.\n\n③ 고정렬 조건\n조건: A등급 + bull + 정렬도 100%\n쓰임새: 모든 타임프레임이 일치하는 최고 신뢰도 종목만 선별. 결정이 어려울 때 기준으로 삼기 좋음.\n\n④ 반등 조건 후보\n조건: A/B등급 + bear 방향\n쓰임새: 하락 추세 중인 종목에서 반등 신호가 나온 것을 탐색. 역추세 단기 매매 전략에 활용.",
          en: "Presets are shortcuts that apply frequently used filter combinations in one click. Select them at the top of the dashboard.\n\n① Uptrend Conditions Met\nConditions: A/B grade + bull + alignment ≥67%\nUse case: Standard buy candidate screening. The most commonly used combination.\n\n② Strong Signal Detected\nConditions: A/B/C grade + bull + intraday action = execute_buy\nUse case: Finding stocks with entry conditions met today. Check immediately when the signal fires.\n\n③ High Alignment\nConditions: A grade + bull + alignment 100%\nUse case: Selects only stocks where all timeframes agree — highest confidence. Good reference when decisions are difficult.\n\n④ Bounce Candidates\nConditions: A/B grade + bear direction\nUse case: Finds bounce signals within downtrending stocks. For counter-trend short-term trading strategies.",
          ja: "プリセットはよく使うフィルターの組み合わせをワンクリックで適用するショートカットです。ダッシュボード上部から選択できます。\n\n① 上昇条件充足\n条件：A/Bグレード + bull + 整列度67%↑\n使い方：基本的な買い候補スクリーニング。最もよく使われる組み合わせ。\n\n② 強いシグナル検出\n条件：A/B/Cグレード + bull + 場中アクション = 買い\n使い方：本日エントリー可能な銘柄の探索。シグナル発生直後に確認。\n\n③ 高整列条件\n条件：Aグレード + bull + 整列度100%\n使い方：すべてのタイムフレームが一致する最高信頼度銘柄のみを選別。判断が難しい時の基準として活用。\n\n④ 反発候補\n条件：A/Bグレード + bear方向\n使い方：下落トレンド中の銘柄で反発シグナルが出たものを探索。逆張り短期売買戦略に活用。",
        },
      },
      {
        heading: {
          ko: "오늘 어떻게 쓸까? — 실전 3단계 루틴",
          en: "How to Use It Today — 3-Step Daily Routine",
          ja: "今日どう使うか？ — 実践3ステップルーティン",
        },
        body: {
          ko: "아카데미 내용을 읽었더라도 '그래서 오늘 뭘 해야 하나'가 막막할 수 있습니다. 매일 아침 3단계 루틴을 소개합니다.\n\n━━ STEP 1: 오늘의 진입 후보 추리기 (5분) ━━\n프리셋 '강한 조건 감지' 클릭\n  조건: A/B/C등급 + bull + 장중액션 매수\n→ 나오는 종목들을 훑어보며 이름을 기억해 둡니다.\n  정렬도 67% 이상 종목만 추리면 더 좋습니다.\n\n━━ STEP 2: 각 후보 분석 패널 확인 (5분) ━━\n후보 종목을 클릭해 분석 패널을 봅니다.\n이것만 확인하세요:\n  ① 월봉·주봉이 ↑ (bull)인가?\n  ② 일봉이 잠시 ↓ 또는 →인가? (B등급 조정 확인)\n  ③ 확률이 65% 이상인가?\n→ 세 가지 모두 해당하면 오늘의 최우선 후보입니다.\n\n━━ STEP 3: 내일을 위한 관찰 목록 (2분) ━━\n프리셋 '상승 조건 충족'으로 전환 후,\n장중액션이 '준비'인 종목을 별도 메모합니다.\n→ 이 종목들은 오늘은 아직이지만 내일·모레 매수 신호가 발생할 가능성이 있습니다.\n\n주의사항: 종목이 너무 많이 나오면 '시장' 필터로 KOSPI, KOSDAQ, US 등 관심 시장을 먼저 좁히세요. 처음에는 한 시장씩 집중하는 게 효과적입니다.\n\n흔한 실수: A등급이라서, 또는 확률이 높아서 무조건 매수. 반드시 장중액션 '매수' 또는 '준비'인지 확인 후 진입을 검토하세요.",
          en: "Even after reading the academy content, 'so what do I actually do today?' can feel unclear. Here's a 3-step morning routine.\n\n━━ STEP 1: Filter today's entry candidates (5 min) ━━\nClick preset 'Strong Signal Detected'\n  Conditions: A/B/C grade + bull + Intraday = Execute Buy\n→ Skim the results and note the names.\n  Prefer stocks with alignment ≥67%.\n\n━━ STEP 2: Check the analysis panel for each candidate (5 min) ━━\nClick a candidate to open its analysis panel.\nCheck only these three things:\n  ① Is monthly + weekly ↑ (bull)?\n  ② Is the daily briefly ↓ or → (Grade B pullback)?\n  ③ Is probability ≥65%?\n→ All three = top priority candidate for today.\n\n━━ STEP 3: Build your watch list for tomorrow (2 min) ━━\nSwitch to preset 'Uptrend Conditions Met' and\nnote down stocks with Intraday Action = 'Prepare'.\n→ These aren't ready today but may generate a buy signal tomorrow or the day after.\n\nNote: If too many stocks appear, use the 'Market' filter to narrow down to KOSPI, KOSDAQ, or US first. Focus on one market at a time when starting out.\n\nCommon mistake: Buying just because Grade A or probability is high. Always confirm Intraday Action is 'Execute Buy' or 'Prepare' before considering entry.",
          ja: "アカデミーを読んでも「では今日何をすべきか」が不明確なことがあります。毎朝の3ステップルーティンをご紹介します。\n\n━━ STEP 1：本日のエントリー候補を絞る（5分）━━\nプリセット「強いシグナル検出」をクリック\n  条件：A/B/Cグレード + bull + 場中アクション = 買い\n→ 表示された銘柄を眺めて名前を覚えます。整列度67%以上の銘柄を優先。\n\n━━ STEP 2：各候補の分析パネルを確認（5分）━━\n候補銘柄をクリックして分析パネルを見ます。\nこれだけ確認：\n  ① 月足・週足が↑（bull）か？\n  ② 日足が一時的に↓または→か？（B調整確認）\n  ③ 確率が65%以上か？\n→ 3つすべて該当すれば本日最優先候補です。\n\n━━ STEP 3：明日のウォッチリスト作成（2分）━━\nプリセット「上昇条件充足」に切り替え、\n場中アクションが「準備」の銘柄をメモします。\n→ 今日はまだですが、明日・明後日に買いシグナルが発生する可能性があります。",
        },
      },
    ],
  },
  "4": {
    title: { ko: "L4. 기업분석 필터 사용법", en: "L4. Fundamentals Filters", ja: "L4. 企業分析フィルターの使い方" },
    sections: [
      {
        heading: { ko: "5대 재무 지표 필터", en: "5 Key Fundamental Filters", ja: "5大財務指標フィルター" },
        body: {
          ko: "기업분석 페이지에서는 5가지 핵심 재무 지표로 종목을 필터링할 수 있습니다.\n\n▸ PER (주가수익비율, 이하 기준)\n주가 ÷ 주당순이익. 낮을수록 '이익 대비 싸게 거래'되는 종목입니다. 국내는 10 이하, 미국은 18 이하가 저PER 기준으로 사용됩니다. 단, PER이 너무 낮으면 실적 악화 우려도 있으니 다른 지표와 함께 확인하세요.\n\n▸ PBR (주가순자산비율, 이하 기준)\n주가 ÷ 주당순자산. 1 미만이면 청산 가치보다 싸게 거래되는 자산주입니다. 국내 0.7, 미국 2.0이 기준으로 자주 사용됩니다.\n\n▸ ROE (자기자본이익률, 이상 기준)\n순이익 ÷ 자기자본. 경영 효율성 지표로 15% 이상이면 우량주로 분류됩니다. 높을수록 주주 자본을 효율적으로 운용하는 기업입니다.\n\n▸ 배당수익률 (이상 기준)\n연간 배당금 ÷ 주가. 3% 이상이면 고배당주로 분류됩니다. 예금 금리와 비교해 배당 매력을 평가하는 데 유용합니다.\n\n▸ 부채비율 (이하 기준)\n총부채 ÷ 자기자본. 낮을수록 재무 안정성이 높습니다. 50% 이하면 매우 안정적, 100% 이상이면 레버리지 리스크를 고려해야 합니다.",
          en: "The fundamentals page lets you filter stocks using five key financial indicators.\n\n▸ PER (Price-to-Earnings, max)\nStock price ÷ earnings per share. Lower = trading cheaply relative to earnings. Under 10 for Korean markets, under 18 for the US are common low-PER thresholds. Note: extremely low PER can signal deteriorating earnings — check other indicators too.\n\n▸ PBR (Price-to-Book, max)\nStock price ÷ book value per share. Below 1.0 means trading below liquidation value. 0.7 for Korean markets and 2.0 for the US are common thresholds.\n\n▸ ROE (Return on Equity, min)\nNet income ÷ equity. A management efficiency indicator — 15% or above is generally classified as a quality stock. Higher = more efficient use of shareholder capital.\n\n▸ Dividend Yield (min)\nAnnual dividend ÷ stock price. 3% or above is classified as a high-dividend stock. Useful for comparing dividend attractiveness against deposit interest rates.\n\n▸ Debt Ratio (max)\nTotal debt ÷ equity. Lower = stronger financial stability. Under 50% is very stable; above 100% warrants consideration of leverage risk.",
          ja: "企業分析ページでは5つの主要財務指標で銘柄をフィルタリングできます。\n\n▸ PER（株価収益率、以下基準）\n株価÷1株当たり利益。低いほど「利益対比で安く取引」されている銘柄です。国内は10以下、米国は18以下が低PERの基準として使われます。ただしPERが低すぎると業績悪化の懸念もあるため、他の指標と合わせて確認してください。\n\n▸ PBR（株価純資産倍率、以下基準）\n株価÷1株当たり純資産。1未満なら清算価値より安く取引されている資産株です。国内0.7、米国2.0が基準としてよく使われます。\n\n▸ ROE（自己資本利益率、以上基準）\n純利益÷自己資本。経営効率の指標で15%以上なら優良株と分類されます。高いほど株主資本を効率的に運用している企業です。\n\n▸ 配当利回り（以上基準）\n年間配当金÷株価。3%以上なら高配当株と分類されます。預金金利と比較して配当の魅力を評価するのに役立ちます。\n\n▸ 負債比率（以下基準）\n総負債÷自己資本。低いほど財務安定性が高くなります。50%以下は非常に安定的、100%以上はレバレッジリスクを考慮する必要があります。",
        },
      },
      {
        heading: { ko: "10개 프리셋 해설", en: "10 Preset Explanations", ja: "10種プリセット解説" },
        body: {
          ko: "기업분석 페이지에는 10개의 프리셋이 준비되어 있습니다. 투자 스타일에 맞게 선택하세요.\n\n① 저PER 가치주 — PER 10↓ + PBR 1.5↓\n이익 대비 저평가된 종목. 가치투자의 가장 기본적인 스크리닝.\n\n② 저PBR 자산주 — PBR 0.7↓\n자산 대비 극단적으로 저평가. 청산 가치 이하 매수 기회.\n\n③ 고배당주 — 배당수익률 3%↑\n안정적인 배당 수입을 원하는 장기 투자자에게 적합.\n\n④ 고ROE 우량주 — ROE 15%↑ + PER 20↓\n수익성이 높으면서 합리적인 가격에 거래되는 종목.\n\n⑤ 재무안정 — 부채비율 50%↓ + 유동비율 150%↑\n재무 건전성 최우선. 경기 침체에도 생존 가능성이 높은 종목.\n\n⑥ 수익성 괴물 — ROE 20%↑ + 영업이익률 15%↑\n수익성이 극도로 높은 기업. 해자(moat)를 보유한 종목에서 자주 발견됨.\n\n⑦ 대형 우량주 — 시총 10조↑ + ROE 10%↑ + 부채 100%↓\n안정성과 수익성을 동시에 갖춘 대형주. 포트폴리오 핵심 자산 후보.\n\n⑧ 턴어라운드 — ROE 0~5% + 저PBR\n실적 회복 초기 단계 기업. 리스크가 있지만 상승 여력이 큰 역발상 전략.\n\n⑨ 배당+성장 — 배당 2%↑ + ROE 12%↑ + PER 15↓\n배당과 성장성을 동시에 갖춘 종목. 장기 복리 수익을 노리는 전략.\n\n⑩ 소형 가치주 — 시총 5천억↓ + PER 8↓ + PBR 0.6↓\n대형 기관이 편입하기 어려운 소형주 중 극단적 저평가 종목 탐색.",
          en: "The fundamentals page offers 10 presets. Choose one that matches your investment style.\n\n① Low PER Value — PER ≤10 + PBR ≤1.5\nUndervalued relative to earnings. The most basic value investing screen.\n\n② Low PBR Asset — PBR ≤0.7\nExtremely undervalued relative to assets. Buying at below liquidation value.\n\n③ High Dividend — Dividend yield ≥3%\nSuitable for long-term investors seeking stable dividend income.\n\n④ High ROE Quality — ROE ≥15% + PER ≤20\nHighly profitable stocks trading at a reasonable price.\n\n⑤ Financial Stability — Debt ≤50% + Current ratio ≥150%\nFinancial health first. High likelihood of surviving even a recession.\n\n⑥ Profitability Monster — ROE ≥20% + Operating margin ≥15%\nExtremely high profitability. Often found in stocks with a strong moat.\n\n⑦ Large Cap Quality — Market cap ≥10T KRW + ROE ≥10% + Debt ≤100%\nLarge-cap stocks with both stability and profitability. Core portfolio asset candidates.\n\n⑧ Turnaround — ROE 0~5% + low PBR\nEarly-stage earnings recovery companies. Contrarian strategy with risk but high upside potential.\n\n⑨ Dividend + Growth — Dividend ≥2% + ROE ≥12% + PER ≤15\nStocks with both dividends and growth. Strategy targeting long-term compound returns.\n\n⑩ Small Cap Value — Market cap <500B KRW + PER ≤8 + PBR ≤0.6\nSearches for extremely undervalued small caps that large institutions can't easily hold.",
          ja: "企業分析ページには10種のプリセットが用意されています。投資スタイルに合わせて選択してください。\n\n① 低PERバリュー株 — PER≤10 + PBR≤1.5\n利益対比で割安な銘柄。バリュー投資の最も基本的なスクリーニング。\n\n② 低PBR資産株 — PBR≤0.7\n資産対比で極端に割安。清算価値以下での購入機会。\n\n③ 高配当株 — 配当利回り≥3%\n安定した配当収入を求める長期投資家に適している。\n\n④ 高ROE優良株 — ROE≥15% + PER≤20\n収益性が高く合理的な価格で取引されている銘柄。\n\n⑤ 財務安定 — 負債比率≤50% + 流動比率≥150%\n財務健全性最優先。景気後退でも生存可能性が高い銘柄。\n\n⑥ 収益性モンスター — ROE≥20% + 営業利益率≥15%\n極めて高い収益性を持つ企業。強い堀（moat）を持つ銘柄によく見られる。\n\n⑦ 大型優良株 — 時価総額10兆↑ + ROE≥10% + 負債≤100%\n安定性と収益性を兼ね備えた大型株。ポートフォリオのコア資産候補。\n\n⑧ ターンアラウンド — ROE 0〜5% + 低PBR\n業績回復初期段階の企業。リスクはあるが上昇余地の大きい逆張り戦略。\n\n⑨ 配当+成長 — 配当≥2% + ROE≥12% + PER≤15\n配当と成長性を同時に持つ銘柄。長期複利リターンを狙う戦略。\n\n⑩ 小型バリュー株 — 時価総額5000億↓ + PER≤8 + PBR≤0.6\n大型機関が組み入れにくい小型株の中から極端に割安な銘柄を探索。",
        },
      },
      {
        heading: { ko: "시장별 기준치 차이", en: "Market-specific Thresholds", ja: "市場別基準値の違い" },
        body: {
          ko: "같은 PER 15라도 한국·미국·일본 주식에서 의미가 다릅니다. WaveReader의 기업분석 필터는 시장에 따라 기준치를 자동으로 조정합니다.\n\n지표별 시장 기준 비교:\n\n• PER (저PER 기준)\n  - 한국(KOSPI/KOSDAQ): 10 이하\n  - 미국(US): 18 이하 (성장주 프리미엄 반영)\n  - 일본(TSE): 13 이하 (한국보다 높고 미국보다 낮은 중간 수준)\n\n• PBR (저PBR 기준)\n  - 한국: 0.7 이하\n  - 미국: 2.0 이하 (브랜드·무형자산 가치 반영)\n  - 일본: 1.0 이하 (TSE가 PBR 1 미만 기업에 개선 압력을 가하는 시장 개혁 반영)\n\n• 고ROE 기준\n  - 한국/미국: ROE 15% 이상\n  - 일본: ROE 10% 이상 (일본 기업은 구조적으로 ROE가 낮은 경향이 있어 기준을 낮게 설정)\n\n• 시가총액\n  - 대형주: 한국 10조 원 / 미국 100억 달러 / 일본 1조 엔\n  - 소형주: 한국 5천억 원 미만 / 미국 20억 달러 미만 / 일본 500억 엔 미만\n\n• 턴어라운드 PBR 기준\n  - 한국: 0.8 이하 / 미국: 2.0 이하 / 일본: 1.2 이하\n\n• 배당+성장 PER 기준\n  - 한국: 15 이하 / 미국: 25 이하 / 일본: 18 이하\n\n실전 팁: '시장' 필터를 JP로 좁힌 뒤 프리셋을 적용하면 일본 시장에 맞는 기준치로 자동 스크리닝됩니다. 일본 주식은 배당수익률(3%)과 PBR(1.0) 기준이 투자 매력을 판단하는 핵심 지표입니다.",
          en: "A PER of 15 means different things for Korean, US, and Japanese stocks. WaveReader's fundamentals filters automatically adjust thresholds by market.\n\nMarket threshold comparison by indicator:\n\n• PER (Low PER threshold)\n  - Korea (KOSPI/KOSDAQ): ≤10\n  - US: ≤18 (reflecting growth premium)\n  - Japan (TSE): ≤13 (between Korea and US)\n\n• PBR (Low PBR threshold)\n  - Korea: ≤0.7\n  - US: ≤2.0 (reflecting brand and intangible asset value)\n  - Japan: ≤1.0 (reflecting TSE's market reform pressuring sub-1.0 PBR companies to improve)\n\n• High ROE threshold\n  - Korea / US: ≥15%\n  - Japan: ≥10% (Japanese companies structurally trend lower ROE, so a lower threshold applies)\n\n• Market Cap\n  - Large cap: Korea 10T KRW / US $10B / Japan ¥1T\n  - Small cap: Korea <500B KRW / US <$2B / Japan <¥50B\n\n• Turnaround PBR threshold\n  - Korea: ≤0.8 / US: ≤2.0 / Japan: ≤1.2\n\n• Dividend + Growth PER threshold\n  - Korea: ≤15 / US: ≤25 / Japan: ≤18\n\nPractical tip: Narrow the 'Market' filter to JP first, then apply a preset — Japan-specific thresholds apply automatically. For Japanese stocks, dividend yield (≥3%) and PBR (≤1.0) are the most important indicators of investment appeal.",
          ja: "同じPER15でも、韓国・米国・日本株では意味が異なります。WaveReaderの企業分析フィルターは市場に応じて基準値を自動調整します。\n\n指標別の市場基準比較：\n\n• PER（低PER基準）\n  - 韓国（KOSPI/KOSDAQ）：10以下\n  - 米国（US）：18以下（成長株プレミアムを反映）\n  - 日本（TSE）：13以下（韓国より高く米国より低い中間水準）\n\n• PBR（低PBR基準）\n  - 韓国：0.7以下\n  - 米国：2.0以下（ブランド・無形資産価値を反映）\n  - 日本：1.0以下（TSEがPBR1倍未満企業に改善圧力をかける市場改革を反映）\n\n• 高ROE基準\n  - 韓国/米国：15%以上\n  - 日本：10%以上（日本企業は構造的にROEが低い傾向があるため基準を低く設定）\n\n• 時価総額\n  - 大型株：韓国10兆ウォン / 米国100億ドル / 日本1兆円\n  - 小型株：韓国5000億ウォン未満 / 米国20億ドル未満 / 日本500億円未満\n\n• ターンアラウンドPBR基準\n  - 韓国：0.8以下 / 米国：2.0以下 / 日本：1.2以下\n\n• 配当+成長PER基準\n  - 韓国：15以下 / 米国：25以下 / 日本：18以下\n\n実践的ヒント：「市場」フィルターをJPに絞ってからプリセットを適用すると、日本市場に合った基準値で自動スクリーニングされます。日本株では配当利回り（≥3%）とPBR（≤1.0）が投資魅力を判断する最重要指標です。",
        },
      },
      {
        heading: {
          ko: "고PBR 기업, 거품인가 우량인가?",
          en: "High PBR: Bubble or Quality?",
          ja: "高PBR企業は割高か優良か？",
        },
        body: {
          ko: "기업분석 필터에서 PBR이 높은 종목이 걸러지는 경우가 많습니다. 그런데 Apple(PBR ~50), NVIDIA(PBR ~30), NAVER(PBR ~2~3)처럼 누가 봐도 좋은 기업도 PBR이 높습니다. 왜 그럴까요?\n\n━━ 고PBR의 4가지 원인 ━━\n\n① 무형자산이 많다\n장부(재무제표)에는 공장·토지·재고 같은 유형자산만 기록됩니다. 브랜드 가치, 특허, 기술력, 고객 충성도, 플랫폼 네트워크 효과는 회계상 자산에 잡히지 않습니다. Apple의 브랜드 가치는 수백조 원이지만 장부에 '0'입니다. 시장은 이 가치를 알기에 장부보다 훨씬 높은 가격을 지불합니다.\n\n② ROE가 높다 (가장 논리적인 이유)\n핵심 공식: PBR = PER × ROE\nROE가 높다는 것은 자기자본으로 많은 이익을 낸다는 뜻입니다. 이런 기업은 시장이 당연히 프리미엄을 지불합니다. ROE 30%인 기업이 PBR 5배라면, 매년 자기자본의 30%를 버는 능력에 5년치 프리미엄을 준 것입니다. 수익성이 근거가 있는 고PBR입니다.\n\n③ 성장 기대감\n현재 이익은 작지만 미래 폭발적 성장이 기대되는 기업에 시장이 선불로 프리미엄을 지불합니다. 신약 개발 중인 바이오, 초기 AI 플랫폼 기업 등이 해당됩니다.\n\n④ 자사주 매입 효과\n자사주를 매입하면 자기자본이 줄어 PBR이 올라갑니다. 좋은 주주환원 정책이지만 PBR을 인위적으로 높이는 부작용이 있습니다.\n\n━━ 고PBR을 보는 두 가지 눈 ━━\n\n• 고PBR + 고ROE (15%↑) → 수익성이 프리미엄의 근거. 정당한 고평가.\n• 고PBR + 저ROE (5%↓)  → 기대감만으로 높아진 가격. 거품 가능성.\n• 고PBR + 매출 고성장   → 성장 프리미엄. 성장이 지속되면 정당화됨.\n\n━━ WaveReader에서 고PBR 종목을 못 찾는 이유 ━━\n기업분석 스크리너는 저평가 종목 발굴에 최적화되어 있습니다. Apple, NVIDIA처럼 PBR이 높은 종목은 프리셋 필터에 걸리지 않는 게 정상입니다. 이런 종목은 '파동분석 대시보드'에서 추세와 등급으로 접근하는 것이 더 적합합니다.\n\n주의: PBR이 낮다고 반드시 저평가가 아닙니다. 실적이 나쁜 기업은 PBR이 낮아도 '가치 함정(Value Trap)'일 수 있습니다. PBR은 반드시 ROE, PER과 함께 해석하세요.",
          en: "Many high-quality stocks get filtered out because their PBR is high. Apple (~50x PBR), NVIDIA (~30x PBR), and many top companies all have high PBR. Why?\n\n━━ 4 Reasons for High PBR ━━\n\n① Rich in intangible assets\nFinancial statements only record tangible assets — factories, land, inventory. Brand value, patents, technology, customer loyalty, and platform network effects don't appear in the books. Apple's brand is worth hundreds of billions, but its book value shows '0' for that. The market pays a premium because it recognizes this invisible value.\n\n② High ROE (the most logical reason)\nKey formula: PBR = PER × ROE\nHigh ROE means generating large profits from a small equity base. The market naturally pays a premium for this ability. A company with 30% ROE at 5x PBR means the market is prepaying 5 years of premium for its capacity to earn 30% on equity annually. This is justified high PBR.\n\n③ Growth expectations\nThe market pays a premium upfront for companies with small current earnings but explosive future growth potential — early-stage biotech, AI platforms, etc.\n\n④ Share buyback effect\nBuybacks reduce equity, which mechanically raises PBR. A shareholder-friendly policy, but it inflates PBR as a side effect.\n\n━━ Two Ways to Read High PBR ━━\n\n• High PBR + High ROE (≥15%) → Profitability justifies the premium. Legitimately expensive.\n• High PBR + Low ROE (≤5%)  → Price driven by hope alone. Potential bubble.\n• High PBR + High revenue growth → Growth premium. Justified if growth continues.\n\n━━ Why You Won't Find High-PBR Stocks in WaveReader's Screener ━━\nThe fundamentals screener is optimized for finding undervalued stocks. It's normal for Apple, NVIDIA, and similar stocks not to appear in any preset. These stocks are better approached through the wave analysis dashboard — using trend and grade instead of valuation multiples.\n\nNote: Low PBR doesn't always mean undervalued. A poorly performing company with low PBR can be a 'value trap.' Always interpret PBR together with ROE and PER.",
          ja: "企業分析フィルターでPBRが高い銘柄が除外されることが多いです。しかし、Apple（PBR ~50倍）、NVIDIA（PBR ~30倍）のような誰もが認める優良企業もPBRが高い。なぜでしょうか？\n\n━━ 高PBRの4つの原因 ━━\n\n① 無形資産が多い\n財務諸表には有形資産（工場・土地・在庫）しか記録されません。ブランド価値、特許、技術力、顧客ロイヤルティ、プラットフォームのネットワーク効果は会計上の資産に計上されません。市場はこの見えない価値を認識しているため、帳簿価値を大きく上回る価格を支払います。\n\n② ROEが高い（最も論理的な理由）\n重要な公式：PBR = PER × ROE\nROEが高いということは、少ない自己資本で多くの利益を生み出すことを意味します。ROE30%の企業がPBR5倍なら、毎年自己資本の30%を稼ぐ能力に5年分のプレミアムを払ったことになります。収益性に根拠のある高PBRです。\n\n③ 成長期待\n現在の利益は小さくても将来の爆発的成長が期待される企業に市場が前払いでプレミアムを支払います。\n\n④ 自社株買いの効果\n自社株買いで自己資本が減るとPBRが上昇します。良い株主還元策ですが、PBRを人為的に高める副作用があります。\n\n━━ 高PBRの2つの見方 ━━\n• 高PBR + 高ROE（15%↑）→ 収益性がプレミアムの根拠。正当な割高。\n• 高PBR + 低ROE（5%↓）→ 期待感だけで高い価格。バブルの可能性。\n• 高PBR + 高成長 → 成長プレミアム。成長が続けば正当化される。\n\nWaveReaderの企業分析スクリーナーは割安株の発掘に最適化されています。Apple、NVIDIAのような高PBR銘柄はプリセットに引っかからないのが正常です。これらの銘柄は波動分析ダッシュボードでトレンドとグレードでアプローチするのが適切です。\n\n注意：PBRが低いからといって必ずしも割安ではありません。業績の悪い企業は低PBRでも「バリュートラップ」になり得ます。",
        },
      },
    ],
  },
  "5": {
    title: { ko: "L5. 펀더멘탈 지표 완전 해설", en: "L5. Fundamental Indicators Deep Dive", ja: "L5. ファンダメンタル指標完全解説" },
    sections: [
      {
        heading: { ko: "가치지표 — PER · PBR · PSR", en: "Valuation Indicators — PER · PBR · PSR", ja: "バリュー指標 — PER · PBR · PSR" },
        body: {
          ko: `■ PER (주가수익비율, Price-to-Earnings Ratio)

계산식: 주가 ÷ 주당순이익(EPS)
예시: 주가 50,000원 / EPS 5,000원 = PER 10배

PER은 '이 기업의 이익을 몇 년치 선불로 지불하는가'를 뜻합니다.
PER 10 = 현재 이익 수준이 유지된다면 10년 후 원금 회수.

▸ 낮은 PER (저평가 신호?)
• 시장이 이 기업의 성장성을 낮게 본다
• 일시적 이익 급증으로 PER이 낮아진 경우 (내년 이익이 줄면 다시 올라감)
• 실제로 저평가된 경우

▸ 높은 PER (고평가?)
• 미래 고성장 기대감이 반영됨 (성장주 프리미엄)
• 이익이 일시적으로 매우 낮아진 경우 (분모가 작으면 PER 폭등)
• 적자 기업은 PER이 아예 계산 불가 (음수 EPS)

⚠ 함정: PER은 EPS(분모)에 좌우됩니다. 일회성 이익이나 손실로 EPS가 왜곡되면 PER도 왜곡됩니다. 반드시 최근 3~5년 평균 PER(Cyclically Adjusted PER)과 비교하세요.

시장별 평균 PER 기준:
• 한국 KOSPI: 8~12배 (전통적으로 낮음)
• 미국 S&P500: 18~25배 (성장 프리미엄)
• 일본 TSE: 12~16배

━━━━━━━━━━━━━━━━━━━━

■ PBR (주가순자산비율, Price-to-Book Ratio)

계산식: 주가 ÷ 주당순자산(BPS)
또는: 시가총액 ÷ 자기자본(순자산)

PBR은 '시장이 이 기업의 장부 자산을 얼마나 가치 있게 보는가'를 나타냅니다.

• PBR 1.0 = 주가가 청산 가치와 같음. 지금 당장 회사를 해산해도 주가만큼 돌려받음
• PBR < 1.0 = 청산 가치보다 싸게 거래. 이론상 안전 마진 존재
• PBR > 1.0 = 시장이 장부 이상의 가치를 인정 (무형자산·성장·수익성)

핵심 공식: PBR = PER × ROE ÷ 100
→ 높은 ROE 기업은 높은 PBR을 받는 것이 논리적으로 맞습니다.

일본 TSE의 PBR 개혁: 2023년부터 도쿄거래소가 PBR 1배 미만 기업에 자본 효율 개선을 요구하고 있습니다. 일본 주식 투자 시 PBR 1배 전후 종목이 특히 주목받는 이유입니다.

━━━━━━━━━━━━━━━━━━━━

■ PSR (주가매출비율, Price-to-Sales Ratio)

계산식: 시가총액 ÷ 연간 매출액

적자 기업이라 PER을 쓸 수 없을 때, 매출 기준으로 밸류에이션합니다.

• PSR < 1.0 = 시가총액이 매출보다 낮음. 매우 저평가 가능성
• PSR 1~5 = 일반적인 범위
• PSR 10↑ = 고성장 기대감 (SaaS·바이오 등)

⚠ 함정: 매출이 높아도 이익이 없으면 의미없습니다. PSR은 수익성 개선 가능성이 있는 성장 기업에만 유효한 지표입니다.`,
          en: `■ PER (Price-to-Earnings Ratio)

Formula: Stock price ÷ Earnings per share (EPS)
Example: $50 stock / $5 EPS = PER 10x

PER means 'how many years of current earnings are you prepaying for?'
PER 10 = if earnings stay flat, you recover your investment in 10 years.

▸ Low PER (undervaluation signal?)
• Market sees low growth prospects for this company
• Temporary earnings surge making PER look low (PER rises again if next year's earnings fall)
• Genuinely undervalued

▸ High PER (overvalued?)
• Future high-growth expectations priced in (growth premium)
• Temporarily very low earnings (tiny denominator inflates PER)
• Unprofitable companies: PER is incalculable (negative EPS)

⚠ Trap: PER is driven by EPS (the denominator). One-time gains or losses distort EPS, which distorts PER. Always compare with the 3–5 year average PER (Cyclically Adjusted PER).

Average PER benchmarks by market:
• Korea KOSPI: 8–12x (structurally low)
• US S&P500: 18–25x (growth premium)
• Japan TSE: 12–16x

━━━━━━━━━━━━━━━━━━━━

■ PBR (Price-to-Book Ratio)

Formula: Stock price ÷ Book value per share (BPS)
Or: Market cap ÷ Shareholders' equity

PBR shows 'how much does the market value this company's book assets?'

• PBR 1.0 = Stock trades at liquidation value. Dissolve the company today and recover exactly the stock price.
• PBR < 1.0 = Trading below liquidation value. Theoretical safety margin exists.
• PBR > 1.0 = Market recognizes value beyond the books (intangibles, growth, profitability)

Key formula: PBR = PER × ROE ÷ 100
→ It is logically correct for high-ROE companies to command a high PBR.

Japan TSE's PBR reform: Since 2023, the Tokyo Stock Exchange has been pressuring sub-1.0 PBR companies to improve capital efficiency. This is why TSE stocks near PBR 1.0 attract particular attention.

━━━━━━━━━━━━━━━━━━━━

■ PSR (Price-to-Sales Ratio)

Formula: Market cap ÷ Annual revenue

When a company is unprofitable and PER can't be used, PSR provides a revenue-based valuation.

• PSR < 1.0 = Market cap is lower than annual revenue. Potentially very cheap.
• PSR 1–5 = Typical range
• PSR 10+ = High growth expectations (SaaS, biotech, etc.)

⚠ Trap: High revenue with no profits means little. PSR is only valid for growth companies with visible pathways to profitability.`,
          ja: `■ PER（株価収益率、Price-to-Earnings Ratio）

計算式：株価 ÷ 1株当たり利益（EPS）
例：株価5,000円 / EPS500円 = PER 10倍

PERは「この企業の利益を何年分前払いするか」を意味します。
PER10 = 現在の利益水準が続けば10年後に元本回収。

▸ 低いPER（割安のシグナル？）
• 市場がこの企業の成長性を低く見ている
• 一時的な利益急増でPERが低くなった場合（来年の利益が減ればまた上がる）
• 本当に割安な場合

▸ 高いPER（割高？）
• 将来の高成長期待が反映されている（成長株プレミアム）
• 利益が一時的に非常に低い場合（分母が小さいとPERが跳ね上がる）
• 赤字企業はPERを計算できない（マイナスEPS）

⚠ 落とし穴：PERはEPS（分母）に左右されます。一時的な利益や損失でEPSが歪むとPERも歪みます。必ず直近3〜5年の平均PER（景気循環調整済PER）と比較してください。

市場別の平均PER基準：
• 韓国KOSPI：8〜12倍（構造的に低い）
• 米国S&P500：18〜25倍（成長プレミアム）
• 日本TSE：12〜16倍

━━━━━━━━━━━━━━━━━━━━

■ PBR（株価純資産倍率、Price-to-Book Ratio）

計算式：株価 ÷ 1株当たり純資産（BPS）
または：時価総額 ÷ 自己資本（純資産）

PBRは「市場がこの企業の帳簿上の資産をどれだけ価値があると見ているか」を示します。

• PBR 1.0 = 株価が清算価値と同じ。今すぐ会社を解散しても株価分は戻ってくる
• PBR < 1.0 = 清算価値より安く取引されている。理論上の安全余裕がある
• PBR > 1.0 = 市場が帳簿以上の価値を認めている（無形資産・成長・収益性）

重要な公式：PBR = PER × ROE ÷ 100
→ 高ROEの企業が高PBRを持つのは論理的に正しいことです。

日本TSEのPBR改革：2023年から東京証券取引所がPBR1倍未満の企業に資本効率改善を求めています。日本株投資においてPBR1倍前後の銘柄が特に注目される理由です。

━━━━━━━━━━━━━━━━━━━━

■ PSR（株価売上高倍率、Price-to-Sales Ratio）

計算式：時価総額 ÷ 年間売上高

赤字企業でPERを使えない時、売上基準でバリュエーションします。

• PSR < 1.0 = 時価総額が売上より低い。非常に割安な可能性
• PSR 1〜5 = 一般的な範囲
• PSR 10以上 = 高成長期待（SaaS・バイオ等）

⚠ 落とし穴：売上が高くても利益がなければ意味がありません。PSRは収益性改善の可能性がある成長企業にのみ有効な指標です。`,
        },
      },
      {
        heading: { ko: "수익성 지표 — EPS · ROE · ROA · 영업이익률", en: "Profitability — EPS · ROE · ROA · Operating Margin", ja: "収益性指標 — EPS · ROE · ROA · 営業利益率" },
        body: {
          ko: `■ EPS (주당순이익, Earnings Per Share)

계산식: 당기순이익 ÷ 발행 주식 수

EPS는 주식 1주가 한 해 동안 벌어들인 순이익입니다.

• 기본 EPS: 현재 발행 주식 수 기준
• 희석 EPS: 스톡옵션·전환사채 행사 시 늘어날 주식 수까지 포함. 보통 기본 EPS보다 낮음

EPS가 중요한 이유: PER의 분모이자, 배당성향 계산의 기준입니다. EPS가 성장하면 주가도 따라 오르는 경향이 있습니다.

⚠ 함정: 자사주 매입으로 주식 수가 줄면 EPS가 이익 증가 없이 올라갑니다. 'EPS 성장 = 실적 성장'이 아닐 수 있습니다.

━━━━━━━━━━━━━━━━━━━━

■ ROE (자기자본이익률, Return on Equity)

계산식: 당기순이익 ÷ 자기자본 × 100

ROE는 주주가 맡긴 자본으로 얼마나 많은 이익을 냈는지 측정합니다.
'경영 효율성'의 핵심 지표입니다.

ROE 15% = 주주 자본 100만 원으로 15만 원의 이익을 창출

시장별 우량 기준:
• 한국/미국: ROE 15% 이상
• 일본: ROE 10% 이상 (구조적으로 낮아 기준이 다름)

▸ ROE 분해 — 듀폰(DuPont) 분석
ROE = 순이익률 × 자산회전율 × 재무레버리지
     = (순이익/매출) × (매출/자산) × (자산/자기자본)

ROE가 높은 이유가 세 가지 중 어디에 있는지 구분하면 기업의 본질이 보입니다:
• 순이익률 높음 → 수익성 우수 (브랜드, 원가 경쟁력)
• 자산회전율 높음 → 운영 효율성 우수 (소매·유통)
• 레버리지 높음 → 부채로 ROE를 부풀린 것 → 리스크 확인 필요

━━━━━━━━━━━━━━━━━━━━

■ ROA (총자산이익률, Return on Assets)

계산식: 당기순이익 ÷ 총자산 × 100

ROE는 자기자본 기준, ROA는 부채 포함한 총자산 기준입니다.
ROA가 ROE보다 낮다는 것은 부채를 활용하고 있다는 뜻입니다.

ROA > ROE: 불가능 (총자산 > 자기자본이므로)
ROE - ROA 차이가 클수록 → 부채 레버리지가 높음

은행·금융주는 구조적으로 ROA가 낮습니다 (1~2%가 정상). 제조업은 5% 이상이면 우량입니다.

━━━━━━━━━━━━━━━━━━━━

■ 영업이익률 (Operating Margin)

계산식: 영업이익 ÷ 매출액 × 100

순이익이 아닌 '영업에서 나오는 이익'의 비율입니다.
일회성 이익/손실, 세금, 이자비용을 제외하므로 수익의 '질'을 더 잘 보여줍니다.

업종별 기준:
• 소프트웨어·플랫폼: 20~40% (매우 높음)
• 제약·바이오: 15~30%
• 제조업: 5~15%
• 유통·소매: 2~8% (박리다매)
• 항공·조선: 3~8%

영업이익률 10% 이상이면 대부분 업종에서 우량으로 평가됩니다.`,
          en: `■ EPS (Earnings Per Share)

Formula: Net income ÷ Shares outstanding

EPS is the net profit earned per share in a year.

• Basic EPS: Based on current shares outstanding
• Diluted EPS: Includes shares that would exist if stock options and convertible bonds were exercised. Usually lower than basic EPS.

Why EPS matters: It's the denominator of PER and the basis for calculating payout ratio. When EPS grows, stock prices tend to follow.

⚠ Trap: Share buybacks reduce shares outstanding, raising EPS without any earnings improvement. 'EPS growth ≠ earnings growth.'

━━━━━━━━━━━━━━━━━━━━

■ ROE (Return on Equity)

Formula: Net income ÷ Shareholders' equity × 100

ROE measures how much profit was generated from the capital shareholders entrusted to the company.
It's the core indicator of 'management efficiency.'

ROE 15% = $1M of shareholder capital generates $150K of profit.

Quality benchmarks by market:
• Korea / US: ROE ≥ 15%
• Japan: ROE ≥ 10% (structurally lower — different standard)

▸ ROE Decomposition — DuPont Analysis
ROE = Profit margin × Asset turnover × Financial leverage
    = (Net income/Revenue) × (Revenue/Assets) × (Assets/Equity)

Understanding which of these three drives ROE reveals the company's true nature:
• High profit margin → Superior profitability (brand, cost advantage)
• High asset turnover → Operational efficiency (retail, distribution)
• High leverage → ROE inflated by debt → Check risk carefully

━━━━━━━━━━━━━━━━━━━━

■ ROA (Return on Assets)

Formula: Net income ÷ Total assets × 100

ROE is equity-based; ROA is total-asset-based (including debt).
ROA lower than ROE means the company is using financial leverage.

ROA > ROE: Impossible (total assets ≥ equity always)
Large gap between ROE and ROA → High debt leverage

Banks and financials structurally have low ROA (1–2% is normal). For manufacturing, 5%+ is strong.

━━━━━━━━━━━━━━━━━━━━

■ Operating Margin

Formula: Operating income ÷ Revenue × 100

Measures profit from core operations — excluding one-time items, taxes, and interest.
A better measure of earnings 'quality' than net margin.

Industry benchmarks:
• Software / Platforms: 20–40% (very high)
• Pharma / Biotech: 15–30%
• Manufacturing: 5–15%
• Distribution / Retail: 2–8% (volume-driven, thin margins)
• Airlines / Shipbuilding: 3–8%

Operating margin ≥ 10% is considered strong in most industries.`,
          ja: `■ EPS（1株当たり利益、Earnings Per Share）

計算式：当期純利益 ÷ 発行済株式数

EPSは株式1株が1年間に生み出した純利益です。

• 基本EPS：現在の発行済株式数基準
• 希薄化EPS：ストックオプション・転換社債行使時に増える株式数まで含む。通常は基本EPSより低い

EPSが重要な理由：PERの分母であり、配当性向計算の基準です。EPSが成長すると株価も追随する傾向があります。

⚠ 落とし穴：自社株買いで株式数が減るとEPSは利益増加なしに上がります。「EPS成長 = 業績成長」ではない可能性があります。

━━━━━━━━━━━━━━━━━━━━

■ ROE（自己資本利益率、Return on Equity）

計算式：当期純利益 ÷ 自己資本 × 100

ROEは株主が委ねた資本でどれだけの利益を生み出したかを測定します。
「経営効率性」のコア指標です。

市場別の優良基準：
• 韓国/米国：ROE 15%以上
• 日本：ROE 10%以上（構造的に低いため基準が異なる）

▸ ROEの分解 — デュポン（DuPont）分析
ROE = 純利益率 × 資産回転率 × 財務レバレッジ
    = （純利益/売上）×（売上/資産）×（資産/自己資本）

ROEが高い理由がどこにあるかを見極めると企業の本質が見えます：
• 純利益率が高い → 収益性優秀（ブランド、コスト競争力）
• 資産回転率が高い → 運営効率性優秀（小売・流通）
• レバレッジが高い → 借入でROEを膨らませている → リスク要確認

━━━━━━━━━━━━━━━━━━━━

■ ROA（総資産利益率、Return on Assets）

計算式：当期純利益 ÷ 総資産 × 100

ROEは自己資本基準、ROAは負債を含む総資産基準です。
ROAがROEより低いことは負債を活用していることを意味します。

銀行・金融株は構造的にROAが低くなります（1〜2%が正常）。製造業は5%以上なら優良です。

━━━━━━━━━━━━━━━━━━━━

■ 営業利益率（Operating Margin）

計算式：営業利益 ÷ 売上高 × 100

純利益ではなく「本業から生まれる利益」の比率です。
一時的な利益・損失、税金、利子費用を除くため、収益の「質」をより正確に示します。

業種別基準：
• ソフトウェア・プラットフォーム：20〜40%（非常に高い）
• 製薬・バイオ：15〜30%
• 製造業：5〜15%
• 流通・小売：2〜8%（薄利多売）
• 航空・造船：3〜8%

営業利益率10%以上は大半の業種で優良と評価されます。`,
        },
      },
      {
        heading: { ko: "배당 지표 — DPS · 배당수익률 · 배당성향의 함정", en: "Dividend Indicators — DPS · Yield · Payout Ratio Traps", ja: "配当指標 — DPS · 配当利回り · 配当性向の落とし穴" },
        body: {
          ko: `■ DPS (주당배당금, Dividends Per Share)

계산식: 연간 지급 배당금 합계 ÷ 발행 주식 수

WaveReader의 DPS는 yfinance 배당 히스토리에서 최근 12개월(trailing 12M) 실제 지급액을 합산한 값입니다. 포워드 추정치가 아닌 '실제 지급 기록'에 근거합니다.

분기배당 예시 (삼성전자):
2025년 지급: 3Q(366원) + 4Q(366원) + 1Q(375원) + 2Q(196원) = trailing 12M DPS

━━━━━━━━━━━━━━━━━━━━

■ 배당수익률 (Dividend Yield)

계산식: DPS ÷ 현재 주가 × 100

WaveReader는 'DPS ÷ 현재 주가'로 직접 계산합니다.
yfinance의 단위 혼선(KRX/US/TSE별로 % vs 소수 단위가 다름)을 피하기 위해 직접 계산 방식을 사용합니다.

배당수익률 해석:
• 0~1%: 실질적으로 무배당에 가까움
• 1~3%: 일반 배당
• 3~6%: 고배당 (은행 예금 금리 대비 매력적)
• 6%↑: 초고배당 — 지속 가능성 반드시 확인 필요
• 30%↑: 데이터 오류 또는 일회성 특별배당 왜곡 → WaveReader에서 NULL 처리

⚠ 고배당의 함정: 배당수익률이 높아 보이는 이유가 '배당금이 높아서'가 아니라 '주가가 급락해서'일 수 있습니다. 주가 하락 = 배당수익률 상승. 기업의 실적 악화를 먼저 확인하세요.

━━━━━━━━━━━━━━━━━━━━

■ 배당성향 (Payout Ratio)

계산식: DPS ÷ EPS × 100
또는: 총 배당금 ÷ 당기순이익 × 100

배당성향 = 이익 중 몇 %를 주주에게 배당으로 돌려주는가

해석 기준:
• 0~30%: 이익 대부분을 재투자 (성장주 특성)
• 30~60%: 균형적인 배당 성향 (우량주 표준)
• 60~80%: 성숙 기업, 배당 중시
• 80%↑: 이익 대부분을 배당 → 미래 성장 투자 여력 감소 가능
• EPS 음수: 배당성향 계산 불가 → WaveReader에서 NULL 처리

▸ 배당성향이 의미없는 특수 구조:
• BDC (Business Development Company): 법적으로 순투자이익(NII)의 90% 이상 배당 의무. GAAP 순손실이어도 배당 지속. EPS 기반 배당성향 무의미.
• REIT (부동산투자신탁): 마찬가지로 과세소득의 90% 이상 배당 의무.
• 오일트러스트: 유가 연동 배당. 매 분기 배당금이 크게 달라짐.
→ 이러한 특수 구조 종목은 배당성향 대신 배당수익률과 배당 히스토리 안정성으로 평가하세요.

━━━━━━━━━━━━━━━━━━━━

■ 배당 관련 날짜 이해

• 배당락일 (Ex-Dividend Date): 이 날 이후에 주식을 사면 이번 배당을 받을 수 없습니다. 배당락일 전날까지 보유해야 배당권리가 생깁니다.
• 최근 배당일 (Last Dividend Date): 가장 최근에 실제로 배당금이 지급된 날.
• 다음 배당 예정일 (Next Dividend Date): 배당 주기(연간/반기/분기)를 기준으로 예상되는 다음 지급일. 확정된 날짜가 아닌 추정값입니다.
• 배당주기: annual(연1회) / semi-annual(반기) / quarterly(분기). WaveReader는 최근 2년 배당 히스토리 횟수로 자동 판별합니다.`,
          en: `■ DPS (Dividends Per Share)

Formula: Total dividends paid in past 12 months ÷ Shares outstanding

WaveReader's DPS is the sum of actual dividends paid in the trailing 12 months, sourced from yfinance dividend history. It is based on actual payment records, not forward estimates.

Quarterly dividend example (Samsung Electronics):
2025 payments: 3Q(₩366) + 4Q(₩366) + 1Q(₩375) + 2Q(₩196) = trailing 12M DPS

━━━━━━━━━━━━━━━━━━━━

■ Dividend Yield

Formula: DPS ÷ Current price × 100

WaveReader calculates this directly as 'DPS ÷ current price.'
This avoids the unit confusion in yfinance (which returns % vs decimal differently for KRX / US / TSE).

Dividend yield interpretation:
• 0–1%: Effectively no dividend
• 1–3%: Normal dividend
• 3–6%: High dividend (attractive vs. bank deposit rates)
• 6%+: Very high dividend — always verify sustainability
• 30%+: Data error or one-time special dividend distortion → stored as NULL in WaveReader

⚠ High-yield trap: A high dividend yield may not mean 'dividends are high' — it may mean 'the stock price has crashed.' Stock price drop = dividend yield rise. Always check earnings quality first.

━━━━━━━━━━━━━━━━━━━━

■ Payout Ratio

Formula: DPS ÷ EPS × 100
Or: Total dividends ÷ Net income × 100

Payout ratio = What percentage of earnings is returned to shareholders as dividends?

Interpretation:
• 0–30%: Most earnings reinvested (growth stock behavior)
• 30–60%: Balanced payout (quality stock norm)
• 60–80%: Mature company, dividend-focused
• 80%+: Most earnings paid out → less room for future growth investment
• Negative EPS: Payout ratio incalculable → stored as NULL in WaveReader

▸ Special structures where payout ratio is meaningless:
• BDC (Business Development Company): Legally required to distribute 90%+ of net investment income (NII). Pays dividends even with GAAP net losses. EPS-based payout ratio is meaningless.
• REIT (Real Estate Investment Trust): Same 90%+ distribution requirement on taxable income.
• Oil Trusts: Dividends tied to oil prices. Vary significantly every quarter.
→ For these special structures, evaluate with dividend yield and dividend history stability instead of payout ratio.

━━━━━━━━━━━━━━━━━━━━

■ Understanding Dividend Dates

• Ex-Dividend Date: Buying on or after this date means you miss the current dividend. You must hold shares before this date to receive the dividend.
• Last Dividend Date: The most recent date when dividends were actually paid.
• Next Dividend Date: Estimated next payment date based on dividend frequency (annual/semi-annual/quarterly). This is an estimate, not a confirmed date.
• Dividend Frequency: annual / semi-annual / quarterly. WaveReader auto-detects this from the past 2 years of dividend history.`,
          ja: `■ DPS（1株当たり配当金、Dividends Per Share）

計算式：直近12ヶ月の実際の配当金合計 ÷ 発行済株式数

WaveReaderのDPSはyfinanceの配当履歴から直近12ヶ月（trailing 12M）の実際の支払額を合算した値です。フォワード推定値ではなく「実際の支払記録」に基づいています。

━━━━━━━━━━━━━━━━━━━━

■ 配当利回り（Dividend Yield）

計算式：DPS ÷ 現在株価 × 100

WaveReaderは「DPS ÷ 現在株価」で直接計算します。
yfinanceの単位混乱（KRX/US/TSEで%と小数単位が異なる）を避けるために直接計算方式を採用しています。

配当利回りの解釈：
• 0〜1%：実質的に無配当に近い
• 1〜3%：一般的な配当
• 3〜6%：高配当（銀行預金金利対比で魅力的）
• 6%以上：超高配当 — 持続可能性を必ず確認
• 30%以上：データエラーまたは一時的な特別配当の歪み → WaveReaderではNULL処理

⚠ 高配当の落とし穴：配当利回りが高く見える理由が「配当金が高いから」ではなく「株価が急落したから」の場合があります。株価下落 = 配当利回り上昇。まず企業の業績悪化を確認してください。

━━━━━━━━━━━━━━━━━━━━

■ 配当性向（Payout Ratio）

計算式：DPS ÷ EPS × 100
または：総配当金 ÷ 当期純利益 × 100

配当性向 = 利益のうち何%を株主への配当として還元するか

解釈基準：
• 0〜30%：利益の大部分を再投資（成長株の特性）
• 30〜60%：バランスの取れた配当性向（優良株の標準）
• 60〜80%：成熟企業、配当重視
• 80%以上：利益のほとんどを配当 → 将来の成長投資余力が減少する可能性
• EPSがマイナス：配当性向を計算不可 → WaveReaderではNULL処理

▸ 配当性向が意味をなさない特殊構造：
• BDC（Business Development Company）：法的に純投資収益（NII）の90%以上の配当義務。GAAP純損失でも配当継続。EPS基準の配当性向は無意味。
• REIT（不動産投資信託）：同様に課税所得の90%以上の配当義務。
• オイルトラスト：原油価格連動配当。四半期ごとに配当金が大きく変動。
→ これらの特殊構造銘柄は配当性向の代わりに配当利回りと配当履歴の安定性で評価してください。

━━━━━━━━━━━━━━━━━━━━

■ 配当関連日付の理解

• 権利落ち日（Ex-Dividend Date）：この日以降に株を買っても今回の配当は受け取れません。権利落ち日の前日までに保有している必要があります。
• 直近配当日（Last Dividend Date）：最も最近に実際に配当金が支払われた日。
• 次回配当予定日（Next Dividend Date）：配当周期（年1回/半期/四半期）を基に推定される次回支払日。確定した日付ではなく推定値です。`,
        },
      },
      {
        heading: { ko: "재무안정성 — 부채비율 · 유동비율 · 유보율", en: "Financial Stability — Debt Ratio · Current Ratio · Reserves", ja: "財務安定性 — 負債比率 · 流動比率 · 留保率" },
        body: {
          ko: `■ 부채비율 (Debt-to-Equity Ratio)

계산식: 총부채 ÷ 자기자본 × 100

부채비율은 자기 돈(자기자본) 대비 빌린 돈(부채)의 비율입니다.

해석 기준:
• 50% 이하: 매우 안정적. 충격에 강한 재무구조
• 50~100%: 안정적
• 100~200%: 업종에 따라 정상 (건설·해운·항공은 원래 높음)
• 200%↑: 레버리지 리스크 주의. 금리 상승 시 이자 부담 급증
• 400%↑: 고위험 (부채 상환 능력에 집중 검토 필요)

업종별 특성:
• 은행·금융: 부채비율이 수천 %이지만 이는 정상입니다. 예금이 '부채'로 잡히기 때문입니다. 금융주는 부채비율 대신 BIS 자기자본비율(8% 이상)로 건전성을 판단합니다.
• 유통·항공: 리스 부채(사용권자산)가 포함되어 높아 보일 수 있습니다.
• IT·플랫폼: 부채가 없어 부채비율이 0%에 가까운 경우도 많습니다.

⚠ 함정: 부채가 무조건 나쁜 것이 아닙니다. ROA(총자산이익률)가 이자율보다 높다면 부채는 주주수익률을 높이는 레버리지로 작용합니다.

━━━━━━━━━━━━━━━━━━━━

■ 유동비율 (Current Ratio)

계산식: 유동자산 ÷ 유동부채 × 100
(유동자산·유동부채 = 1년 이내 현금화 가능 자산·상환 의무 부채)

유동비율은 단기 채무 상환 능력을 측정합니다.

해석 기준:
• 200%↑: 매우 안정적
• 150~200%: 안정적 (WaveReader 재무안정 프리셋 기준)
• 100~150%: 주의 필요
• 100% 미만: 유동부채 > 유동자산. 단기 유동성 위험

⚠ 함정: 유동자산에 팔기 어려운 재고가 많이 포함된 경우 실제 유동성이 과대평가됩니다. 보다 엄격한 지표인 '당좌비율(Quick Ratio, 재고 제외)'과 함께 보는 것이 이상적입니다.

━━━━━━━━━━━━━━━━━━━━

■ 유보율 (Reserve Ratio)

계산식: 이익잉여금 ÷ 납입자본금 × 100

유보율은 기업이 이익을 외부에 지급하지 않고 내부에 쌓아둔 비율입니다.

• 높은 유보율: 이익을 꾸준히 내부 유보 → 미래 투자·위기 대응 여력이 큼
• 낮은 유보율: 이익을 대부분 배당하거나 손실로 소진

한국 코스피 대기업의 유보율이 수천 %에 달하는 경우가 많습니다. 이를 '사내 유보금'이라고 합니다. 높은 유보율이 반드시 좋은 것만은 아닙니다 — 주주환원(배당·자사주 매입)에 인색한 신호일 수도 있습니다.`,
          en: `■ Debt Ratio (Debt-to-Equity Ratio)

Formula: Total debt ÷ Shareholders' equity × 100

Debt ratio measures borrowed money relative to owned capital.

Interpretation:
• ≤ 50%: Very stable. Strong financial structure against shocks.
• 50–100%: Stable
• 100–200%: Normal depending on industry (construction, shipping, aviation are naturally high)
• 200%+: Leverage risk alert. Interest burden spikes if rates rise.
• 400%+: High risk — focus on debt repayment capacity

Industry characteristics:
• Banks / Finance: Debt ratios in the thousands of percent are normal because deposits are classified as 'liabilities.' Judge financials by BIS capital adequacy ratio (≥8%) instead.
• Retail / Airlines: Lease liabilities (right-of-use assets) can artificially inflate the ratio.
• IT / Platforms: Often near 0% debt ratio.

⚠ Trap: Debt isn't inherently bad. If ROA exceeds the interest rate, debt acts as a leverage that enhances shareholder returns.

━━━━━━━━━━━━━━━━━━━━

■ Current Ratio

Formula: Current assets ÷ Current liabilities × 100
(Current assets/liabilities = convertible to cash / due for repayment within 1 year)

Current ratio measures short-term debt repayment capacity.

Interpretation:
• 200%+: Very stable
• 150–200%: Stable (WaveReader Financial Stability preset threshold)
• 100–150%: Needs attention
• Below 100%: Current liabilities > current assets. Short-term liquidity risk.

⚠ Trap: If current assets include a lot of hard-to-sell inventory, actual liquidity is overstated. Ideally pair with the Quick Ratio (excludes inventory) for a stricter view.

━━━━━━━━━━━━━━━━━━━━

■ Reserve Ratio (Retained Earnings Ratio)

Formula: Retained earnings ÷ Paid-in capital × 100

Reserve ratio shows how much profit has been accumulated internally rather than distributed.

• High reserve ratio: Consistent internal earnings accumulation → strong capacity for future investment or crisis response
• Low reserve ratio: Earnings mostly paid out as dividends or consumed by losses

Many large Korean KOSPI companies have reserve ratios in the thousands of percent (known as 'internal reserves'). A very high ratio isn't always good — it can signal stinginess on shareholder returns (dividends, buybacks).`,
          ja: `■ 負債比率（Debt-to-Equity Ratio）

計算式：総負債 ÷ 自己資本 × 100

負債比率は自己資金（自己資本）に対する借入金（負債）の比率です。

解釈基準：
• 50%以下：非常に安定的。衝撃に強い財務構造
• 50〜100%：安定的
• 100〜200%：業種によっては正常（建設・海運・航空は元々高い）
• 200%以上：レバレッジリスク注意。金利上昇時に利子負担が急増
• 400%以上：高リスク（債務返済能力に集中した検討が必要）

業種別特性：
• 銀行・金融：負債比率が数千%になることがありますが、これは正常です。預金が「負債」として計上されるためです。金融株は負債比率の代わりにBIS自己資本比率（8%以上）で健全性を判断します。
• IT・プラットフォーム：負債がなく負債比率が0%に近い場合も多い。

⚠ 落とし穴：負債が必ずしも悪いわけではありません。ROA（総資産利益率）が利子率より高ければ、負債は株主収益率を高めるレバレッジとして機能します。

━━━━━━━━━━━━━━━━━━━━

■ 流動比率（Current Ratio）

計算式：流動資産 ÷ 流動負債 × 100
（流動資産・流動負債 = 1年以内に現金化可能な資産・返済義務のある負債）

流動比率は短期債務の返済能力を測定します。

解釈基準：
• 200%以上：非常に安定的
• 150〜200%：安定的（WaveReader財務安定プリセット基準）
• 100〜150%：要注意
• 100%未満：流動負債 > 流動資産。短期流動性リスク

⚠ 落とし穴：流動資産に売れにくい在庫が多く含まれる場合、実際の流動性が過大評価されます。より厳格な指標「当座比率（Quick Ratio、在庫除外）」と合わせて見るのが理想的です。

━━━━━━━━━━━━━━━━━━━━

■ 留保率（Reserve Ratio）

計算式：利益剰余金 ÷ 払込資本金 × 100

留保率は企業が利益を外部に支払わず内部に蓄積した比率です。

• 高い留保率：利益を継続的に内部留保 → 将来の投資・危機対応の余力が大きい
• 低い留保率：利益の大部分を配当または損失で消化

韓国コスピの大企業では留保率が数千%に達する場合が多くあります（「内部留保金」と呼ばれます）。高い留保率が必ずしも良いわけではなく、株主還元（配当・自社株買い）に消極的なシグナルである可能性もあります。`,
        },
      },
      {
        heading: { ko: "BPS와 자산 기반 평가", en: "BPS & Asset-based Valuation", ja: "BPSと資産ベース評価" },
        body: {
          ko: `■ BPS (주당순자산, Book Value Per Share)

계산식: 자기자본(순자산) ÷ 발행 주식 수

BPS는 주식 1주당 이론적 청산 가치입니다.
회사가 지금 당장 모든 자산을 팔고 부채를 갚은 뒤 주주에게 돌아오는 금액입니다.

BPS와 PBR의 관계:
• 주가 > BPS → PBR > 1 (시장이 청산 가치 이상을 인정)
• 주가 < BPS → PBR < 1 (청산 가치보다 싸게 거래, 이론적 안전마진)
• 주가 = BPS → PBR = 1

BPS 성장은 기업 가치 성장의 객관적 지표입니다:
BPS가 매년 늘어난다 = 자본이 꾸준히 쌓이고 있다 = 건강한 기업

━━━━━━━━━━━━━━━━━━━━

■ 무형자산의 BPS 왜곡

BPS의 가장 큰 약점은 장부에 잡히지 않는 무형자산입니다.

브랜드 가치, 특허, 소프트웨어, 고객 데이터베이스는 재무제표상 자산으로 인식되지 않습니다 (자체 개발의 경우). 이 때문에:

• 플랫폼·소프트웨어·브랜드 기업: BPS가 실제 가치보다 매우 낮게 측정
• 제조·금융·에너지 기업: 유형자산 위주라 BPS가 상대적으로 신뢰 가능

━━━━━━━━━━━━━━━━━━━━

■ BPS 활용 실전 전략

① PBR < 1 + ROE > 0 → 저평가 자산주 후보
   청산 가치 이하지만 수익을 내고 있어 장기적 가치 회복 가능성

② PBR < 1 + ROE < 0 → 가치 함정(Value Trap) 주의
   싼 이유가 있습니다. 실적 계속 악화 중인 기업일 수 있음.

③ PBR 상승 + ROE 동반 상승 → 기업 체질 개선 신호
   수익성이 높아지면서 시장이 더 높은 프리미엄을 지불하기 시작

④ BPS 꾸준한 증가 + 배당 지속 → 장기 보유 적합
   자본이 쌓이면서 배당도 지속 → 복리 효과`,
          en: `■ BPS (Book Value Per Share)

Formula: Shareholders' equity ÷ Shares outstanding

BPS is the theoretical liquidation value per share.
It represents what each shareholder would receive if the company sold all its assets, paid all debts, and distributed the remainder right now.

Relationship between BPS and PBR:
• Stock price > BPS → PBR > 1 (market recognizes value beyond liquidation)
• Stock price < BPS → PBR < 1 (trading below liquidation value, theoretical safety margin)
• Stock price = BPS → PBR = 1

BPS growth is an objective measure of corporate value growth:
Rising BPS each year = equity accumulating steadily = healthy company

━━━━━━━━━━━━━━━━━━━━

■ How Intangible Assets Distort BPS

BPS's biggest weakness is the intangible assets that never appear on the books.

Brand value, patents, software, and customer databases are not recognized as assets in financial statements (if internally developed). As a result:

• Platform / software / brand companies: BPS severely understates true value
• Manufacturing / financial / energy companies: Dominated by tangible assets → BPS is relatively reliable

━━━━━━━━━━━━━━━━━━━━

■ Practical BPS Strategies

① PBR < 1 + ROE > 0 → Undervalued asset stock candidate
   Below liquidation value but profitable → long-term value recovery potential

② PBR < 1 + ROE < 0 → Value Trap warning
   It's cheap for a reason. May be a deteriorating business.

③ PBR rising + ROE rising together → Corporate quality improvement signal
   Rising profitability leads the market to pay a higher premium

④ Steady BPS growth + sustained dividends → Suitable for long-term holding
   Equity accumulates while dividends continue → compounding effect`,
          ja: `■ BPS（1株当たり純資産、Book Value Per Share）

計算式：自己資本（純資産）÷ 発行済株式数

BPSは株式1株当たりの理論的な清算価値です。
会社が今すぐ全資産を売り、負債を返済した後に株主に戻ってくる金額です。

BPSとPBRの関係：
• 株価 > BPS → PBR > 1（市場が清算価値以上を認めている）
• 株価 < BPS → PBR < 1（清算価値より安く取引、理論上の安全余裕）
• 株価 = BPS → PBR = 1

BPSの成長は企業価値成長の客観的な指標です：
毎年BPSが増える = 資本が継続的に積み上がっている = 健全な企業

━━━━━━━━━━━━━━━━━━━━

■ 無形資産によるBPSの歪み

BPSの最大の弱点は帳簿に載らない無形資産です。

ブランド価値、特許、ソフトウェア、顧客データベースは財務諸表上の資産として認識されません（自社開発の場合）。そのため：

• プラットフォーム・ソフトウェア・ブランド企業：BPSが実際の価値より非常に低く測定
• 製造・金融・エネルギー企業：有形資産中心でBPSが相対的に信頼できる

━━━━━━━━━━━━━━━━━━━━

■ BPS活用実践戦略

① PBR < 1 + ROE > 0 → 割安資産株候補
   清算価値以下だが収益を上げている → 長期的な価値回復の可能性

② PBR < 1 + ROE < 0 → バリュートラップ注意
   安いには理由があります。業績が悪化し続けている企業の可能性。

③ PBR上昇 + ROEも上昇 → 企業体質改善のシグナル
   収益性が高まり市場がより高いプレミアムを払い始める

④ BPSの継続的増加 + 配当継続 → 長期保有に適している
   資本が積み上がりながら配当も継続 → 複利効果`,
        },
      },
      {
        heading: { ko: "지표 조합으로 종목 성격 분류하기", en: "Classifying Stocks by Indicator Combinations", ja: "指標の組み合わせで銘柄性格を分類する" },
        body: {
          ko: `하나의 지표만으로 종목을 판단하면 안 됩니다. 지표들을 조합하면 기업의 본질적인 성격이 드러납니다.

━━ 유형별 지표 패턴 ━━

① 고성장 우량주 (GARP, Growth At Reasonable Price)
• PER: 15~30 (약간 높지만 과도하지 않음)
• ROE: 20%↑
• EPS 성장률: 15%↑/년
• 부채비율: 50% 이하
• 예시: 초기 성장기 IT 기업, 혁신 소비재

② 가치주 (Value Stock)
• PER: 10 이하
• PBR: 1 이하
• ROE: 8~15% (낮지 않음)
• 배당수익률: 2~4%
• 예시: 성숙한 제조업, 내수 소비재

③ 고배당주 (Income Stock)
• 배당수익률: 4%↑
• 배당성향: 40~70%
• 부채비율: 100% 이하 (배당 지속 가능성)
• PBR: 1~2 (적정)
• 예시: 통신사, 전력회사, 리츠, 금융지주

④ 턴어라운드 후보 (Turnaround)
• ROE: 직전 음수 → 최근 플러스 전환
• PBR: 0.5~0.8 (저평가 상태)
• 부채비율: 하락 중
• 영업이익률: 개선 추세
• 예시: 구조조정 완료 기업, 업황 반등 수혜주

⑤ 거품 경고 (Red Flag)
• PER: 100↑ (또는 적자로 계산 불가)
• PBR: 10↑
• ROE: 5% 이하 (또는 음수)
• 배당: 없음
• 부채비율: 200%↑
→ 성장 기대감만으로 유지되는 주가. 실적 미달 시 급락 위험.

━━ 실전 스크리닝 루틴 ━━

Step 1. 시장·업종 선택 (어느 시장에서 어떤 업종을 볼 것인가?)
Step 2. 프리셋 선택 또는 직접 필터 조합
Step 3. 결과 종목의 지표 패턴으로 유형 분류
Step 4. 파동분석 대시보드에서 해당 종목의 추세·등급 확인
Step 5. 두 분석이 같은 방향을 가리킬 때 → 진입 후보 확정

펀더멘탈이 좋아도 파동이 하락 추세면 진입을 미루고,
파동이 좋아도 펀더멘탈이 나쁘면 단기 트레이딩에만 활용합니다.
두 가지가 일치할 때가 가장 좋은 매매 기회입니다.`,
          en: `Judging a stock on a single indicator is misleading. Combining indicators reveals a company's fundamental character.

━━ Indicator Patterns by Stock Type ━━

① High-Growth Quality (GARP — Growth At Reasonable Price)
• PER: 15–30 (slightly elevated but not extreme)
• ROE: 20%+
• EPS growth: 15%+/year
• Debt ratio: ≤ 50%
• Examples: Early-growth-phase IT companies, innovative consumer products

② Value Stock
• PER: ≤ 10
• PBR: ≤ 1
• ROE: 8–15% (not low)
• Dividend yield: 2–4%
• Examples: Mature manufacturers, domestic consumer staples

③ High-Dividend / Income Stock
• Dividend yield: 4%+
• Payout ratio: 40–70%
• Debt ratio: ≤ 100% (dividend sustainability)
• PBR: 1–2 (fair value)
• Examples: Telecoms, utilities, REITs, financial holding companies

④ Turnaround Candidate
• ROE: Previously negative → recently turned positive
• PBR: 0.5–0.8 (undervalued)
• Debt ratio: Declining trend
• Operating margin: Improving trend
• Examples: Post-restructuring companies, sector recovery beneficiaries

⑤ Bubble Warning (Red Flags)
• PER: 100+ (or incalculable due to losses)
• PBR: 10+
• ROE: ≤ 5% (or negative)
• Dividend: None
• Debt ratio: 200%+
→ Stock price supported solely by growth hopes. Sharp drop risk if earnings disappoint.

━━ Practical Screening Routine ━━

Step 1. Choose market and sector (which market, which industry?)
Step 2. Select a preset or build your own filter combination
Step 3. Classify screened stocks by their indicator pattern
Step 4. Check trend and grade for each stock in the Wave Analysis dashboard
Step 5. When both analyses point the same direction → confirm as entry candidate

If fundamentals are strong but the wave is in a downtrend → wait before entering.
If the wave is strong but fundamentals are weak → use for short-term trading only.
The best opportunities come when both align.`,
          ja: `1つの指標だけで銘柄を判断してはいけません。指標を組み合わせると企業の本質的な性格が明らかになります。

━━ 銘柄タイプ別の指標パターン ━━

① 高成長優良株（GARP — Growth At Reasonable Price）
• PER：15〜30（やや高いが過度ではない）
• ROE：20%以上
• EPS成長率：15%以上/年
• 負債比率：50%以下
• 例：初期成長期のIT企業、革新的消費財

② バリュー株（Value Stock）
• PER：10以下
• PBR：1以下
• ROE：8〜15%（低くない）
• 配当利回り：2〜4%
• 例：成熟した製造業、内需消費財

③ 高配当株（Income Stock）
• 配当利回り：4%以上
• 配当性向：40〜70%
• 負債比率：100%以下（配当持続可能性）
• PBR：1〜2（適正）
• 例：通信会社、電力会社、REIT、金融持株会社

④ ターンアラウンド候補
• ROE：直前マイナス → 最近プラスに転換
• PBR：0.5〜0.8（割安状態）
• 負債比率：低下中
• 営業利益率：改善傾向
• 例：リストラ完了企業、業況反転受益株

⑤ バブル警告（レッドフラグ）
• PER：100以上（または赤字で計算不可）
• PBR：10以上
• ROE：5%以下（またはマイナス）
• 配当：なし
• 負債比率：200%以上
→ 成長期待感だけで維持されている株価。業績未達時の急落リスク。

━━ 実践スクリーニングルーティン ━━

Step 1. 市場・業種の選択（どの市場のどの業種を見るか？）
Step 2. プリセット選択または直接フィルター組み合わせ
Step 3. 結果銘柄の指標パターンでタイプ分類
Step 4. 波動分析ダッシュボードで該当銘柄のトレンド・グレードを確認
Step 5. 両方の分析が同じ方向を示す時 → エントリー候補として確定

ファンダメンタルが良くても波動が下落トレンドならエントリーを待ち、
波動が良くてもファンダメンタルが悪ければ短期トレーディングにのみ活用。
両方が一致する時が最良の売買機会です。`,
        },
      },
    ],
  },
};

export default function AcademyLevelPage() {
  const params = useParams();
  const router = useRouter();
  const { t, lang } = useLang();
  const level = params.level as string;
  const content = CONTENT[level];
  const [relatedPosts, setRelatedPosts] = useState<BlogPost[]>([]);

  useEffect(() => {
    const lvl = parseInt(level, 10);
    if (!isNaN(lvl)) {
      api.blog.list(3, lvl).then(setRelatedPosts).catch(() => {});
    }
  }, [level]);

  if (!content) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-16 text-center">
        <h2 className="text-2xl font-bold text-gray-900 dark:text-white">
          Coming Soon
        </h2>
        <p className="mt-2 text-gray-500">
          {t("acad_content_coming")}
        </p>
        <button
          onClick={() => router.push("/academy")}
          className="mt-6 rounded-lg bg-blue-600 px-4 py-2 text-sm text-white hover:bg-blue-700"
        >
          {t("acad_back")}
        </button>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl px-4 py-8 sm:px-6 lg:px-8">
      <button
        onClick={() => router.push("/academy")}
        className="mb-6 text-sm text-blue-600 hover:underline dark:text-blue-400"
      >
        {t("acad_back")}
      </button>

      <h1 className="text-2xl font-bold text-gray-900 dark:text-white">
        {content.title[lang]}
      </h1>

      <div className="mt-8 space-y-10">
        {content.sections.map((section, i) => (
          <section key={i}>
            <h2 className="text-lg font-semibold text-gray-900 dark:text-white">
              {section.heading[lang]}
            </h2>
            <div className="mt-3 whitespace-pre-line text-sm leading-relaxed text-gray-700 dark:text-gray-300">
              {section.body[lang]}
            </div>
          </section>
        ))}
      </div>

      {/* ── 관련 블로그 칼럼 ── */}
      {relatedPosts.length > 0 && (
        <div className="mt-10">
          <h3 className="mb-3 text-base font-semibold text-gray-900 dark:text-white">
            {lang === "en" ? "Related Column" : lang === "ja" ? "関連コラム" : "관련 칼럼"}
          </h3>
          <div className="space-y-2">
            {relatedPosts.map((post) => (
              <a
                key={post.id}
                href={post.url}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-start gap-3 rounded-lg border border-gray-200 p-3 transition hover:border-blue-300 hover:bg-blue-50 dark:border-gray-800 dark:hover:border-blue-700 dark:hover:bg-blue-950"
              >
                {post.thumbnail_url && (
                  <img
                    src={post.thumbnail_url}
                    alt=""
                    className="h-14 w-14 shrink-0 rounded-lg object-cover"
                    onError={(e) => { (e.target as HTMLImageElement).style.display = "none"; }}
                  />
                )}
                <div className="min-w-0 flex-1">
                  <p className="line-clamp-2 text-sm font-medium text-gray-900 dark:text-white">
                    {post.title}
                  </p>
                  {post.summary && (
                    <p className="mt-0.5 line-clamp-1 text-xs text-gray-500 dark:text-gray-400">
                      {post.summary}
                    </p>
                  )}
                  <p className="mt-1 text-[11px] text-gray-400">
                    {post.published_at
                      ? new Date(post.published_at).toLocaleDateString(
                          lang === "ko" ? "ko-KR" : lang === "ja" ? "ja-JP" : "en-US"
                        )
                      : ""}
                  </p>
                </div>
                <svg className="mt-1 h-4 w-4 shrink-0 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
                </svg>
              </a>
            ))}
          </div>
        </div>
      )}

      <div className="mt-12 flex items-center justify-between border-t border-gray-200 pt-6 dark:border-gray-800">
        {Number(level) > 0 ? (
          <button
            onClick={() => router.push(`/academy/${Number(level) - 1}`)}
            className="text-sm text-blue-600 hover:underline dark:text-blue-400"
          >
            {t("acad_prev_level")}
          </button>
        ) : (
          <span />
        )}
        <button
          onClick={() => router.push(`/academy/${Number(level) + 1}`)}
          className="rounded-lg bg-blue-600 px-4 py-2 text-sm text-white hover:bg-blue-700"
        >
          {t("acad_next_level")}
        </button>
      </div>
    </div>
  );
}
