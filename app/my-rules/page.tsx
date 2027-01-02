import type { Metadata } from "next";
import type { ReactNode } from "react";
import AppShell from "@/components/AppShell";
import { SITE_URL } from "@/lib/site";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: "My Rules | StockAI",
  description:
    "Plain-English paper-trading bot rules and passive-income investing rules. Educational only — not financial advice.",
  alternates: { canonical: "/my-rules" },
};

const JUMP = [
  { href: "#paper-bots", label: "Paper bots" },
  { href: "#guardrails", label: "Guardrails" },
  { href: "#passive-income", label: "Passive income" },
];

export default function MyRulesPage() {
  return (
    <AppShell>
      <main className="flex-1 w-full max-w-4xl mx-auto p-4 sm:p-6 space-y-8">
        <header className="space-y-3">
          <p className="text-xs font-semibold uppercase tracking-wide text-[#71717a]">Owner playbook</p>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-white">My Rules</h1>
          <p className="text-[15px] leading-relaxed text-[#a1a1aa] max-w-prose">
            Short, skimmable rules for the paper-trading bots and for real-money passive-income investing.
            Scan the cards. Jump with the chips.
          </p>
          <nav aria-label="Jump to a rules section" className="flex flex-wrap gap-2">
            {JUMP.map((item) => (
              <a
                key={item.href}
                href={item.href}
                className="rounded-full border border-[#27272a] px-3 py-1 text-xs text-[#d4d4d8] hover:border-zinc-500 hover:text-white"
              >
                {item.label}
              </a>
            ))}
          </nav>
        </header>

        <Disclaimer />

        <section id="paper-bots" className="scroll-mt-6 space-y-4">
          <SectionHead
            kicker="Part 1"
            title="Paper-trading bot rules"
            blurb="Alpaca paper account only. Practice money. These bots never touch live trading servers."
          />

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            <Stat label="Account type" value="Paper" hint="Fake money only" />
            <Stat label="Active engines" value="3 bots" hint="Crypto entries paused" />
            <Stat label="Daily kill-switch" value="−3%" hint="Halts new trades" />
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <BotCard
              name="Bot 1 · Main Trader"
              status="Active"
              tone="active"
              summary="7 big tech/index stocks, long and short, plus SPY/QQQ options."
              rules={[
                "Universe: SPY, QQQ, NVDA, AAPL, MSFT, AMD, TSLA",
                "Picks trades with trend + RSI + 2:1 reward-to-risk + outside signals",
                "Longs: EMA 12 above EMA 26 and price above EMA 100; RSI 50–70",
                "Shorts: EMA 12 below EMA 26 and price below EMA 100; RSI 30–50",
                "Stop about 2%, target about 4%. Skip anything under 2:1 R:R",
                "Bracket orders: entry + stop + target together",
                "Size: 5% of equity per stock, max 3 open stocks",
                "Options: SPY/QQQ only, 1% equity risk, max 1 open",
                "Options: 30–45 DTE, 0.40–0.60 delta; exit at +100% / −50% or ≤7 DTE",
                "Outside signals: SEC Form 4 and Finviz. Bearish blocks longs; bullish blocks shorts",
                "Runs every 15 minutes on weekdays",
              ]}
            />
            <BotCard
              name="Bot 1b · Crypto"
              status="Paused"
              tone="paused"
              summary="BTC, ETH, SOL every 15 minutes, 24/7."
              rules={[
                "New entries are off",
                "Backtests lost money or broke even, so it stays paused",
                "Exits are still watched if anything were open",
                "Max 2 positions when entries are turned back on",
              ]}
            />
            <BotCard
              name="Bot 1c · Macro"
              status="Ideas only"
              tone="ideas"
              summary="Forex and futures scan. Analysis only — no orders."
              rules={[
                "Watches EUR, GBP, JPY plus S&P, Nasdaq, oil, and gold",
                "Weekday morning scan for trade ideas and market context",
                "Alpaca cannot trade forex or futures, so this bot never places orders",
              ]}
            />
            <BotCard
              name="Bot 2 · Politician Copy-Trader"
              status="Active"
              tone="active"
              summary="Copies newly disclosed trades from Rep. Jared Moskowitz."
              rules={[
                "Source: public Capitol Trades filings",
                "5% of equity per copied stock trade",
                "Options copies: up to 2% of equity in premium",
                "Max 10 open copy positions",
                "40% total equity cap across all copied trades",
                "Skips filings more than 60 days old",
                "Sells only lots this bot bought. Never opens short sales",
                "Skips tickers already held or ordered by Bot 1",
              ]}
            />
            <BotCard
              name="Bot 3 · Wheel Options"
              status="Active"
              tone="active"
              summary="Sells cash-secured puts, then covered calls if assigned."
              rules={[
                "Cash-secured puts on tickers under $100",
                "10% of equity per ticker, max 3 tickers",
                "30% total collateral cap; keep at least 10% cash",
                "Covered calls only above adjusted cost basis",
                "Prefers 30–45 DTE and 0.20–0.30 delta",
                "Take profit at 50%. Roll only for a net credit, max 2 rolls",
                "Skip expirations that span earnings; no new trades around FOMC or CPI",
                "Universe: XLF, XLE, EEM, BAC, WFC, SCHW, KO, VZ, PFE, NKE, SLV",
              ]}
            />
            <div className="rounded-2xl border border-[#1e1e24] p-5 space-y-3">
              <h3 className="text-base font-semibold text-white">How the shared paper account is split</h3>
              <ul className="space-y-2 text-sm text-[#d4d4d8]">
                <li>Bot 1: about 16% (stocks + one option)</li>
                <li>Bot 2: up to 40%</li>
                <li>Bot 3: up to 30% collateral</li>
                <li>Cash reserve: at least 10%</li>
              </ul>
              <p className="text-xs text-[#71717a]">Each bot tags its own orders so the budgets stay separate.</p>
            </div>
          </div>
        </section>

        <section id="guardrails" className="scroll-mt-6 space-y-4">
          <SectionHead
            kicker="Safety"
            title="Built-in guardrails"
            blurb="These rules sit above every bot. They exist to keep practice trading contained."
          />
          <div className="grid gap-3 sm:grid-cols-2">
            <Guard
              title="Paper-only lock"
              text="Code rejects any server except the Alpaca paper API. Real money cannot be touched."
            />
            <Guard
              title="Bots don’t clash"
              text="Each bot tags its own orders, tracks its own lots, and skips tickers held by the other bots."
            />
            <Guard
              title="3% daily kill-switch"
              text="If daily equity drops 3%, Bot 1 stops opening new trades for the rest of the day."
            />
            <Guard
              title="No late-day chasing"
              text="Bot 1 stops new stock entries in the last 20 minutes before the close (12:40 PM PT)."
            />
          </div>
        </section>

        <section id="passive-income" className="scroll-mt-6 space-y-4">
          <SectionHead
            kicker="Part 2"
            title="Passive-income investing rules"
            blurb="Real-money investing rules. Dividends first. Growth is a small, automatic core."
          />
          <ol className="space-y-3">
            <RuleStep n={1} title="Dividends first">
              Income comes from dividend REITs: EPR, O, APLE, LTC, DOC. Higher-yield picks: AGNC and GNL.
            </RuleStep>
            <RuleStep n={2} title="70/30 rule">
              About 70% in steadier picks. About 30% in higher-yield, riskier picks.
            </RuleStep>
            <RuleStep n={3} title="Cash first">
              Bills and rent get covered before any new real-money buys.
            </RuleStep>
            <RuleStep n={4} title="One low-cost growth core">
              FXAIX (S&amp;P 500, 0.015% fee, about 1.1% yield) with small automatic buys. FXAIX is for growth.
              REITs are the income engine.
            </RuleStep>
            <RuleStep n={5} title="Reinvest and keep buying">
              Turn on DRIP. Keep buying monthly. First goal: $100/month in dividends.
            </RuleStep>
            <RuleStep n={6} title="Log every trade">
              Write down every trade. Check that these rules were followed.
            </RuleStep>
          </ol>
        </section>

        <Disclaimer />
      </main>
    </AppShell>
  );
}

