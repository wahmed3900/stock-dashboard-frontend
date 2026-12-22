import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: "AI Trading Agent | StockAI",
  description: "Research, build, optimise, forward-test, and paper-trade TradingView strategies through Alpaca.",
};

export default function AiTradingAgentLayout({ children }: { children: ReactNode }) {
  return children;
}
