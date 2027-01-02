import Link from "next/link";
import AppShell from "@/components/AppShell";

export default function NotFound() {
  return (
    <AppShell>
      <main className="mx-auto w-full max-w-4xl space-y-6 p-4 sm:p-6">
        <div className="rounded-2xl border border-[#1e1e24] p-6 sm:p-8">
          <h1 className="text-2xl font-bold tracking-tight text-white">Page not found</h1>
          <p className="mt-2 max-w-prose text-sm leading-relaxed text-[#a1a1aa]">
            That address is not a StockAI page. Open the dashboard, or pick a market from the Markets page.
          </p>
          <div className="mt-5 flex flex-wrap gap-3">
            <Link href="/" className="rounded-lg bg-white px-4 py-2 text-sm font-medium text-black hover:bg-zinc-200">
              Back to dashboard
            </Link>
            <Link href="/stock" className="rounded-lg border border-[#27272a] px-4 py-2 text-sm text-white hover:border-zinc-500">
              Browse markets
            </Link>
          </div>
        </div>
      </main>
    </AppShell>
  );
}
