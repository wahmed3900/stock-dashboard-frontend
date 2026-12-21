import { getBackendUrl } from "@/lib/backendUrl";
import {
  FALLBACK_PLANS,
  FALLBACK_TRIAL,
  mergePlans,
  type Plan,
  type PlansCatalog,
  type Trial,
} from "@/lib/plans";

function asPlans(value: unknown): Plan[] {
  return Array.isArray(value) ? (value as Plan[]) : [];
}

function asTrial(value: unknown): Trial | null | undefined {
  if (value === null) return null;
  if (!value || typeof value !== "object") return undefined;
  const trial = value as Partial<Trial>;
  if (typeof trial.days !== "number" || typeof trial.fee !== "number") return undefined;
  return {
    days: trial.days,
    fee: trial.fee,
    currency: typeof trial.currency === "string" ? trial.currency : "usd",
  };
}

export async function loadPlansCatalog(): Promise<PlansCatalog> {
  try {
    const res = await fetch(`${getBackendUrl()}/api/plans`, {
      headers: { Accept: "application/json" },
      next: { revalidate: 60 },
      signal: AbortSignal.timeout(8_000),
    });
    if (!res.ok) throw new Error(`plans ${res.status}`);
    const data = (await res.json()) as { plans?: unknown; trial?: unknown };
    const trial = asTrial(data.trial);
    return {
      plans: mergePlans(asPlans(data.plans)),
      trial: trial === undefined ? FALLBACK_TRIAL : trial,
    };
  } catch (err) {
    console.error("[plans] using static Starter/Premium fallbacks", err);
    return { plans: FALLBACK_PLANS, trial: FALLBACK_TRIAL };
  }
}
