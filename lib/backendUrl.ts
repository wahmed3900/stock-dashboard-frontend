// Shared backend URLs. Browser code should call same-origin Next.js routes so
// CORS and a stale Render fallback cannot break stock, billing, or news.

export const DEFAULT_BACKEND_URL =
  "https://stock-dashboard-backend-634072894074.us-west4.run.app";

// Render still serves Finnhub news at /api/news. It is not a general API host.
export const DEFAULT_NEWS_FALLBACK_URL = "https://stock-bull-bearish.onrender.com";

const RENDER_HOST = "stock-bull-bearish.onrender.com";

export function stripTrailingSlash(url: string): string {
  return url.replace(/\/+$/, "");
}

export function isLegacyRenderApiUrl(url: string | undefined | null): boolean {
  if (!url) return false;
  try {
    return new URL(url).hostname === RENDER_HOST;
  } catch {
    return url.includes(RENDER_HOST);
  }
}

/** Cloud Run (or BACKEND_URL). Never the news-only Render service. */
export function getBackendUrl(): string {
  const candidates = [process.env.BACKEND_URL, process.env.NEXT_PUBLIC_API_URL];
  for (const raw of candidates) {
    const value = raw?.trim();
    if (!value || isLegacyRenderApiUrl(value)) continue;
    // Browser-relative proxies are not valid server fetch bases.
    if (value.startsWith("/")) continue;
    return stripTrailingSlash(value);
  }
  return DEFAULT_BACKEND_URL;
}

export function getNewsFallbackUrl(): string {
  const value = process.env.NEWS_FALLBACK_URL?.trim();
  if (value) return stripTrailingSlash(value);
  return DEFAULT_NEWS_FALLBACK_URL;
}

/**
 * Browser API base. Always same-origin so Cloud Run CORS and an unset
 * NEXT_PUBLIC_API_URL cannot send general calls to the Render news host.
 */
export function getBrowserApiBase(): string {
  return "/api/backend";
}
