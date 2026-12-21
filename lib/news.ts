import { getBackendUrl, getNewsFallbackUrl } from "@/lib/backendUrl";

export type NewsArticle = {
  headline: string;
  summary: string;
  source: string;
  url: string;
  datetime: number;
  image?: string;
};

export type NewsQuery = {
  symbol?: string;
  category?: string;
  headlines?: boolean;
  limit?: number;
};

const SYMBOL_RE = /^[A-Za-z0-9^=.\-]{1,20}$/;
const CATEGORIES = new Set(["general", "forex", "crypto", "merger"]);
const TIMEOUT_MS = 15_000;

export function normalizeSymbol(raw: string | null | undefined): string | null {
  const symbol = (raw ?? "").trim().toUpperCase();
  if (!symbol || !SYMBOL_RE.test(symbol)) return null;
  return symbol;
}

export function normalizeCategory(raw: string | null | undefined): string {
  const category = (raw ?? "general").trim().toLowerCase();
  return CATEGORIES.has(category) ? category : "general";
}

function asNumber(value: unknown): number {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string" && value.trim() && Number.isFinite(+value)) return +value;
  return 0;
}

function asString(value: unknown): string {
  return typeof value === "string" ? value : "";
}

export function normalizeArticle(raw: unknown): NewsArticle | null {
  if (!raw || typeof raw !== "object") return null;
  const item = raw as Record<string, unknown>;
  const headline = asString(item.headline || item.title).trim();
  const url = asString(item.url || item.link).trim();
  if (!headline || !url) return null;
  const image = asString(item.image || item.image_url).trim();
  return {
    headline,
    summary: asString(item.summary || item.description).trim(),
    source: asString(item.source || item.publisher).trim() || "News",
    url,
    datetime: asNumber(item.datetime || item.published_at || item.publishedAt),
    ...(image ? { image } : {}),
  };
}

export function extractArticles(payload: unknown): NewsArticle[] {
  const root = payload && typeof payload === "object" ? (payload as Record<string, unknown>) : null;
  const list = Array.isArray(payload)
    ? payload
    : Array.isArray(root?.articles)
      ? root!.articles
      : Array.isArray(root?.news)
        ? root!.news
        : Array.isArray(root?.headlines)
          ? root!.headlines
          : Array.isArray(root?.data)
            ? root!.data
            : [];
  return list.map(normalizeArticle).filter((a): a is NewsArticle => a != null);
}

async function fetchJson(url: string): Promise<{ ok: boolean; status: number; data: unknown }> {
  const res = await fetch(url, {
    headers: { Accept: "application/json" },
    cache: "no-store",
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  const text = await res.text();
  let data: unknown = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = null;
  }
  return { ok: res.ok, status: res.status, data };
}

function cloudRunNewsUrl(query: NewsQuery): string | null {
  const backend = getBackendUrl();
  const limit = query.limit && query.limit > 0 ? Math.min(50, Math.floor(query.limit)) : undefined;
  const limitQs = limit ? `?limit=${limit}` : "";

  if (query.symbol) {
    const path = encodeURIComponent(query.symbol).replace(/%5E/gi, "^").replace(/%3D/gi, "=");
    const suffix = query.headlines ? "/headlines" : "";
    return `${backend}/api/news/${path}${suffix}${limitQs}`;
  }

  // Cloud Run exposes path-style news only. Category feeds use the symbol slot
  // ("general", "crypto", ...) and fall through to the query-style fallback.
  if (query.category) {
    return `${backend}/api/news/${encodeURIComponent(query.category)}${limitQs}`;
  }
  return null;
}

function fallbackNewsUrl(query: NewsQuery): string {
  const base = getNewsFallbackUrl();
  const params = new URLSearchParams();
  if (query.symbol) params.set("symbol", query.symbol);
  else params.set("category", query.category || "general");
  return `${base}/api/news?${params.toString()}`;
}

export async function loadNews(query: NewsQuery): Promise<{
  articles: NewsArticle[];
  source: "backend" | "fallback";
}> {
  const primary = cloudRunNewsUrl(query);
  if (primary) {
    try {
      const result = await fetchJson(primary);
      if (result.ok) {
        return { articles: extractArticles(result.data), source: "backend" };
      }
      console.error(`[news] Cloud Run returned ${result.status} for ${primary}`);
    } catch (err) {
      console.error("[news] Cloud Run news request failed", err);
    }
  }

  const fallback = fallbackNewsUrl(query);
  const result = await fetchJson(fallback);
  if (!result.ok) {
    throw new Error(`News fallback returned ${result.status}`);
  }
  return { articles: extractArticles(result.data), source: "fallback" };
}
