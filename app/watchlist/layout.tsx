import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: "Watchlist | StockAI",
  description: "Save symbols and follow their latest prices. Watchlist is a StockAI Premium feature.",
};

export default function WatchlistLayout({ children }: { children: ReactNode }) {
  return children;
}
