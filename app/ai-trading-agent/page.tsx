"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useSession } from "next-auth/react";
import AppShell, { SignInCard } from "@/components/AppShell";
import MyRulesPanel, { StageRules } from "@/components/MyRulesPanel";
import TradingViewAlertBuilder from "@/components/TradingViewAlertBuilder";

type Stage = "research" | "build" | "optimize" | "forward_test" | "risk" | "trader";

type Strategy = {
  id: string;
  name: string;
  stage: Stage;
  research: { ideas: string; indicators: string; concepts: string; tickers: string; markets: string };
  build: { pineScript: string; notes: string };
  optimize: { variations: string; assetsTimeframes: string; gate: "pending" | "pass" | "reject"; notes: string };
  forwardTest: { startedAt: string | null; notes: string; tradesRecorded: string; performance: string };
  risk: {
    maxPositionSize: string;
    dailyLossLimit: string;
    maxDrawdown: string;
    decision: "pending" | "approve_live" | "continue_forward";
    notes: string;
  };
  trader: { status: "idle" | "active" | "paused" | "killed" };
};

type Status = {
  alpaca_keys_configured: boolean;
  webhook_secret_configured: boolean;
  mongodb_configured: boolean;
  paper_mode: boolean;
  kill_switch: boolean;
};

type AccountPayload = {
  connected: boolean;
  paper_mode: boolean;
  account?: { equity?: string; cash?: string; buying_power?: string; last_equity?: string; status?: string };
  positions?: { symbol: string; qty: string; market_value: string; unrealized_pl: string }[];
  orders?: { id: string; symbol: string; side: string; qty?: string | null; notional?: string | null; status: string; created_at?: string }[];
};

type LogRow = {
  id?: string;
  receivedAt: string;
  source: string;
  ok: boolean;
  status: number;
  action?: string;
  symbol?: string;
  message: string;
};

const STAGES: { id: Stage; n: number; title: string; blurb: string }[] = [
  { id: "research", n: 1, title: "Research Agent", blurb: "Strategy ideas, indicators, concepts, target tickers and markets." },
  { id: "build", n: 2, title: "Developer AI / Build", blurb: "Pine strategy plus ready-to-paste TradingView alert payloads." },
  { id: "optimize", n: 3, title: "Optimisation Agent", blurb: "Parameter variations, multi-asset tests, pass/reject gate." },
  { id: "forward_test", n: 4, title: "Forward Testing Agent", blurb: "Track the live Alpaca paper-trading run and record results." },
  { id: "risk", n: 5, title: "Risk Management Agent", blurb: "Review metrics and enforce position, daily loss, and drawdown rules." },
  { id: "trader", n: 6, title: "Live Trading Agent", blurb: "Bot status, kill-switch, webhook log, and a test paper trade." },
];

const inputCls =
  "w-full rounded-lg border border-[#27272a] bg-[#18181b] px-3 py-2 text-sm text-white focus:outline-none focus:ring-1 focus:ring-zinc-400";
const btnCls = "rounded-lg bg-white px-4 py-2 text-sm font-medium text-black hover:bg-zinc-200 disabled:opacity-50";
const ghostBtn = "rounded-lg border border-[#27272a] px-3 py-2 text-sm text-[#d4d4d8] hover:border-zinc-500 hover:text-white disabled:opacity-50";

