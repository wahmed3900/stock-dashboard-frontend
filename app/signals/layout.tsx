import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: "Market Signals | StockAI",
  description: "SEC insider trades, Finviz snapshots, congressional activity, and options flow for a ticker watchlist.",
};

export default function SignalsLayout({ children }: { children: ReactNode }) {
  return children;
}
