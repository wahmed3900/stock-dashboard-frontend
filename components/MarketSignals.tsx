"use client";

import { useEffect, useState } from "react";
import RiskReward from "@/components/RiskReward";
import type { Bias, MarketSignalPayload } from "@/lib/marketSignals";

function money(n: number | null | undefined) {
  if (n == null || !Number.isFinite(n)) return "—";
  return n.toLocaleString("en-US", { style: "currency", currency: "USD", maximumFractionDigits: n >= 100 ? 0 : 2 });
}

function biasCls(bias: Bias) {
  if (bias === "bullish") return "border-emerald-500/30 text-emerald-300";
  if (bias === "bearish") return "border-rose-500/30 text-rose-300";
  if (bias === "neutral") return "border-zinc-600 text-zinc-300";
  return "border-[#27272a] text-[#a1a1aa]";
}

function NotConnected({ title, envName }: { title: string; envName: string }) {
  return (
    <div className="rounded-xl border border-amber-400/20 bg-amber-400/[0.04] p-4">
      <p className="text-sm font-medium text-amber-200">Not connected: add API key</p>
      <p className="mt-1 text-xs leading-relaxed text-[#a1a1aa]">
        {title} needs <code className="text-[#e4e4e7]">{envName}</code> in the Vercel environment. The rest of this page still works.
      </p>
    </div>
  );
}

export default function MarketSignals({
  ticker,
  days = 90,
  showRiskReward = true,
  compact = false,
}: {
  ticker: string;
  days?: number;
  showRiskReward?: boolean;
  compact?: boolean;
}) {
  const [data, setData] = useState<MarketSignalPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError(null);
    setData(null);
    fetch(`/api/signals/${encodeURIComponent(ticker)}?days=${days}`, { signal: controller.signal, cache: "no-store" })
      .then(async (response) => {
        const json = await response.json();
        if (!response.ok) throw new Error(json?.detail ?? "Could not load market signals.");
        setData(json as MarketSignalPayload);
      })
      .catch((reason: unknown) => {
        if (reason instanceof Error && reason.name === "AbortError") return;
        setError(reason instanceof Error ? reason.message : "Could not load market signals.");
      })
      .finally(() => setLoading(false));
    return () => controller.abort();
  }, [ticker, days]);

  const price = data?.finviz.status === "ok" ? data.finviz.data.price : null;

  return (
    <div className="space-y-6">
      <section aria-labelledby={`signal-summary-${ticker}`} className="rounded-2xl border border-[#1e1e24] p-6">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 id={`signal-summary-${ticker}`} className="text-lg font-semibold text-white">
            {compact ? `${ticker} signal summary` : "Combined signal summary"}
          </h2>
          {data && (
            <span className={`rounded-full border px-2.5 py-1 text-xs font-medium capitalize ${biasCls(data.summary.bias)}`}>
              {data.summary.bias}
            </span>
          )}
        </div>
        <p className="mt-1 text-sm text-[#a1a1aa]">
          Simple vote from net insider buying, analyst rating vs price, congressional trades, and unusual call vs put flow.
        </p>
        {loading && <p className="mt-4 text-sm text-[#71717a]">Loading {ticker} signals…</p>}
        {error && <p role="status" className="mt-4 text-sm text-[#a1a1aa]">{error}</p>}
        {data && (
          <ul className="mt-4 divide-y divide-[#27272a]">
            {data.summary.votes.map((vote) => (
              <li key={vote.source} className="flex flex-wrap items-start justify-between gap-3 py-3 text-sm">
                <div>
                  <p className="font-medium text-white">{vote.source}</p>
                  <p className="mt-0.5 text-[#a1a1aa]">{vote.detail}</p>
                </div>
                <span className={`rounded-full border px-2 py-0.5 text-xs capitalize ${biasCls(vote.bias)}`}>{vote.bias}</span>
              </li>
            ))}
          </ul>
        )}
      </section>

      {data && (
        <div className={`grid gap-6 ${compact ? "" : "lg:grid-cols-2"}`}>
          <section className="rounded-2xl border border-[#1e1e24] p-6">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h3 className="text-lg font-semibold text-white">Finviz snapshot</h3>
              <span className="text-xs text-[#71717a]">Free quote page · cached</span>
            </div>
            {data.finviz.status !== "ok" ? (
              <p className="mt-4 text-sm text-[#a1a1aa]">{data.finviz.detail}</p>
            ) : (
              <>
                <dl className="mt-4 grid grid-cols-2 gap-3 text-sm">
                  {finvizStats(data.finviz.data).map((stat) => (
                    <Stat key={stat.label} label={stat.label} value={stat.value} />
                  ))}
                </dl>
                <a href={data.finviz.data.sourceUrl} target="_blank" rel="noopener noreferrer" className="mt-4 inline-block text-xs text-white underline decoration-[#52525b] underline-offset-4 hover:decoration-white">
                  Open Finviz quote ↗
                </a>
              </>
            )}
          </section>

          <section className="rounded-2xl border border-[#1e1e24] p-6">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h3 className="text-lg font-semibold text-white">Quiver Quantitative</h3>
              <span className="text-xs text-[#71717a]">Congress and insider trades</span>
            </div>
            {data.quiver.status === "not_connected" ? (
              <div className="mt-4"><NotConnected title="Quiver Quantitative" envName="QUIVER_API_KEY" /></div>
            ) : data.quiver.status !== "ok" ? (
              <p className="mt-4 text-sm text-[#a1a1aa]">{data.quiver.detail}</p>
            ) : (
              <div className="mt-4 space-y-4">
                {data.quiver.data.congressError && <p className="text-sm text-[#a1a1aa]">{data.quiver.data.congressError}</p>}
                {data.quiver.data.congress.length ? (
                  <ul className="divide-y divide-[#27272a] text-sm">
                    {data.quiver.data.congress.slice(0, compact ? 4 : 8).map((trade, i) => (
                      <li key={`${trade.representative}-${trade.transactionDate}-${i}`} className="py-2">
                        <p className="text-white">{trade.representative || "Member of Congress"} · {trade.transaction || "Trade"}</p>
                        <p className="text-xs text-[#71717a]">{[trade.party, trade.house, trade.transactionDate, trade.range].filter(Boolean).join(" · ")}</p>
                      </li>
                    ))}
                  </ul>
                ) : !data.quiver.data.congressError ? (
                  <p className="text-sm text-[#71717a]">No recent congressional trades for {ticker}.</p>
                ) : null}
                {data.quiver.data.insiderError && <p className="text-sm text-[#a1a1aa]">{data.quiver.data.insiderError}</p>}
              </div>
            )}
          </section>

          <section className={`rounded-2xl border border-[#1e1e24] p-6 ${compact ? "" : "lg:col-span-2"}`}>
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h3 className="text-lg font-semibold text-white">Unusual Whales</h3>
              <span className="text-xs text-[#71717a]">Recent unusual options flow</span>
            </div>
            {data.unusualWhales.status === "not_connected" ? (
              <div className="mt-4"><NotConnected title="Unusual Whales" envName="UNUSUAL_WHALES_API_KEY" /></div>
            ) : data.unusualWhales.status !== "ok" ? (
              <p className="mt-4 text-sm text-[#a1a1aa]">{data.unusualWhales.detail}</p>
            ) : (
              <div className="mt-4 space-y-3">
                <p className="text-sm text-[#d4d4d8]">
                  Call premium {money(data.unusualWhales.data.callPremium)} · Put premium {money(data.unusualWhales.data.putPremium)}
                </p>
                {data.unusualWhales.data.alertsError && <p className="text-sm text-[#a1a1aa]">{data.unusualWhales.data.alertsError}</p>}
                {data.unusualWhales.data.alerts.length ? (
                  <ul className="divide-y divide-[#27272a] text-sm">
                    {data.unusualWhales.data.alerts.slice(0, compact ? 4 : 8).map((alert) => (
                      <li key={alert.id} className="flex flex-wrap justify-between gap-2 py-2">
                        <span className="text-white capitalize">{alert.sentiment} {alert.strike ? `@ ${alert.strike}` : ""}</span>
                        <span className="text-[#a1a1aa]">{money(alert.premium)} {alert.expiry}</span>
                      </li>
                    ))}
                  </ul>
                ) : !data.unusualWhales.data.alertsError ? (
                  <p className="text-sm text-[#71717a]">No recent unusual flow alerts for {ticker}.</p>
                ) : null}
              </div>
            )}
          </section>
        </div>
      )}

      {showRiskReward && <RiskReward defaultEntry={price} />}
    </div>
  );
}

