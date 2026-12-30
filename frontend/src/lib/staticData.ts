// 백엔드 API 경로를 public/data/*.json 으로 바꿔 응답한다.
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
  const parts = url.pathname.replace(/^\/api\/v1\//, "").split("/").map(decodeURIComponent);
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
