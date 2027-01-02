import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: "Crypto Trading | StockAI",
  description: "Sign in to view a connected crypto trading account.",
};

export default function CryptoLayout({ children }: { children: ReactNode }) {
  return children;
}
