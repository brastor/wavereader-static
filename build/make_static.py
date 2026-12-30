"""복사해 온 프론트엔드를 정적 사이트용으로 고친다. 한 번만 실행한다."""

import re
import shutil
from pathlib import Path

FRONT = Path(__file__).resolve().parent.parent / "frontend"
SRC = FRONT / "src"


def read(p):
    return (SRC / p).read_text(encoding="utf-8").replace("\r\n", "\n")


def write(p, s):
    path = SRC / p
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(s, encoding="utf-8", newline="\n")


def sub(s, pattern, repl="", count=1):
    s, n = re.subn(pattern, lambda _: repl, s, flags=re.S)
    assert n == count, f"{pattern!r}: {n}건 (기대 {count})"
    return s


# ── 1. API 호출 → 정적 JSON ─────────────────────────────
write("lib/staticData.ts", '''// 백엔드 API 경로를 public/data/*.json 으로 바꿔 응답한다.
const files = new Map<string, Promise<any>>();

function load(name: string): Promise<any> {
  let p = files.get(name);
  if (!p) {
    p = fetch(`/data/${name}.json`, { cache: "no-cache" }).then((r) => (r.ok ? r.json() : null));
    p.catch(() => files.delete(name));
    files.set(name, p);
  }
  return p;
}

function page<T>(items: T[], q: URLSearchParams, fallback: number) {
  const offset = Number(q.get("offset") ?? 0);
  const limit = Number(q.get("limit") ?? fallback);
  return { items: items.slice(offset, offset + limit), has_more: offset + limit < items.length };
}

async function resolve(path: string): Promise<unknown> {
  const url = new URL(path, "http://static");
  const q = url.searchParams;
  const parts = url.pathname.replace(/^\\/api\\/v1\\//, "").split("/").map(decodeURIComponent);
  const [resource, a, b] = parts;
  const tf = q.get("timeframe") ?? "D";
  const stock = async (ticker: string, key: string) =>
    (await load(`stock/${encodeURIComponent(ticker)}`))?.[key] ?? null;

  switch (resource) {
    case "stocks": {
      if (a) return stock(a, b === "ohlcv" ? `ohlcv_${tf}` : "stock");
      const word = (q.get("q") ?? "").toLowerCase();
      const market = q.get("market");
      const found = ((await load("stocks")) ?? []).filter(
        (s: any) =>
          (!market || s.market === market) &&
          (!word || [s.ticker, s.name, s.name_en].some((v) => v?.toLowerCase().includes(word))),
      );
      return { items: page(found, q, 50).items, total: found.length };
    }
    case "wave":
      if (!b) return stock(a, "wave");
      return stock(a, b === "intraday" ? "intraday" : `${b}_${tf}`);
    case "grade":
      return stock(a, b === "history" ? "grade_history" : "grade");
    case "scenarios":
      return stock(a, `scenario_${tf}`);
    case "fundamentals": {
      if (a !== "screener") return stock(a, "annual");
      const data = await load("screener");
      const p = page(data?.stocks ?? [], q, 50);
      return data && { ...data, stocks: p.items, has_more: p.has_more };
    }
    case "dashboard": {
      const data = await load("dashboard");
      const p = page(data?.stocks ?? [], q, 50);
      return data && { ...data, stocks: p.items, has_more: p.has_more };
    }
    case "economic-calendar":
      return load("economic");
    case "blog": {
      const level = q.get("academy_level");
      const posts = ((await load("blog")) ?? []).filter(
        (p: any) => level === null || p.academy_level === Number(level),
      );
      return posts.slice(0, Number(q.get("limit") ?? 10));
    }
    default:
      return null;
  }
}

export async function staticFetch(path: string): Promise<Response> {
  const data = await resolve(path);
  return new Response(JSON.stringify(data ?? null), {
    status: data == null ? 404 : 200,
    headers: { "Content-Type": "application/json" },
  });
}
''')

api = read("lib/api.ts")
api = sub(api, r"const res = await fetch\(`\$\{API_BASE\}\$\{path\}`, \{.*?\n  \}\);\n",
          "const res = await staticFetch(path);\n")
api = sub(api, r"// Always use relative path.*?const API_BASE = \"\";\n",
          '// 정적 사이트: 요청은 public/data 의 JSON 으로 응답한다.\nimport { staticFetch } from "./staticData";\n')
