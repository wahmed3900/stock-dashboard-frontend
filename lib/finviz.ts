// Server-side Finviz quote snapshot. Free HTML page; fail gracefully if blocked.

export type FinvizSnapshot = {
  ticker: string;
  price: number | null;
  recom: number | null;
  recomLabel: string | null;
  targetPrice: number | null;
  shortFloat: string | null;
  shortRatio: string | null;
  insiderOwn: string | null;
  insiderTrans: string | null;
  instOwn: string | null;
  marketCap: string | null;
  pe: string | null;
  forwardPe: string | null;
  eps: string | null;
  rsi: string | null;
  beta: string | null;
  sma50: string | null;
  sma200: string | null;
  consensus: string | null;
  aum: string | null;
  expense: string | null;
  category: string | null;
  sponsor: string | null;
  sourceUrl: string;
};

const cache = new Map<string, { at: number; data: FinvizSnapshot }>();
const TTL_MS = 15 * 60 * 1000;

const HEADERS = {
  "User-Agent":
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
  Accept: "text/html,application/xhtml+xml",
};

function strip(html: string): string {
  return html.replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/&#39;/g, "'").replace(/&amp;/g, "&").replace(/\s+/g, " ").trim();
}

function num(raw: string | undefined): number | null {
  if (!raw) return null;
  const n = Number(raw.replace(/[$,%]/g, "").replace(/,/g, ""));
  return Number.isFinite(n) ? n : null;
}

export function recomLabel(recom: number | null): string | null {
  if (recom == null) return null;
  if (recom <= 1.5) return "Strong Buy";
  if (recom <= 2.5) return "Buy";
  if (recom <= 3.5) return "Hold";
  if (recom <= 4.5) return "Sell";
  return "Strong Sell";
}

export function parseFinvizSnapshot(html: string, ticker: string): FinvizSnapshot {
  const pairs = new Map<string, string>();
  const re = /snapshot-td-label[^>]*>([\s\S]*?)<\/div>[\s\S]*?snapshot-td-content[^>]*>([\s\S]*?)<\/div>/gi;
  for (const match of html.matchAll(re)) {
    const label = strip(match[1]);
    const value = strip(match[2]);
    if (label && value && !pairs.has(label)) pairs.set(label, value);
  }
  if (!pairs.size) throw new Error("Finviz snapshot table was not found");

  const consensusMatch = html.match(/Consensus[\s\S]{0,200}?<(?:b|span|div)[^>]*>([^<]{2,20})</i);
  const recom = num(pairs.get("Recom"));
  return {
    ticker: ticker.toUpperCase(),
    price: num(pairs.get("Price")),
    recom,
    recomLabel: recomLabel(recom),
    targetPrice: num(pairs.get("Target Price")),
    shortFloat: pairs.get("Short Float") ?? null,
    shortRatio: pairs.get("Short Ratio") ?? null,
    insiderOwn: pairs.get("Insider Own") ?? null,
    insiderTrans: pairs.get("Insider Trans") ?? null,
    instOwn: pairs.get("Inst Own") ?? null,
    marketCap: pairs.get("Market Cap") ?? null,
    pe: pairs.get("P/E") ?? null,
    forwardPe: pairs.get("Forward P/E") ?? null,
    eps: pairs.get("EPS (ttm)") ?? null,
    rsi: pairs.get("RSI (14)") ?? null,
    beta: pairs.get("Beta") ?? null,
    sma50: pairs.get("SMA50") ?? null,
    sma200: pairs.get("SMA200") ?? null,
    consensus: consensusMatch ? strip(consensusMatch[1]) : recomLabel(recom),
    aum: pairs.get("AUM") ?? null,
    expense: pairs.get("Expense") ?? null,
    category: pairs.get("Category") ?? null,
    sponsor: pairs.get("Sponsor") ?? null,
    sourceUrl: `https://finviz.com/stock?t=${encodeURIComponent(ticker.toUpperCase())}`,
  };
}

export async function fetchFinvizSnapshot(ticker: string): Promise<FinvizSnapshot> {
  const key = ticker.toUpperCase();
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < TTL_MS) return hit.data;

  const url = `https://finviz.com/stock?t=${encodeURIComponent(key)}`;
  const response = await fetch(url, {
    headers: HEADERS,
    redirect: "follow",
    next: { revalidate: 900 },
  });
  if (!response.ok) throw new Error(`Finviz returned ${response.status}`);
  const html = await response.text();
  if (/captcha|access denied|unusual traffic/i.test(html) && !html.includes("snapshot-td-label")) {
    throw new Error("Finviz blocked the snapshot request");
  }
  const data = parseFinvizSnapshot(html, key);
  cache.set(key, { at: Date.now(), data });
  return data;
}