async function api<T>(path: string, init?: { method?: string; body?: unknown }): Promise<T> {
  const res = await fetch(path, {
    method: init?.method ?? "GET",
    headers: { "content-type": "application/json" },
    body: init?.body === undefined ? undefined : JSON.stringify(init.body),
    cache: "no-store",
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(json?.detail ?? `Request failed (${res.status})`);
  return json as T;
}

function money(value?: string) {
  const n = Number(value);
  if (!Number.isFinite(n)) return "—";
  return n.toLocaleString("en-US", { style: "currency", currency: "USD" });
}

export default function AiTradingAgentPage() {
  const { status } = useSession();
  const [origin, setOrigin] = useState("");
  const [strategies, setStrategies] = useState<Strategy[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [draft, setDraft] = useState<Strategy | null>(null);
  const [name, setName] = useState("");
  const [stage, setStage] = useState<Stage>("research");
  const [cfg, setCfg] = useState<Status | null>(null);
  const [account, setAccount] = useState<AccountPayload | null>(null);
  const [logs, setLogs] = useState<LogRow[]>([]);
  const [msg, setMsg] = useState<{ text: string; ok: boolean } | null>(null);
  const [busy, setBusy] = useState(false);
  const [mongoError, setMongoError] = useState<string | null>(null);

  const selected = useMemo(
    () => strategies.find((s) => s.id === selectedId) ?? null,
    [strategies, selectedId],
  );

  const loadStrategies = useCallback(async () => {
    try {
      const r = await api<{ strategies: Strategy[] }>("/api/ai-trading-agent/strategies");
      setStrategies(r.strategies);
      setMongoError(null);
      setSelectedId((cur) => cur ?? r.strategies[0]?.id ?? null);
    } catch (e) {
      setMongoError(e instanceof Error ? e.message : "Could not load strategies");
    }
  }, []);

  const loadOps = useCallback(async () => {
    const [statusRes, accountRes, logRes] = await Promise.allSettled([
      api<Status>("/api/ai-trading-agent/status"),
      api<AccountPayload>("/api/ai-trading-agent/account"),
      api<{ logs: LogRow[] }>("/api/ai-trading-agent/webhook-log"),
    ]);
    if (statusRes.status === "fulfilled") setCfg(statusRes.value);
    if (accountRes.status === "fulfilled") setAccount(accountRes.value);
    else setAccount({ connected: false, paper_mode: true });
    if (logRes.status === "fulfilled") setLogs(logRes.value.logs);
  }, []);

  useEffect(() => {
    setOrigin(window.location.origin);
  }, []);

  useEffect(() => {
    if (status !== "authenticated") return;
    loadStrategies();
    loadOps();
  }, [status, loadStrategies, loadOps]);

  useEffect(() => {
    if (selected) {
      setDraft(selected);
      setStage(selected.stage);
    } else {
      setDraft(null);
    }
  }, [selected]);

  async function createStrategy(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) return;
    setBusy(true);
    setMsg(null);
    try {
      const r = await api<{ strategy: Strategy }>("/api/ai-trading-agent/strategies", {
        method: "POST",
        body: { name: name.trim() },
      });
      setName("");
      await loadStrategies();
      setSelectedId(r.strategy.id);
    } catch (e) {
      setMsg({ text: e instanceof Error ? e.message : "Could not create strategy", ok: false });
    } finally {
      setBusy(false);
    }
  }

  async function saveDraft(nextStage?: Stage) {
    if (!draft) return;
    setBusy(true);
    setMsg(null);
    try {
      const payload = { ...draft, stage: nextStage ?? draft.stage };
      const r = await api<{ strategy: Strategy }>(`/api/ai-trading-agent/strategies/${draft.id}`, {
        method: "PATCH",
        body: payload,
      });
      setStrategies((cur) => cur.map((s) => (s.id === r.strategy.id ? r.strategy : s)));
      setDraft(r.strategy);
      setStage(r.strategy.stage);
      setMsg({ text: "Strategy saved", ok: true });
    } catch (e) {
      setMsg({ text: e instanceof Error ? e.message : "Could not save strategy", ok: false });
    } finally {
      setBusy(false);
    }
  }

  async function removeStrategy() {
    if (!draft || !confirm(`Delete ${draft.name}?`)) return;
    setBusy(true);
    try {
      await api(`/api/ai-trading-agent/strategies/${draft.id}`, { method: "DELETE" });
      setSelectedId(null);
      await loadStrategies();
    } catch (e) {
      setMsg({ text: e instanceof Error ? e.message : "Could not delete strategy", ok: false });
    } finally {
      setBusy(false);
    }
  }

  async function toggleKillSwitch(paused: boolean) {
    setBusy(true);
    setMsg(null);
    try {
      await api("/api/ai-trading-agent/kill-switch", { method: "POST", body: { paused } });
      await loadOps();
      setMsg({ text: paused ? "Trading paused" : "Trading resumed", ok: true });
    } catch (e) {
      setMsg({ text: e instanceof Error ? e.message : "Could not update kill-switch", ok: false });
    } finally {
      setBusy(false);
    }
  }

  async function sendTestOrder() {
    if (!confirm("Send a $1 AAPL paper-trading test order to Alpaca?")) return;
    setBusy(true);
    setMsg(null);
    try {
      await api("/api/ai-trading-agent/test-order", { method: "POST", body: { ticker: "AAPL", notional: 1 } });
      await loadOps();
      setMsg({ text: "Test paper order submitted", ok: true });
    } catch (e) {
      setMsg({ text: e instanceof Error ? e.message : "Test order failed", ok: false });
    } finally {
      setBusy(false);
    }
  }

  if (status === "loading") {
    return (
      <AppShell>
        <main className="mx-auto w-full max-w-6xl space-y-6 p-4 sm:p-6">
          <div className="p-8 text-center text-[#a1a1aa]">Loading…</div>
          <MyRulesPanel collapsible defaultOpen={false} heading="StockAI Trading Rules" />
        </main>
      </AppShell>
    );
  }
  if (status !== "authenticated") {
    return (
      <AppShell>
        <main className="mx-auto w-full max-w-6xl space-y-6 p-4 sm:p-6">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-white">AI Trading Agent</h1>
            <p className="mt-1 max-w-2xl text-sm text-[#a1a1aa]">
              Walk a strategy through research, paper testing, and risk checks. Sign in to open the workspace.
            </p>
          </div>
          <SignInCard
            what="use the AI Trading Agent"
            detail="Sign in with Google to create a strategy, paper-trade it, and review the risk checks."
          />
          <MyRulesPanel collapsible defaultOpen={false} heading="StockAI Trading Rules" />
        </main>
      </AppShell>
    );
  }

  const stageIndex = STAGES.findIndex((s) => s.id === stage);

  return (
    <AppShell>
      <main className="mx-auto w-full max-w-6xl space-y-6 p-4 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-white">AI Trading Agent</h1>
            <p className="mt-1 max-w-2xl text-sm text-[#a1a1aa]">
              Research → Build → Optimise → Forward Test → Risk → Live Trade. Strategies stay on Alpaca paper trading
              until you explicitly configure otherwise.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <span className={`rounded-full border px-2.5 py-1 text-xs ${cfg?.paper_mode !== false ? "border-emerald-500/30 text-emerald-300" : "border-amber-500/30 text-amber-300"}`}>
              {cfg?.paper_mode !== false ? "Paper mode" : "Live mode"}
            </span>
            <span className={`rounded-full border px-2.5 py-1 text-xs ${cfg?.kill_switch ? "border-red-500/30 text-red-300" : "border-zinc-600 text-zinc-300"}`}>
              {cfg?.kill_switch ? "Kill-switch ON" : "Kill-switch off"}
            </span>
          </div>
        </div>

        {msg && (
          <div className={`rounded-lg border px-4 py-2 text-sm ${msg.ok ? "border-emerald-800 bg-emerald-950/40 text-emerald-300" : "border-red-800 bg-red-950/40 text-red-300"}`}>
            {msg.text}
          </div>
        )}

        {process.env.NODE_ENV === "development" ? (
          <section className="rounded-2xl border border-[#1e1e24] p-4 sm:p-5">
            <h2 className="text-sm font-semibold uppercase tracking-wide text-[#a1a1aa]">Developer setup</h2>
            <ul className="mt-3 grid gap-2 text-sm text-[#d4d4d8] sm:grid-cols-2">
              <li>{cfg?.alpaca_keys_configured ? "✓" : "○"} Set <code>ALPACA_API_KEY</code> and <code>ALPACA_SECRET_KEY</code> in Vercel</li>
              <li>{cfg?.webhook_secret_configured ? "✓" : "○"} Set <code>TRADINGVIEW_WEBHOOK_SECRET</code> in Vercel</li>
              <li>{cfg?.paper_mode !== false ? "✓" : "○"} Keep paper mode on (`ALPACA_PAPER=true` is optional; paper is the default)</li>
              <li>{cfg?.mongodb_configured ? "✓" : "○"} Set <code>MONGODB_URI</code> so strategies and webhook logs persist</li>
              <li>○ Paste <code>{origin || "https://your-domain"}/api/tradingview/webhook</code> into the TradingView alert webhook URL</li>
              <li>○ Put the generated JSON in the alert message and replace the secret placeholder</li>
            </ul>
          </section>
        ) : (
          <section className="rounded-2xl border border-[#1e1e24] p-4 sm:p-5">
            <h2 className="text-sm font-semibold text-white">How to use this workspace</h2>
            <p className="mt-2 max-w-prose text-sm leading-relaxed text-[#a1a1aa]">
              Create a strategy, then move it through the six stages. Paper mode stays on unless the account owner
              turns it off. If a connection is missing, the status cards below will say so.
            </p>
          </section>
        )}

        <section className="grid gap-4 lg:grid-cols-[240px_1fr]">
          <div className="space-y-3 rounded-2xl border border-[#1e1e24] p-4">
            <h2 className="text-sm font-semibold text-white">Strategies</h2>
            <form onSubmit={createStrategy} className="space-y-2">
              <input className={inputCls} value={name} onChange={(e) => setName(e.target.value)} placeholder="New strategy name" />
              <button className={`${btnCls} w-full`} disabled={busy}>Create</button>
            </form>
            {mongoError && <p className="text-xs text-amber-300">{mongoError}</p>}
            <div className="space-y-1">
              {strategies.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setSelectedId(s.id)}
                  className={`block w-full rounded-lg px-3 py-2 text-left text-sm ${selectedId === s.id ? "bg-[#18181b] text-white" : "text-[#a1a1aa] hover:bg-[#18181b]"}`}
                >
                  <span className="block font-medium">{s.name}</span>
                  <span className="text-xs uppercase tracking-wide text-[#71717a]">{s.stage.replace("_", " ")}</span>
                </button>
              ))}
              {!strategies.length && !mongoError && <p className="text-xs text-[#71717a]">No strategies yet.</p>}
            </div>
          </div>

          <div className="space-y-4">
            <div className="grid gap-2 sm:grid-cols-3 lg:grid-cols-6">
              {STAGES.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setStage(s.id)}
                  className={`rounded-xl border p-3 text-left ${stage === s.id ? "border-white bg-[#18181b]" : "border-[#1e1e24] hover:border-zinc-600"}`}
                >
                  <p className="text-[10px] font-semibold uppercase tracking-wide text-[#71717a]">Stage {s.n}</p>
                  <p className="mt-1 text-xs font-medium text-white">{s.title}</p>
                </button>
              ))}
            </div>

            <div className="rounded-2xl border border-[#1e1e24] p-4 sm:p-5">
              <h2 className="text-lg font-semibold text-white">{STAGES[stageIndex]?.title}</h2>
              <p className="mt-1 text-sm text-[#a1a1aa]">{STAGES[stageIndex]?.blurb}</p>
              <div className="mt-3">
                <StageRules stage={stage} />
              </div>

              {!draft ? (
                <p className="mt-4 text-sm text-[#71717a]">Create or select a strategy to edit this stage.</p>
              ) : (
                <div className="mt-4 space-y-4">
                  {stage === "research" && (
                    <div className="grid gap-3 sm:grid-cols-2">
                      {([
                        ["ideas", "Strategy ideas"],
                        ["indicators", "Indicators"],
                        ["concepts", "Concepts"],
                        ["tickers", "Target tickers"],
                        ["markets", "Markets"],
                      ] as const).map(([key, label]) => (
                        <label key={key} className={`space-y-1 text-xs text-[#a1a1aa] ${key === "ideas" ? "sm:col-span-2" : ""}`}>
                          {label}
                          <textarea
                            className={`${inputCls} min-h-[80px]`}
                            value={draft.research[key]}
                            onChange={(e) => setDraft({ ...draft, research: { ...draft.research, [key]: e.target.value } })}
                          />
                        </label>
                      ))}
                    </div>
                  )}

                  {stage === "build" && (
                    <div className="space-y-4">
                      <label className="block space-y-1 text-xs text-[#a1a1aa]">
                        Pine strategy
                        <textarea
                          className={`${inputCls} min-h-[160px] font-mono`}
                          value={draft.build.pineScript}
                          onChange={(e) => setDraft({ ...draft, build: { ...draft.build, pineScript: e.target.value } })}
                          placeholder="Paste or write your TradingView Pine strategy here"
                        />
                      </label>
                      <label className="block space-y-1 text-xs text-[#a1a1aa]">
                        Build notes
                        <textarea
                          className={`${inputCls} min-h-[70px]`}
                          value={draft.build.notes}
                          onChange={(e) => setDraft({ ...draft, build: { ...draft.build, notes: e.target.value } })}
                        />
                      </label>
                      {origin && <TradingViewAlertBuilder origin={origin} />}
                    </div>
                  )}

                  {stage === "optimize" && (
                    <div className="space-y-3">
                      <label className="block space-y-1 text-xs text-[#a1a1aa]">
                        Parameter variations
                        <textarea className={`${inputCls} min-h-[80px]`} value={draft.optimize.variations} onChange={(e) => setDraft({ ...draft, optimize: { ...draft.optimize, variations: e.target.value } })} />
                      </label>
                      <label className="block space-y-1 text-xs text-[#a1a1aa]">
                        Assets / timeframes tested
                        <textarea className={`${inputCls} min-h-[70px]`} value={draft.optimize.assetsTimeframes} onChange={(e) => setDraft({ ...draft, optimize: { ...draft.optimize, assetsTimeframes: e.target.value } })} />
                      </label>
                      <label className="block space-y-1 text-xs text-[#a1a1aa]">
                        Notes
                        <textarea className={`${inputCls} min-h-[70px]`} value={draft.optimize.notes} onChange={(e) => setDraft({ ...draft, optimize: { ...draft.optimize, notes: e.target.value } })} />
                      </label>
                      <div className="flex flex-wrap gap-2">
                        <button type="button" className={btnCls} onClick={() => setDraft({ ...draft, optimize: { ...draft.optimize, gate: "pass" } })}>Pass</button>
                        <button type="button" className={ghostBtn} onClick={() => setDraft({ ...draft, optimize: { ...draft.optimize, gate: "reject" } })}>Reject / refine</button>
                        <span className="self-center text-xs uppercase tracking-wide text-[#a1a1aa]">Gate: {draft.optimize.gate}</span>
                      </div>
                    </div>
                  )}

                  {stage === "forward_test" && (
                    <div className="space-y-3">
                      <p className="text-sm text-[#a1a1aa]">
                        Forward testing runs on Alpaca Paper Trading. Record fills from the webhook log and the paper account below.
                      </p>
                      <label className="block space-y-1 text-xs text-[#a1a1aa]">
                        Trades recorded
                        <textarea className={`${inputCls} min-h-[70px]`} value={draft.forwardTest.tradesRecorded} onChange={(e) => setDraft({ ...draft, forwardTest: { ...draft.forwardTest, tradesRecorded: e.target.value } })} />
                      </label>
                      <label className="block space-y-1 text-xs text-[#a1a1aa]">
                        Forward performance
                        <textarea className={`${inputCls} min-h-[70px]`} value={draft.forwardTest.performance} onChange={(e) => setDraft({ ...draft, forwardTest: { ...draft.forwardTest, performance: e.target.value } })} />
                      </label>
                      <label className="block space-y-1 text-xs text-[#a1a1aa]">
                        Notes
                        <textarea className={`${inputCls} min-h-[70px]`} value={draft.forwardTest.notes} onChange={(e) => setDraft({ ...draft, forwardTest: { ...draft.forwardTest, notes: e.target.value } })} />
                      </label>
                      <button
                        type="button"
                        className={ghostBtn}
                        onClick={() => setDraft({ ...draft, forwardTest: { ...draft.forwardTest, startedAt: draft.forwardTest.startedAt ?? new Date().toISOString() } })}
                      >
                        {draft.forwardTest.startedAt ? `Started ${new Date(draft.forwardTest.startedAt).toLocaleString()}` : "Mark forward test started"}
                      </button>
                    </div>
                  )}

                  {stage === "risk" && (
                    <div className="space-y-3">
                      <div className="grid gap-3 sm:grid-cols-3">
                        <label className="space-y-1 text-xs text-[#a1a1aa]">
                          Max position size (USD)
                          <input className={inputCls} value={draft.risk.maxPositionSize} onChange={(e) => setDraft({ ...draft, risk: { ...draft.risk, maxPositionSize: e.target.value } })} />
                        </label>
                        <label className="space-y-1 text-xs text-[#a1a1aa]">
                          Daily loss limit %
                          <input className={inputCls} value={draft.risk.dailyLossLimit} onChange={(e) => setDraft({ ...draft, risk: { ...draft.risk, dailyLossLimit: e.target.value } })} />
                        </label>
                        <label className="space-y-1 text-xs text-[#a1a1aa]">
                          Max drawdown %
                          <input className={inputCls} value={draft.risk.maxDrawdown} onChange={(e) => setDraft({ ...draft, risk: { ...draft.risk, maxDrawdown: e.target.value } })} />
                        </label>
                      </div>
                      <label className="block space-y-1 text-xs text-[#a1a1aa]">
                        Risk notes
                        <textarea className={`${inputCls} min-h-[70px]`} value={draft.risk.notes} onChange={(e) => setDraft({ ...draft, risk: { ...draft.risk, notes: e.target.value } })} />
                      </label>
                      <div className="flex flex-wrap gap-2">
                        <button type="button" className={btnCls} onClick={() => setDraft({ ...draft, risk: { ...draft.risk, decision: "approve_live" } })}>Approve for Live</button>
                        <button type="button" className={ghostBtn} onClick={() => setDraft({ ...draft, risk: { ...draft.risk, decision: "continue_forward" } })}>Continue Forward Testing</button>
                        <span className="self-center text-xs uppercase tracking-wide text-[#a1a1aa]">Decision: {draft.risk.decision.replace("_", " ")}</span>
                      </div>
                    </div>
                  )}

                  {stage === "trader" && (
                    <div className="space-y-3">
                      <label className="space-y-1 text-xs text-[#a1a1aa]">
                        Bot status
                        <select
                          className={inputCls}
                          value={draft.trader.status}
                          onChange={(e) => setDraft({ ...draft, trader: { status: e.target.value as Strategy["trader"]["status"] } })}
                        >
                          <option value="idle">Idle</option>
                          <option value="active">Active</option>
                          <option value="paused">Paused</option>
                          <option value="killed">Killed</option>
                        </select>
                      </label>
                      <p className="text-sm text-[#a1a1aa]">
                        Use the kill-switch and test order controls below to pause execution or verify the paper-trading path.
                      </p>
                    </div>
                  )}

                  <div className="flex flex-wrap gap-2">
                    <button type="button" className={btnCls} disabled={busy} onClick={() => saveDraft()}>Save stage</button>
                    {stageIndex < STAGES.length - 1 && (
                      <button
                        type="button"
                        className={ghostBtn}
                        disabled={busy || (stage === "optimize" && draft.optimize.gate !== "pass") || (stage === "risk" && draft.risk.decision !== "approve_live")}
                        onClick={() => saveDraft(STAGES[stageIndex + 1].id)}
                      >
                        Save and advance
                      </button>
                    )}
                    <button type="button" className={ghostBtn} disabled={busy} onClick={removeStrategy}>Delete</button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </section>

        {stage === "build" && !draft && origin && <TradingViewAlertBuilder origin={origin} />}

        <section className="grid gap-4 lg:grid-cols-2">
          <div className="rounded-2xl border border-[#1e1e24] p-4 sm:p-5">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-semibold text-white">Alpaca paper account</h2>
              <button type="button" className={ghostBtn} onClick={loadOps}>Refresh</button>
            </div>
            {account?.connected && account.account ? (
              <div className="mt-4 grid grid-cols-2 gap-3">
                <div className="rounded-lg border border-[#27272a] p-3"><p className="text-xs text-[#71717a]">Equity</p><p className="text-white">{money(account.account.equity)}</p></div>
                <div className="rounded-lg border border-[#27272a] p-3"><p className="text-xs text-[#71717a]">Buying power</p><p className="text-white">{money(account.account.buying_power)}</p></div>
                <div className="rounded-lg border border-[#27272a] p-3"><p className="text-xs text-[#71717a]">Cash</p><p className="text-white">{money(account.account.cash)}</p></div>
                <div className="rounded-lg border border-[#27272a] p-3"><p className="text-xs text-[#71717a]">Status</p><p className="text-white">{account.account.status ?? "—"}</p></div>
              </div>
            ) : (
              <p className="mt-3 text-sm text-[#a1a1aa]">Alpaca is not connected yet. Add paper API keys in Vercel, then refresh.</p>
            )}
            <h3 className="mt-5 text-sm font-semibold text-white">Open positions</h3>
            <div className="mt-2 space-y-1 text-sm">
              {(account?.positions ?? []).length === 0 && <p className="text-[#71717a]">No open positions</p>}
              {(account?.positions ?? []).map((p) => (
                <div key={p.symbol} className="flex justify-between rounded-lg bg-[#18181b] px-3 py-2">
                  <span className="font-mono text-white">{p.symbol}</span>
                  <span className="text-[#a1a1aa]">{p.qty} · {money(p.market_value)}</span>
                </div>
              ))}
            </div>
            <h3 className="mt-5 text-sm font-semibold text-white">Recent orders</h3>
            <div className="mt-2 space-y-1 text-sm">
              {(account?.orders ?? []).slice(0, 8).map((o) => (
                <div key={o.id} className="flex justify-between rounded-lg bg-[#18181b] px-3 py-2">
                  <span className="font-mono text-white">{o.symbol} {o.side}</span>
                  <span className="text-[#a1a1aa]">{o.status}</span>
                </div>
              ))}
              {(account?.orders ?? []).length === 0 && <p className="text-[#71717a]">No recent orders</p>}
            </div>
          </div>

          <div className="space-y-4">
            <div className="rounded-2xl border border-[#1e1e24] p-4 sm:p-5">
              <h2 className="text-base font-semibold text-white">Trader controls</h2>
              <p className="mt-1 text-sm text-[#a1a1aa]">Pause blocks TradingView webhooks and test orders before they reach Alpaca.</p>
              <div className="mt-3">
                <StageRules stage="trader" />
              </div>
              <div className="mt-4 flex flex-wrap gap-2">
                {cfg?.kill_switch ? (
                  <button type="button" className={btnCls} disabled={busy} onClick={() => toggleKillSwitch(false)}>Resume trading</button>
                ) : (
                  <button type="button" className="rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white hover:bg-red-500 disabled:opacity-50" disabled={busy} onClick={() => toggleKillSwitch(true)}>
                    Emergency pause
                  </button>
                )}
                <button type="button" className={ghostBtn} disabled={busy} onClick={sendTestOrder}>Send Test Paper Order</button>
              </div>
            </div>

            <div className="rounded-2xl border border-[#1e1e24] p-4 sm:p-5">
              <h2 className="text-base font-semibold text-white">Webhook execution log</h2>
              <div className="mt-3 max-h-80 space-y-2 overflow-y-auto text-sm">
                {logs.length === 0 && <p className="text-[#71717a]">No webhook events yet.</p>}
                {logs.map((log, i) => (
                  <div key={log.id ?? `${log.receivedAt}-${i}`} className="rounded-lg bg-[#18181b] px-3 py-2">
                    <div className="flex justify-between gap-2">
                      <span className={log.ok ? "text-emerald-300" : "text-red-300"}>{log.ok ? "OK" : "Blocked"} · {log.status}</span>
                      <span className="text-xs text-[#71717a]">{new Date(log.receivedAt).toLocaleString()}</span>
                    </div>
                    <p className="text-[#d4d4d8]">{log.symbol ?? "—"} {log.action ?? ""} · {log.message}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>

        <MyRulesPanel collapsible defaultOpen={false} heading="StockAI Trading Rules" />
      </main>
    </AppShell>
  );
}
