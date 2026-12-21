import type { Metadata } from "next";
import PricingPlans from "@/components/PricingPlans";
import { loadPlansCatalog } from "@/lib/loadPlans";

export const metadata: Metadata = {
  title: "Plans | StockAI",
  description: "StockAI Starter is $12/month and Premium is $50/month. New subscribers can try a paid plan for 5 days for $5.",
};

export const revalidate = 60;

export default async function PricingPage() {
  const catalog = await loadPlansCatalog();
  return <PricingPlans initialPlans={catalog.plans} initialTrial={catalog.trial} />;
}