function finvizStats(snap: Extract<MarketSignalPayload["finviz"], { status: "ok" }>["data"]) {
  const rows = [
    { label: "Analyst recom", value: snap.recomLabel ? `${snap.recomLabel} (${snap.recom ?? "—"})` : null },
    { label: "Target price", value: snap.targetPrice != null ? money(snap.targetPrice) : null },
    { label: "Short float", value: snap.shortFloat },
    { label: "Insider own", value: snap.insiderOwn },
    { label: "Insider trans", value: snap.insiderTrans },
    { label: "Market cap", value: snap.marketCap },
    { label: "P/E", value: snap.pe },
    { label: "Forward P/E", value: snap.forwardPe },
    { label: "AUM", value: snap.aum },
    { label: "Expense", value: snap.expense },
    { label: "Category", value: snap.category },
    { label: "Sponsor", value: snap.sponsor },
    { label: "RSI (14)", value: snap.rsi },
    { label: "Beta", value: snap.beta },
  ].filter((row): row is { label: string; value: string } => Boolean(row.value));
  return rows.length ? rows : [{ label: "Price", value: snap.price != null ? money(snap.price) : "—" }];
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl border border-[#1e1e24] p-3">
      <dt className="text-xs text-[#71717a]">{label}</dt>
      <dd className="mt-1 font-medium tabular-nums text-white">{value}</dd>
    </div>
  );
}
