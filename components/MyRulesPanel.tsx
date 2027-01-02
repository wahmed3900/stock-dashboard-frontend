"use client";

import { useState, type ReactNode } from "react";
import Link from "next/link";
import { BOTS, GUARDRAILS, PASSIVE_INCOME, STAGE_RULES, type StageId } from "@/lib/myRules";

const JUMP = [
  { href: "#paper-bots", label: "Paper bots" },
  { href: "#guardrails", label: "Guardrails" },
  { href: "#stage-rules", label: "By stage" },
  { href: "#passive-income", label: "Passive income" },
];

export function MyRulesDisclaimer() {
  return (
    <aside className="rounded-xl border border-amber-400/20 bg-amber-400/[0.06] px-4 py-3 text-sm leading-relaxed text-amber-100">
      <strong className="font-semibold text-amber-200">Not financial advice.</strong> Educational only.
      Paper-trading rules describe practice-money software. Passive-income notes are personal rules, not a
      recommendation to buy or sell anything. Do your own research.
    </aside>
  );
}

export function StageRules({ stage }: { stage: StageId }) {
  const block = STAGE_RULES[stage];
  return (
    <div className="rounded-xl border border-[#27272a] bg-[#18181b] p-4">
      <p className="text-xs font-semibold uppercase tracking-wide text-[#71717a]">My Rules · this stage</p>
      <h3 className="mt-1 text-sm font-semibold text-white">{block.title}</h3>
      <ul className="mt-2 space-y-1.5 text-sm leading-relaxed text-[#d4d4d8]">
        {block.rules.map((rule) => (
          <li key={rule} className="flex gap-2">
            <span className="mt-2 h-1 w-1 shrink-0 rounded-full bg-zinc-500" aria-hidden />
            <span>{rule}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export default function MyRulesPanel({
  collapsible = false,
  defaultOpen = true,
  showStageMap = true,
  heading = "My Rules",
}: {
  collapsible?: boolean;
  defaultOpen?: boolean;
  showStageMap?: boolean;
  heading?: string;
}) {
  const body = (
    <div className="space-y-6">
      <MyRulesDisclaimer />
      <nav aria-label="Jump to a rules section" className="flex flex-wrap gap-2">
        {JUMP.filter((item) => showStageMap || item.href !== "#stage-rules").map((item) => (
          <a
            key={item.href}
            href={item.href}
            className="rounded-full border border-[#27272a] px-3 py-1 text-xs text-[#d4d4d8] hover:border-zinc-500 hover:text-white"
          >
            {item.label}
          </a>
        ))}
      </nav>

      <section id="paper-bots" className="scroll-mt-6 space-y-4">
        <SectionHead
          kicker="Part 1"
          title="Paper-trading bot rules"
          blurb="Alpaca paper account only. Practice money. These bots never touch live trading servers."
        />
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <Stat label="Account type" value="Paper" hint="Fake money only" />
          <Stat label="Active engines" value="3 bots" hint="Crypto entries paused" />
          <Stat label="Daily kill-switch" value="−3%" hint="Halts new trades" />
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          {BOTS.map((bot) => (
            <BotCard key={bot.name} {...bot} />
          ))}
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
          {GUARDRAILS.map((g) => (
            <Guard key={g.title} title={g.title} text={g.text} />
          ))}
        </div>
      </section>

      {showStageMap && (
        <section id="stage-rules" className="scroll-mt-6 space-y-4">
          <SectionHead
            kicker="AI Trading Agent"
            title="Rules by stage"
            blurb="Same playbook, mapped onto Research → Build → Optimise → Forward Test → Risk → Live Trade."
          />
          <div className="grid gap-3 sm:grid-cols-2">
            {(Object.keys(STAGE_RULES) as StageId[]).map((stage) => (
              <StageRules key={stage} stage={stage} />
            ))}
          </div>
        </section>
      )}

      <section id="passive-income" className="scroll-mt-6 space-y-4">
        <SectionHead
          kicker="Part 2"
          title="Passive-income investing rules"
          blurb="Real-money investing rules. Dividends first. Growth is a small, automatic core."
        />
        <ol className="space-y-3">
          {PASSIVE_INCOME.map((rule) => (
            <RuleStep key={rule.n} n={rule.n} title={rule.title}>
              {rule.text}
            </RuleStep>
          ))}
        </ol>
      </section>

      <MyRulesDisclaimer />
    </div>
  );

  if (!collapsible) {
    return (
      <div id="my-rules" className="space-y-6">
        {body}
      </div>
    );
  }

  return <CollapsibleRules heading={heading} defaultOpen={defaultOpen}>{body}</CollapsibleRules>;
}

function CollapsibleRules({
  heading,
  defaultOpen,
  children,
}: {
  heading: string;
  defaultOpen: boolean;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <details
      id="my-rules"
      open={open}
      onToggle={(e) => setOpen(e.currentTarget.open)}
      className="rounded-2xl border border-[#1e1e24] p-4 sm:p-5"
    >
      <summary className="cursor-pointer list-none">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-[#71717a]">Owner playbook</p>
            <h2 className="mt-1 text-lg font-semibold text-white">{heading}</h2>
            <p className="mt-1 max-w-2xl text-sm text-[#a1a1aa]">
              Paper-bot rules, guardrails, stage checks, and passive-income rules.
            </p>
          </div>
          <div className="flex items-center gap-3">
            <span className="text-xs text-[#a1a1aa]">{open ? "Hide rules" : "Show rules"}</span>
            <Link
              href="/my-rules"
              className="text-xs text-[#a1a1aa] underline hover:text-white"
              onClick={(e) => e.stopPropagation()}
            >
              Open full page
            </Link>
          </div>
        </div>
      </summary>
      <div className="mt-5">{children}</div>
    </details>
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
