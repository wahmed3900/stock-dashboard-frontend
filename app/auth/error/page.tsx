import type { Metadata } from "next";
import Link from "next/link";
import AppShell from "@/components/AppShell";

export const metadata: Metadata = {
  title: "Sign-in problem | StockAI",
  description: "StockAI could not complete sign-in. You can go back to the dashboard and try again.",
};

export default function AuthErrorPage() {
  return (
    <AppShell>
      <main className="mx-auto w-full max-w-4xl space-y-6 p-4 sm:p-6">
        <div className="rounded-2xl border border-[#1e1e24] p-6 sm:p-8">
          <h1 className="text-2xl font-bold tracking-tight text-white">Sign-in didn&apos;t finish</h1>
          <p className="mt-2 max-w-prose text-sm leading-relaxed text-[#a1a1aa]">
            StockAI could not complete Google sign-in. Go back to the dashboard and try again in a moment.
            You can still look up symbols without an account.
          </p>
          <Link
            href="/"
            className="mt-5 inline-block rounded-lg bg-white px-4 py-2 text-sm font-medium text-black hover:bg-zinc-200"
          >
            Back to dashboard
          </Link>
        </div>
      </main>
    </AppShell>
  );
}
