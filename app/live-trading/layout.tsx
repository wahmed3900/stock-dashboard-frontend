import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: "Live Trading | StockAI",
  description: "Sign in to view a connected live brokerage account.",
};

export default function LiveTradingLayout({ children }: { children: ReactNode }) {
  return children;
}
