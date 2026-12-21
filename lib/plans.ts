export type Plan = {
  id: string;
  name: string;
  price: number;
  interval: string;
  tier: string;
  stripe_price_id?: string | null;
};

export type Trial = { days: number; fee: number; currency: string };

export type PlansCatalog = {
  plans: Plan[];
  trial: Trial | null;
};

/** Shown immediately on /pricing so SSR and slow /api/plans never render "…". */
export const FALLBACK_PLANS: Plan[] = [
  { id: "pro", name: "StockAI Starter", price: 1200, interval: "month", tier: "pro", stripe_price_id: "" },
  { id: "premium", name: "StockAI Premium", price: 5000, interval: "month", tier: "premium", stripe_price_id: "" },
];

export const FALLBACK_TRIAL: Trial = { days: 5, fee: 500, currency: "usd" };

export function findPlan(plans: Plan[], tier: string): Plan | undefined {
  return plans.find((p) => p.tier === tier || p.id === tier);
}

export function formatMonthlyPrice(cents: number | undefined): string {
  if (typeof cents !== "number" || !Number.isFinite(cents)) return "";
  return `$${(cents / 100).toFixed(0)}`;
}

export function formatTrialFee(trial: Trial | null | undefined): string {
  if (!trial || typeof trial.fee !== "number") return "";
  return `$${(trial.fee / 100).toFixed(0)}`;
}

export function mergePlans(live: Plan[] | undefined | null): Plan[] {
  const byKey = new Map(FALLBACK_PLANS.map((plan) => [plan.tier, { ...plan }]));
  for (const plan of live ?? []) {
    const key = plan.tier || plan.id;
    if (!key) continue;
    const current = byKey.get(key);
    const price = typeof plan.price === "number" && Number.isFinite(plan.price) ? plan.price : current?.price;
    byKey.set(key, {
      ...(current ?? plan),
      ...plan,
      id: plan.id || current?.id || key,
      tier: plan.tier || current?.tier || key,
      price: price ?? 0,
    });
  }
  return [...byKey.values()];
}

/** True when the plans API included stripe_price_id and left it blank. */
export function planMissingStripePrice(plan: Plan | undefined | null): boolean {
  if (!plan || !("stripe_price_id" in plan)) return false;
  return !String(plan.stripe_price_id ?? "").trim();
}

export function isStripeCheckoutUrl(url: unknown): url is string {
  if (typeof url !== "string" || !url.trim()) return false;
  try {
    const parsed = new URL(url);
    return parsed.protocol === "https:" && /(^|\.)stripe\.com$/i.test(parsed.hostname);
  } catch {
    return false;
  }
}

export function checkoutErrorMessage(raw: string | undefined): string {
  const msg = (raw ?? "").trim();
  if (!msg) return "Couldn't start checkout";
  const lower = msg.toLowerCase();
  if (
    lower.includes("stripe") ||
    lower.includes("price") ||
    lower.includes("not configured") ||
    lower.includes("api key")
  ) {
    return "Checkout isn't available right now. Paid plans need Stripe price IDs and keys on the backend.";
  }
  if (lower.includes("authorization") || lower.includes("internal_api_key")) {
    return "Checkout couldn't verify your sign-in. Please try again in a moment.";
  }
  return msg;
}