write("lib/api.ts", api)

for p in ("app/stock/[ticker]/page.tsx", "components/analysis/StockAnalysisPanel.tsx", "app/economic/page.tsx"):
    s = read(p)
    s = s.replace('fetch(`/api/v1/', 'staticFetch(`/api/v1/').replace('fetch("/api/v1/economic-calendar")',
                                                                  'staticFetch("/api/v1/economic-calendar")')
    s = sub(s, r'"use client";\n', '"use client";\n\nimport { staticFetch } from "@/lib/staticData";')
    write(p, s)

# ── 2. 로그인 게이트 제거 ──────────────────────────────
for p in ("app/dashboard/page.tsx", "app/fundamentals/page.tsx",
          "app/stock/[ticker]/page.tsx", "app/economic/page.tsx"):
    s = read(p)
    s, n = re.subn(
        r"\n[ \t]*(?://[^\n]*\n[ \t]*)?useEffect\(\(\) => \{\n[ \t]*if \(typeof window !== \"undefined\" && !localStorage\.getItem\(\"token\"\)\) \{\n[^\n]*\n[ \t]*\}\n[ \t]*\}, \[[^\]]*\]\);\n",
        "\n", s)
    assert n == 1, f"{p}: 리다이렉트 {n}건"
    s = re.sub(r"\n[ \t]*if \(typeof window !== \"undefined\" && !localStorage\.getItem\(\"token\"\)\) return;", "", s)
    write(p, s)

s = read("app/economic/page.tsx")
s = sub(s, r"\n  const handleRefresh = async \(\) => \{.*?\n  \};\n")
s = sub(s, r"\n  const \[refreshing, setRefreshing\] = useState\(false\);")
s, n = re.subn(r"\n[ \t]*<button\s[^<]*?onClick=\{handleRefresh\}.*?</button>", "", s, flags=re.S)
assert n == 2, n
write("app/economic/page.tsx", s)

# ── 3. 개인화: 항상 비로그인 ───────────────────────────
write("hooks/usePersonalization.ts", '''"use client";

import type { UserPreference } from "@/lib/api";

// 정적 사이트에는 계정이 없다. loggedIn=false 이면 화면이 개인 기능을 숨긴다.
const EMPTY = new Set<string>();
const noop = async (..._args: unknown[]) => {};

export function usePersonalization() {
  return {
    loggedIn: false as boolean,
    watchlistSet: EMPTY,
    portfolioSet: EMPTY,
    preferences: null as UserPreference | null,
    toggleWatchlist: noop,
    addToPortfolio: noop,
    updatePreferences: noop,
    refresh: noop,
  };
}
''')

s = read("app/dashboard/page.tsx")
s = sub(s, r"\n        \{/\* 탭 \*/\}\n        <div className=\"flex rounded-lg border.*?\n          \)\)\}\n        </div>\n")
write("app/dashboard/page.tsx", s)

# 종목 화면: 하단 액션 바와 포트폴리오·알림 모달 제거
s = read("app/stock/[ticker]/page.tsx")
s = sub(s, r"\n    \{/\* ── Sticky bottom action bar ── \*/\}.*(?=\n    </>\n  \);)")
s = sub(s, r"\n  /\* ── 포트폴리오 모달 ── \*/.*?\n(?=\n  (?://|useEffect))")
s = sub(s, r"\n  const handlePortAdd = async.*?(?=\n  return \(\n    <>)")
s = sub(s, r"\n  const isStarred = .*?\n  const inPortfolio = [^\n]*\n")
s = sub(s, r'import \{ usePersonalization \} from "@/hooks/usePersonalization";\n')
s = sub(s, r"\n  const \{ loggedIn, watchlistSet[^\n]*usePersonalization\(\);")
s = s.replace("pb-24 sm:px-6 sm:py-8 sm:pb-10", "sm:px-6 sm:py-8")
write("app/stock/[ticker]/page.tsx", s)

