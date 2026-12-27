// Quiver Quantitative congressional and insider trades. Key stays on the server.

export type QuiverCongressTrade = {
  representative: string;
  party: string;
  house: string;
  transaction: string;
  transactionDate: string;
  reportDate: string;
  range: string;
  amount: string;
};

export type QuiverInsiderTrade = {
  name: string;
  date: string;
  code: string;
  shares: number | null;
  price: number | null;
  title: string;
};

export type QuiverPayload =
  | { connected: false; detail: string }
  | {
      connected: true;
      ticker: string;
      congress: QuiverCongressTrade[];
      insiders: QuiverInsiderTrade[];
      congressError?: string;
      insiderError?: string;
    };

const cache = new Map<string, { at: number; data: QuiverPayload }>();
const TTL_MS = 15 * 60 * 1000;

function apiKey(): string {
  return process.env.QUIVER_API_KEY?.trim() ?? "";
}

export function quiverConfigured(): boolean {
  return Boolean(apiKey());
}

async function quiverGet(path: string): Promise<unknown> {
  const key = apiKey();
  const response = await fetch(`https://api.quiverquant.com${path}`, {
    headers: { Authorization: `Bearer ${key}`, Accept: "application/json" },
    next: { revalidate: 900 },
  });
  if (response.status === 401 || response.status === 403) {
    throw new Error("Quiver rejected the API key or this dataset is not on the current plan");
  }
  if (!response.ok) throw new Error(`Quiver returned ${response.status}`);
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

export async function fetchQuiverSignals(ticker: string): Promise<QuiverPayload> {
  if (!quiverConfigured()) {
    return { connected: false, detail: "Not connected: add API key" };
  }
  const key = ticker.toUpperCase();
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < TTL_MS) return hit.data;

  let congress: QuiverCongressTrade[] = [];
  let insiders: QuiverInsiderTrade[] = [];
  let congressError: string | undefined;
  let insiderError: string | undefined;

  try {
    const rows = asArray(await quiverGet(`/beta/historical/congresstrading/${encodeURIComponent(key)}`));
    congress = rows.slice(0, 12).map((row) => ({
      representative: str(row, "Representative", "Name", "representative"),
      party: str(row, "Party", "party"),
      house: str(row, "House", "Chamber", "house"),
      transaction: str(row, "Transaction", "transaction"),
      transactionDate: str(row, "TransactionDate", "Traded", "transactionDate").slice(0, 10),
      reportDate: str(row, "ReportDate", "Filed", "reportDate").slice(0, 10),
      range: str(row, "Range", "range"),
      amount: str(row, "Amount", "amount"),
    }));
  } catch (error) {
    congressError = error instanceof Error ? error.message : "Congressional trades unavailable";
  }

  try {
    const rows = asArray(await quiverGet(`/beta/live/insiders?ticker=${encodeURIComponent(key)}&page_size=12`));
    insiders = rows.slice(0, 12).map((row) => ({
      name: str(row, "Name", "name"),
      date: str(row, "Date", "fileDate", "date").slice(0, 10),
      code: str(row, "TransactionCode", "transactionCode"),
      shares: num(row, "Shares", "shares"),
      price: num(row, "PricePerShare", "pricePerShare"),
      title: str(row, "officerTitle", "OfficerTitle"),
    }));
  } catch (error) {
    insiderError = error instanceof Error ? error.message : "Quiver insider trades unavailable";
  }

  const data: QuiverPayload = { connected: true, ticker: key, congress, insiders, congressError, insiderError };
  cache.set(key, { at: Date.now(), data });
  return data;
}
