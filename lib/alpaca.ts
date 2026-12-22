// Server-side Alpaca Paper Trading client. API keys never leave the server.

export const ALPACA_PAPER_BASE_URL = "https://paper-api.alpaca.markets";
export const ALPACA_LIVE_BASE_URL = "https://api.alpaca.markets";
export const ALPACA_DATA_BASE_URL = "https://data.alpaca.markets";

export type AlpacaKeys = { key: string; secret: string };

export function getAlpacaKeys(): AlpacaKeys | null {
  const key = (process.env.ALPACA_API_KEY || process.env.Alpaca_API_KEY || "").trim();
  const secret = (process.env.ALPACA_SECRET_KEY || "").trim();
  if (!key || !secret) return null;
  return { key, secret };
}

export function alpacaKeysConfigured(): boolean {
  return getAlpacaKeys() !== null;
}

function envFlag(name: string): string {
  return (process.env[name] ?? "").trim().toLowerCase();
}

/** Paper mode is the safe default unless live trading is explicitly requested. */
export function isPaperMode(): boolean {
  const override = (process.env.ALPACA_BASE_URL ?? "").trim();
  if (override) return override.includes("paper-api.alpaca.markets");
  const paper = envFlag("ALPACA_PAPER");
  if (paper === "false" || paper === "0" || paper === "no") return false;
  return true;
}

export function getAlpacaBaseUrl(): string {
  const override = (process.env.ALPACA_BASE_URL ?? "").trim().replace(/\/$/, "");
  if (override) return override;
  return isPaperMode() ? ALPACA_PAPER_BASE_URL : ALPACA_LIVE_BASE_URL;
}

export class AlpacaError extends Error {
  status: number;
  body: unknown;
  constructor(status: number, message: string, body?: unknown) {
    super(message);
    this.status = status;
    this.body = body;
  }
}

export async function alpacaFetch<T = unknown>(path: string, init?: RequestInit): Promise<T> {
  const keys = getAlpacaKeys();
  if (!keys) throw new AlpacaError(503, "Alpaca API keys are not configured");

  const res = await fetch(`${getAlpacaBaseUrl()}${path}`, {
    ...init,
    headers: {
      "APCA-API-KEY-ID": keys.key,
      "APCA-API-SECRET-KEY": keys.secret,
      accept: "application/json",
      ...(init?.body ? { "content-type": "application/json" } : {}),
      ...(init?.headers ?? {}),
    },
    cache: "no-store",
  });

  const text = await res.text();
  let json: unknown = null;
  if (text) {
    try {
      json = JSON.parse(text);
    } catch {
      json = { message: text };
    }
  }

  if (!res.ok) {
    const message =
      (json && typeof json === "object" && "message" in json && typeof (json as { message: unknown }).message === "string"
        ? (json as { message: string }).message
        : null) ?? `Alpaca request failed (${res.status})`;
    throw new AlpacaError(res.status, message, json);
  }

  return json as T;
}

export async function alpacaDataFetch<T = unknown>(path: string): Promise<T> {
  const keys = getAlpacaKeys();
  if (!keys) throw new AlpacaError(503, "Alpaca API keys are not configured");

  const res = await fetch(`${ALPACA_DATA_BASE_URL}${path}`, {
    headers: {
      "APCA-API-KEY-ID": keys.key,
      "APCA-API-SECRET-KEY": keys.secret,
      accept: "application/json",
    },
    cache: "no-store",
  });
  const text = await res.text();
  let json: unknown = null;
  if (text) {
    try {
      json = JSON.parse(text);
    } catch {
      json = { message: text };
    }
  }
  if (!res.ok) {
    throw new AlpacaError(res.status, `Alpaca market data failed (${res.status})`, json);
  }
  return json as T;
}

export async function getLatestPrice(symbol: string): Promise<number | null> {
  try {
    const trade = await alpacaDataFetch<{ trade?: { p?: number } }>(
      `/v2/stocks/${encodeURIComponent(symbol)}/trades/latest`,
    );
    const price = trade?.trade?.p;
    return typeof price === "number" && Number.isFinite(price) ? price : null;
  } catch {
    return null;
  }
}

export type AlpacaAccount = {
  id?: string;
  status?: string;
  equity?: string;
  cash?: string;
  buying_power?: string;
  last_equity?: string;
  portfolio_value?: string;
  pattern_day_trader?: boolean;
};

export type AlpacaPosition = {
  symbol: string;
  qty: string;
  market_value: string;
  unrealized_pl: string;
  avg_entry_price: string;
  current_price: string;
  side?: string;
};

export type AlpacaOrder = {
  id: string;
  symbol: string;
  qty?: string | null;
  notional?: string | null;
  filled_qty?: string;
  side: string;
  type: string;
  status: string;
  created_at?: string;
  filled_avg_price?: string | null;
};

export async function getAlpacaAccount(): Promise<AlpacaAccount> {
  return alpacaFetch<AlpacaAccount>("/v2/account");
}

export async function getAlpacaPositions(): Promise<AlpacaPosition[]> {
  return alpacaFetch<AlpacaPosition[]>("/v2/positions");
}

export async function getAlpacaOrders(limit = 25): Promise<AlpacaOrder[]> {
  return alpacaFetch<AlpacaOrder[]>(`/v2/orders?status=all&limit=${limit}&direction=desc`);
}

export async function submitAlpacaOrder(order: Record<string, unknown>): Promise<AlpacaOrder> {
  return alpacaFetch<AlpacaOrder>("/v2/orders", {
    method: "POST",
    body: JSON.stringify(order),
  });
}

export async function closeAlpacaPosition(symbol: string): Promise<unknown> {
  return alpacaFetch(`/v2/positions/${encodeURIComponent(symbol)}`, { method: "DELETE" });
}