function Disclaimer() {
  return (
    <aside className="rounded-xl border border-amber-400/20 bg-amber-400/[0.06] px-4 py-3 text-sm leading-relaxed text-amber-100">
      <strong className="font-semibold text-amber-200">Not financial advice.</strong> Educational only.
      Paper-trading rules describe practice-money software. Passive-income notes are personal rules, not a
      recommendation to buy or sell anything. Do your own research.
    </aside>
  );
}

function SectionHead({ kicker, title, blurb }: { kicker: string; title: string; blurb: string }) {
  return (
    <div className="space-y-1">
      <p className="text-xs font-semibold uppercase tracking-wide text-[#71717a]">{kicker}</p>
      <h2 className="text-xl font-semibold text-white">{title}</h2>
      <p className="text-sm leading-relaxed text-[#a1a1aa] max-w-prose">{blurb}</p>
    </div>
  );
}

function Stat({ label, value, hint }: { label: string; value: string; hint: string }) {
  return (
    <div className="rounded-xl border border-[#1e1e24] p-4">
      <p className="text-xs font-medium text-[#71717a]">{label}</p>
      <p className="mt-1 text-lg font-semibold text-white">{value}</p>
      <p className="mt-1 text-xs text-[#a1a1aa]">{hint}</p>
    </div>
  );
}

function BotCard({
  name,
  status,
  tone,
  summary,
  rules,
}: {
  name: string;
  status: string;
  tone: "active" | "paused" | "ideas";
  summary: string;
  rules: string[];
}) {
  const badge =
    tone === "active"
      ? "border-emerald-500/30 text-emerald-300"
      : tone === "paused"
        ? "border-amber-400/30 text-amber-300"
        : "border-zinc-600 text-zinc-300";

  return (
    <article className="rounded-2xl border border-[#1e1e24] p-5 space-y-3">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <h3 className="text-base font-semibold text-white">{name}</h3>
        <span className={`rounded-full border px-2.5 py-0.5 text-xs ${badge}`}>{status}</span>
      </div>
      <p className="text-sm text-[#a1a1aa]">{summary}</p>
      <ul className="space-y-1.5 text-sm leading-relaxed text-[#d4d4d8]">
        {rules.map((rule) => (
          <li key={rule} className="flex gap-2">
            <span className="mt-2 h-1 w-1 shrink-0 rounded-full bg-zinc-500" aria-hidden />
            <span>{rule}</span>
          </li>
        ))}
      </ul>
    </article>
  );
}

function Guard({ title, text }: { title: string; text: string }) {
  return (
    <div className="rounded-2xl border border-[#1e1e24] p-5">
      <h3 className="text-sm font-semibold text-white">{title}</h3>
      <p className="mt-2 text-sm leading-relaxed text-[#a1a1aa]">{text}</p>
    </div>
  );
}

function RuleStep({ n, title, children }: { n: number; title: string; children: ReactNode }) {
  return (
    <li className="flex gap-4 rounded-2xl border border-[#1e1e24] p-5">
      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#18181b] text-sm font-semibold text-white">
        {n}
      </span>
      <div>
        <h3 className="text-base font-semibold text-white">{title}</h3>
        <p className="mt-1 text-sm leading-relaxed text-[#a1a1aa]">{children}</p>
      </div>
    </li>
  );
}
