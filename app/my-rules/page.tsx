import type { Metadata } from "next";
import AppShell from "@/components/AppShell";
import MyRulesPanel from "@/components/MyRulesPanel";
import { SITE_URL } from "@/lib/site";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: "My Rules | StockAI",
  description:
    "Plain-English paper-trading bot rules and passive-income investing rules. Educational only — not financial advice.",
  alternates: { canonical: "/my-rules" },
};

export default function MyRulesPage() {
  return (
    <AppShell>
      <main className="flex-1 w-full max-w-4xl mx-auto p-4 sm:p-6 space-y-8">
        <header className="space-y-3">
          <p className="text-xs font-semibold uppercase tracking-wide text-[#71717a]">Owner playbook</p>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-white">My Rules</h1>
          <p className="text-[15px] leading-relaxed text-[#a1a1aa] max-w-prose">
            Short, skimmable rules for the paper-trading bots and for real-money passive-income investing.
            The same rules also live on the AI Trading Agent page.
          </p>
        </header>
        <MyRulesPanel />
      </main>
    </AppShell>
  );
}