# ── 4. 메뉴·레이아웃·첫 화면 ──────────────────────────
s = read("components/common/Navbar.tsx")
s = re.sub(r"\n    \{ href: \"/(portfolio|alerts|report)\",[^\n]*", "", s)
s = sub(s, r'import \{ useNotifications \} from "@/contexts/NotificationContext";\n')
s = sub(s, r"\nfunction timeAgo\(.*?\n\}\n")
s = sub(s, r"\n  const \{ unreadCount[^\n]*")
s = sub(s, r"\n  const \[isLoggedIn, setIsLoggedIn\] = useState\(false\);")
s = sub(s, r"\n  const \[bellOpen, setBellOpen\] = useState\(false\);")
s = sub(s, r"\n  const bellRef = useRef<HTMLDivElement>\(null\);")
s = sub(s, r"\n  useEffect\(\(\) => \{\n    const token = .*?\n  \}, \[\]\);\n")
s = sub(s, r"\n      if \(bellRef\.current[^\n]*")
s = sub(s, r"\n            \{isLoggedIn && \(\n              <>.*?\n              </>\n            \)\}\n")
s = sub(s, r"\n            \{/\* 인증 액션.*?\n            \)\}(?=\n          </div>\n        \)\})")
write("components/common/Navbar.tsx", s)

s = read("app/layout.tsx")
for name in ("NotificationProvider", "PageTracker", "PWARegister", "PWAInstallBanner"):
    s = re.sub(rf"\nimport [^\n]*\b{name}\b[^\n]*", "", s)
    s = re.sub(rf"\n[ \t]*</?{name}\s*/?>", "", s)
s = sub(s, r"\n[ \t]*\{/\* 공통 헤더.*?<script src=\"/portal/widgets/wr-header\.js\" async />")
write("app/layout.tsx", s)

s = read("app/page.tsx")
s = sub(s, r"\n      \{/\* 로그인 안내 배너 \*/\}.*?\n      </div>\n")
s = sub(s, r"\n        <a href=\"/alerts\" className=\"group.*?\n        </a>")
s = s.replace("sm:grid-cols-3", "sm:grid-cols-2")
write("app/page.tsx", s)

# ── 5. 서버가 필요한 화면 삭제 ────────────────────────
for d in ("app/login", "app/register", "app/auth", "app/alerts", "app/portfolio", "app/report",
          "app/settings", "app/admin", "app/simulation", "components/alert", "components/portfolio",
          "components/analytics"):
    shutil.rmtree(SRC / d, ignore_errors=True)
for f in ("contexts/NotificationContext.tsx", "hooks/useWebSocket.ts", "components/common/SubscriptionGate.tsx",
          "hooks/useSubscription.ts", "components/common/PWARegister.tsx",
          "components/common/PWAInstallBanner.tsx"):
    (SRC / f).unlink(missing_ok=True)

# 기존 방문자의 서비스 워커가 옛 화면을 붙잡지 않도록 스스로 해제하는 워커를 둔다.
(FRONT / "public" / "sw.js").write_text(
    'self.addEventListener("install", () => self.skipWaiting());\n'
    'self.addEventListener("activate", (e) => e.waitUntil(\n'
    "  caches.keys().then((ks) => Promise.all(ks.map((k) => caches.delete(k))))\n"
    "    .then(() => self.registration.unregister())));\n",
    encoding="utf-8")

# ── 6. 정적 내보내기 ──────────────────────────────────
for param, folder, listing in (
    ("ticker", "app/stock/[ticker]",
     '  const stocks = JSON.parse(readFileSync("public/data/stocks.json", "utf8"));\n'
     "  return stocks.map((s: { ticker: string }) => ({ ticker: s.ticker }));"),
    ("level", "app/academy/[level]", None),
):
    body = read(f"{folder}/page.tsx")
    write(f"{folder}/client.tsx", body)
    if listing is None:
        levels = re.findall(r'\n  "(\w+)": \{\n    title:', body)
        assert levels, "academy 레벨을 찾지 못함"
        listing = "  return " + str([{"level": v} for v in levels]).replace("'level'", "level").replace("'", '"') + ";"
    head = 'import { readFileSync } from "fs";\n' if "readFileSync" in listing else ""
    write(f"{folder}/page.tsx",
          f'{head}import Client from "./client";\n\n'
          f"export const dynamicParams = false;\n\n"
          f"export function generateStaticParams() {{\n{listing}\n}}\n\n"
          f"export default function Page() {{\n  return <Client />;\n}}\n")

(FRONT / "next.config.js").write_text(
    '/** @type {import(\'next\').NextConfig} */\nmodule.exports = {\n  output: "export",\n};\n', encoding="utf-8")
print("변환 완료")
