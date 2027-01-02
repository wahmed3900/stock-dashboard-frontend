"use client";

import { useEffect, useState } from "react";

type Article = {
  headline: string;
  summary: string;
  source: string;
  url: string;
  datetime: number;
  image?: string;
};

type Props = {
  symbol?: string;
  category?: string;
};

export default function MarketNews({ symbol, category = "general" }: Props) {
  const [articles, setArticles] = useState<Article[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError(null);

    const params = new URLSearchParams();
    if (symbol) params.set("symbol", symbol);
    else params.set("category", category);

    fetch(`/api/news?${params.toString()}`, { signal: controller.signal, cache: "no-store" })
      .then(async (r) => {
        const text = await r.text();
        let data: { articles?: Article[]; detail?: string } | null = null;
        try {
          data = text ? JSON.parse(text) : null;
        } catch {
          data = null;
        }
        if (!r.ok) {
          throw new Error(data?.detail || "News is temporarily unavailable");
        }
        setArticles(Array.isArray(data?.articles) ? data!.articles : []);
      })
      .catch((err) => {
        if (controller.signal.aborted) return;
        setArticles([]);
        setError(err instanceof Error ? err.message : "News is temporarily unavailable");
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });

    return () => controller.abort();
  }, [symbol, category]);

  return (
    <section className="border border-[#1e1e24] rounded-2xl p-6">
      <h2 className="text-lg font-semibold text-white mb-1">
        {symbol ? `${symbol} News` : "Market News"}
      </h2>
      <p className="text-xs text-[#71717a] mb-5">Latest headlines · not financial advice</p>
      {loading && (
        <div className="text-sm text-[#71717a] text-center py-6">Loading news…</div>
      )}
      {!loading && error && (
        <div className="text-sm text-[#a1a1aa] text-center py-6">{error}. Please try again shortly.</div>
      )}
      {!loading && !error && articles.length === 0 && (
        <div className="text-sm text-[#71717a] text-center py-6">
          No recent news for this lookup. Try another symbol, or check back in a few minutes.
        </div>
      )}
      <div className="space-y-3">
        {articles.map((a, i) => (
          <a
            key={`${a.url}-${i}`}
            href={a.url}
            target="_blank"
            rel="noopener noreferrer"
            className="group flex gap-4 rounded-xl border border-[#27272a] bg-[#18181b] p-4 hover:border-zinc-500 transition"
          >
            {a.image && (
              <img
                src={a.image}
                alt=""
                className="w-16 h-16 rounded-lg object-cover shrink-0 bg-zinc-800"
                onError={(e) => (e.currentTarget.style.display = "none")}
              />
            )}
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium text-white leading-snug group-hover:underline line-clamp-2">
                {a.headline}
              </p>
              {a.summary && (
                <p className="mt-1 text-xs text-[#a1a1aa] line-clamp-2">{a.summary}</p>
              )}
              <div className="mt-2 flex items-center gap-2 text-xs text-[#52525b]">
                <span>{a.source}</span>
                {a.datetime ? (
                  <>
                    <span>·</span>
                    <span>{new Date(a.datetime * 1000).toLocaleDateString()}</span>
                  </>
                ) : null}
              </div>
            </div>
          </a>
        ))}
      </div>
    </section>
  );
}
