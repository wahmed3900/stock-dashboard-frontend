export type Plan = {
  id: string;
  name: string;
  price: number;
  interval: string;
  tier: string;
  stripe_price_id?: string | null;
};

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
