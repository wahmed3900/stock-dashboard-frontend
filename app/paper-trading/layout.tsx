import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: "Paper Trading | StockAI",
  description: "Review paper-trading positions, signals, and trade history. Practice money only.",
};

export default function PaperTradingLayout({ children }: { children: ReactNode }) {
  return children;
}
