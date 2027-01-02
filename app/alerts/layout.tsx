import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: "Price alerts | StockAI",
  description: "Get an email or text when a symbol crosses your price. Price alerts are a StockAI Premium feature.",
};

export default function AlertsLayout({ children }: { children: ReactNode }) {
  return children;
}
