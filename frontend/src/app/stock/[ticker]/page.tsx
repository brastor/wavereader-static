import { readFileSync } from "fs";
import Client from "./client";

export const dynamicParams = false;

export function generateStaticParams() {
  const stocks = JSON.parse(readFileSync("public/data/stocks.json", "utf8"));
  return stocks.map((s: { ticker: string }) => ({ ticker: s.ticker }));
}

export default function Page() {
  return <Client />;
}
