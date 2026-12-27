"use client";

import { FormEvent, useMemo, useState } from "react";
import AppShell from "@/components/AppShell";
import InsiderFilings from "@/components/InsiderFilings";
import MarketSignals from "@/components/MarketSignals";
import { DEFAULT_SIGNAL_TICKERS } from "@/lib/signalTickers";

const inputCls =
  "w-full rounded-lg border border-[#27272a] bg-[#18181b] px-3 py-2 text-sm text-white focus:outline-none focus:ring-1 focus:ring-zinc-400";

function parseTickers(raw: string): string[] {
  return [...new Set(raw.split(/[\s,]+/).map((t) => t.trim().toUpperCase()).filter((t) => /^[A-Z0-9.-]{1,10}$/.test(t)))];
}

export default function SignalsPage() {
  const [tickers, setTickers] = useState<string[]>([...DEFAULT_SIGNAL_TICKERS]);
  const [input, setInput] = useState("");
  const [selected, setSelected] = useState<string>(DEFAULT_SIGNAL_TICKERS[0]);
  const [days, setDays] = useState(90);

  const active = useMemo(() => (tickers.includes(selected) ? selected : tickers[0] ?? "SPY"), [tickers, selected]);

  function addTickers(e: FormEvent) {
    e.preventDefault();
    const next = parseTickers(input);
    if (!next.length) return;
    setTickers((cur) => [...new Set([...cur, ...next])].slice(0, 12));
    setSelected(next[0]);
    setInput("");
  }

  function resetWatchlist() {
    setTickers([...DEFAULT_SIGNAL_TICKERS]);
    setSelected(DEFAULT_SIGNAL_TICKERS[0]);
  }

  return (
    <AppShell>
      <main className="mx-auto w-full max-w-6xl space-y-6 p-4 sm:p-6">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white">Market Signals</h1>
          <p className="mt-1 max-w-2xl text-sm text-[#a1a1aa]">
            Watch SEC insider buys and sells, a Finviz snapshot, congressional trades, and unusual options flow for each ticker.
            Combined scores are educational only and are not investment advice.
          </p>
        </div>

        <section className="rounded-2xl border border-[#1e1e24] p-4 sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-sm font-semibold text-white">Watchlist</h2>
            <div className="flex flex-wrap gap-2">
              {[30, 60, 90].map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => setDays(n)}
                  className={`rounded-full border px-3 py-1 text-xs ${days === n ? "border-white bg-white text-black" : "border-[#27272a] text-[#a1a1aa] hover:border-zinc-500 hover:text-white"}`}
                >
                  {n} days
                </button>
              ))}
              <button type="button" onClick={resetWatchlist} className="rounded-lg border border-[#27272a] px-3 py-1 text-xs text-[#d4d4d8] hover:border-zinc-500 hover:text-white">
                Reset defaults
              </button>
            </div>
          </div>
          <div className="mt-4 flex flex-wrap gap-2">
            {tickers.map((ticker) => (
              <button
                key={ticker}
                type="button"
                onClick={() => setSelected(ticker)}
                className={`rounded-full border px-3 py-1 text-xs ${active === ticker ? "border-white bg-white text-black" : "border-[#27272a] text-[#a1a1aa] hover:border-zinc-500 hover:text-white"}`}
              >
                {ticker}
              </button>
            ))}
          </div>
          <form onSubmit={addTickers} className="mt-4 flex flex-col gap-2 sm:flex-row">
            <input
              className={inputCls}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Add tickers, e.g. META, AMZN"
              aria-label="Add tickers"
            />
            <button type="submit" className="rounded-lg bg-white px-4 py-2 text-sm font-medium text-black hover:bg-zinc-200">
              Add
            </button>
          </form>
        </section>

        <InsiderFilings ticker={active} days={days} />
        <MarketSignals ticker={active} days={days} />
      </main>
    </AppShell>
  );
}
