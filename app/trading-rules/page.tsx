import type { Metadata } from "next";
import AppShell from "@/components/AppShell";
import MyRulesPanel from "@/components/MyRulesPanel";
import { SITE_URL } from "@/lib/site";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: "StockAI Trading Rules | StockAI",
  description:
    "Plain-English paper-trading rules and passive-income investing principles. Educational only — not financial advice.",
  alternates: { canonical: "/trading-rules" },
};

export default function TradingRulesPage() {
  return (
    <AppShell>
      <main className="flex-1 w-full max-w-4xl mx-auto p-4 sm:p-6 space-y-8">
        <header className="space-y-3">
          <p className="text-xs font-semibold uppercase tracking-wide text-[#71717a]">StockAI feature</p>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-white">StockAI Trading Rules</h1>
          <p className="text-[15px] leading-relaxed text-[#a1a1aa] max-w-prose">
            Short, skimmable rules for paper trading and passive-income investing. The same rules also live
            on the AI Trading Agent page.
          </p>
        </header>
        <MyRulesPanel />
      </main>
    </AppShell>
  );
}
