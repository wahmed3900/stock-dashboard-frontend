"use client";

import { useMemo, useState } from "react";
import { computeRiskReward } from "@/lib/riskReward";

const inputCls =
  "w-full rounded-lg border border-[#27272a] bg-[#18181b] px-3 py-2 text-sm text-white focus:outline-none focus:ring-1 focus:ring-zinc-400";

export default function RiskReward({ defaultEntry }: { defaultEntry?: number | null }) {
  const [entry, setEntry] = useState(defaultEntry != null ? String(defaultEntry) : "");
  const [stop, setStop] = useState("");
  const [target, setTarget] = useState("");

  const result = useMemo(() => {
    if (!entry && !stop && !target) return null;
    return computeRiskReward({ entry: Number(entry), stop: Number(stop), target: Number(target) });
  }, [entry, stop, target]);

  return (
    <section aria-labelledby="risk-reward-heading" className="rounded-2xl border border-[#1e1e24] p-6">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 id="risk-reward-heading" className="text-lg font-semibold text-white">Risk to reward</h2>
        <span className="text-xs text-[#71717a]">Flags good at 2:1 or better</span>
      </div>
      <p className="mt-1 text-sm text-[#a1a1aa]">Enter a planned entry, stop, and target. Long or short is inferred from the target.</p>
      <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
        <label className="text-xs text-[#a1a1aa]">
          Entry
          <input className={`${inputCls} mt-1`} inputMode="decimal" value={entry} onChange={(e) => setEntry(e.target.value)} placeholder="100" />
        </label>
        <label className="text-xs text-[#a1a1aa]">
          Stop
          <input className={`${inputCls} mt-1`} inputMode="decimal" value={stop} onChange={(e) => setStop(e.target.value)} placeholder="95" />
        </label>
        <label className="text-xs text-[#a1a1aa]">
          Target
          <input className={`${inputCls} mt-1`} inputMode="decimal" value={target} onChange={(e) => setTarget(e.target.value)} placeholder="110" />
        </label>
      </div>
      {result && "error" in result && (entry || stop || target) && (
        <p role="status" className="mt-3 text-sm text-[#a1a1aa]">{result.error}</p>
      )}
      {result && !("error" in result) && (
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <span className="text-2xl font-semibold tabular-nums text-white">{result.label}</span>
          <span className={`rounded-full border px-2.5 py-1 text-xs font-medium ${result.good ? "border-emerald-500/30 text-emerald-300" : "border-amber-500/30 text-amber-300"}`}>
            {result.good ? "Good · 2:1 or better" : "Below 2:1"}
          </span>
          <span className="text-xs text-[#71717a]">
            {result.side} · risk {result.risk.toFixed(2)} · reward {result.reward.toFixed(2)}
          </span>
        </div>
      )}
    </section>
  );
}
