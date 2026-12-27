// Unusual Whales options flow. Key stays on the server.

export type FlowAlert = {
  id: string;
  type: string;
  sentiment: "call" | "put" | "other";
  premium: number | null;
  size: number | null;
  expiry: string;
  strike: string;
  rule: string;
  createdAt: string;
};

export type FlowRecent = {
  date: string;
  expiry: string;
  callPremium: number | null;
  putPremium: number | null;
  callVolume: number | null;
  putVolume: number | null;
};

export type UnusualWhalesPayload =
  | { connected: false; detail: string }
  | {
      connected: true;
      ticker: string;
      alerts: FlowAlert[];
      recent: FlowRecent[];
      callPremium: number;
      putPremium: number;
      alertsError?: string;
      recentError?: string;
    };

const cache = new Map<string, { at: number; data: UnusualWhalesPayload }>();
const TTL_MS = 5 * 60 * 1000;

function apiKey(): string {
  return process.env.UNUSUAL_WHALES_API_KEY?.trim() ?? "";
}

export function unusualWhalesConfigured(): boolean {
  return Boolean(apiKey());
}

async function uwGet(path: string): Promise<unknown> {
  const response = await fetch(`https://api.unusualwhales.com${path}`, {
    headers: {
      Authorization: `Bearer ${apiKey()}`,
      Accept: "application/json",
      "UW-CLIENT-API-ID": "100001",
    },
    next: { revalidate: 300 },
  });
  if (response.status === 401 || response.status === 403) {
    throw new Error("Unusual Whales rejected the API key or this dataset is not on the current plan");
  }
  if (!response.ok) throw new Error(`Unusual Whales returned ${response.status}`);
  return response.json();
}

function asArray(data: unknown): Record<string, unknown>[] {
  if (Array.isArray(data)) return data as Record<string, unknown>[];
  if (data && typeof data === "object" && Array.isArray((data as { data?: unknown }).data)) {
    return (data as { data: Record<string, unknown>[] }).data;
  }
  return [];
}

function str(row: Record<string, unknown>, ...keys: string[]): string {
  for (const key of keys) {
    const v = row[key];
    if (typeof v === "string" && v.trim()) return v;
    if (typeof v === "number" && Number.isFinite(v)) return String(v);
  }
  return "";
}

function num(row: Record<string, unknown>, ...keys: string[]): number | null {
  for (const key of keys) {
    const v = row[key];
    if (typeof v === "number" && Number.isFinite(v)) return v;
    if (typeof v === "string" && v.trim() && Number.isFinite(Number(v))) return Number(v);
  }
  return null;
}

function sentimentOf(row: Record<string, unknown>): FlowAlert["sentiment"] {
  const raw = `${str(row, "type", "option_type", "put_call")} ${str(row, "sentiment")}`.toLowerCase();
  if (raw.includes("call") || row.is_call === true) return "call";
  if (raw.includes("put") || row.is_put === true) return "put";
  return "other";
}

export async function fetchUnusualWhalesFlow(ticker: string): Promise<UnusualWhalesPayload> {
  if (!unusualWhalesConfigured()) {
    return { connected: false, detail: "Not connected: add API key" };
  }
  const key = ticker.toUpperCase();
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < TTL_MS) return hit.data;

  let alerts: FlowAlert[] = [];
  let recent: FlowRecent[] = [];
  let alertsError: string | undefined;
  let recentError: string | undefined;

  try {
    const rows = asArray(
      await uwGet(`/api/option-trades/flow-alerts?ticker_symbol=${encodeURIComponent(key)}&limit=15`),
    );
    alerts = rows.slice(0, 15).map((row, i) => ({
      id: str(row, "id", "alert_id") || `${key}-${i}`,
      type: str(row, "type", "option_type") || sentimentOf(row),
      sentiment: sentimentOf(row),
      premium: num(row, "total_premium", "premium"),
      size: num(row, "total_size", "size", "volume"),
      expiry: str(row, "expiry", "expires", "expiration").slice(0, 10),
      strike: str(row, "strike", "strike_price"),
      rule: str(row, "rule_name", "alert_rule", "rule"),
      createdAt: str(row, "created_at", "executed_at", "timestamp"),
    }));
  } catch (error) {
    alertsError = error instanceof Error ? error.message : "Flow alerts unavailable";
  }

  try {
    const rows = asArray(await uwGet(`/api/stock/${encodeURIComponent(key)}/flow-recent`));
    recent = rows.slice(0, 8).map((row) => ({
      date: str(row, "date").slice(0, 10),
      expiry: str(row, "expiry").slice(0, 10),
      callPremium: num(row, "call_premium"),
      putPremium: num(row, "put_premium"),
      callVolume: num(row, "call_volume"),
      putVolume: num(row, "put_volume"),
    }));
  } catch (error) {
    recentError = error instanceof Error ? error.message : "Recent flow unavailable";
  }

  const callPremium =
    recent.reduce((sum, row) => sum + (row.callPremium ?? 0), 0) ||
    alerts.filter((a) => a.sentiment === "call").reduce((sum, a) => sum + (a.premium ?? 0), 0);
  const putPremium =
    recent.reduce((sum, row) => sum + (row.putPremium ?? 0), 0) ||
    alerts.filter((a) => a.sentiment === "put").reduce((sum, a) => sum + (a.premium ?? 0), 0);

  const data: UnusualWhalesPayload = {
    connected: true,
    ticker: key,
    alerts,
    recent,
    callPremium,
    putPremium,
    alertsError,
    recentError,
  };
  cache.set(key, { at: Date.now(), data });
  return data;
}
