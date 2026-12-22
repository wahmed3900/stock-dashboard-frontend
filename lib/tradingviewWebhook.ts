// Pure helpers for TradingView webhook auth, payload parsing, risk checks,
// and Alpaca order mapping. Kept free of Next.js so they can be unit-tested.
import { createHmac, timingSafeEqual } from "node:crypto";

export type TradeAction = "buy" | "sell" | "close";

export type ParsedWebhook = {
  action: TradeAction;
  symbol: string;
  qty?: number;
  notional?: number;
  tpPct?: number;
  slPct?: number;
  strategy?: string;
  rawAction: string;
};

export type RiskLimits = {
  maxNotionalPerTrade: number;
  maxQtyPerTrade: number;
  dailyLossPct: number;
  maxDrawdownPct: number;
};

export type RiskContext = {
  paused: boolean;
  limits: RiskLimits;
  equity?: number;
  lastEquity?: number;
  highWaterEquity?: number;
  lastPrice?: number | null;
};

export type RiskDecision = { ok: true } | { ok: false; reason: string };

export type AlpacaOrderIntent =
  | { kind: "close"; symbol: string }
  | { kind: "order"; order: Record<string, unknown> };

const ACTION_MAP: Record<string, TradeAction> = {
  buy: "buy",
  long: "buy",
  sell: "sell",
  short: "sell",
  close: "close",
  exit: "close",
  flatten: "close",
  flat: "close",
};

export function webhookSecretConfigured(): boolean {
  return Boolean((process.env.TRADINGVIEW_WEBHOOK_SECRET ?? "").trim());
}

export function getWebhookSecret(): string {
  return (process.env.TRADINGVIEW_WEBHOOK_SECRET ?? "").trim();
}

/** Constant-time compare that does not leak length through early returns. */
export function secretsMatch(provided: string, expected: string): boolean {
  if (!provided || !expected) return false;
  const a = createHmac("sha256", "stockai-tv-webhook").update(provided).digest();
  const b = createHmac("sha256", "stockai-tv-webhook").update(expected).digest();
  return timingSafeEqual(a, b);
}

export function extractProvidedSecret(headers: Headers, body: Record<string, unknown> | null): string {
  const header = headers.get("x-webhook-secret")?.trim() ?? "";
  const fromBody = typeof body?.secret === "string" ? body.secret.trim() : "";
  return header || fromBody;
}

export function authenticateWebhook(headers: Headers, body: Record<string, unknown> | null): boolean {
  const expected = getWebhookSecret();
  if (!expected) return false;
  const header = headers.get("x-webhook-secret")?.trim() ?? "";
  const fromBody = typeof body?.secret === "string" ? body.secret.trim() : "";
  if (header && secretsMatch(header, expected)) return true;
  if (fromBody && secretsMatch(fromBody, expected)) return true;
  return false;
}

export function normalizeSymbol(value: unknown): string | null {
  if (typeof value !== "string" && typeof value !== "number") return null;
  const symbol = String(value).trim().toUpperCase().replace(/^.*:/, "");
  if (!/^[A-Z][A-Z0-9./-]{0,14}$/.test(symbol)) return null;
  return symbol.replace("/", "");
}

export function normalizeAction(value: unknown): TradeAction | null {
  if (typeof value !== "string") return null;
  return ACTION_MAP[value.trim().toLowerCase()] ?? null;
}

function asPositiveNumber(value: unknown): number | undefined {
  if (typeof value === "number" && Number.isFinite(value) && value > 0) return value;
  if (typeof value === "string" && value.trim() !== "") {
    const n = Number(value);
    if (Number.isFinite(n) && n > 0) return n;
  }
  return undefined;
}

function nestedAction(body: Record<string, unknown>): unknown {
  if (body.action != null) return body.action;
  if (body.side != null) return body.side;
  if (body.order_action != null) return body.order_action;
  const strategy = body.strategy;
  if (strategy && typeof strategy === "object") {
    const order = (strategy as { order?: { action?: unknown } }).order;
    if (order?.action != null) return order.action;
  }
  return undefined;
}

export function parseWebhookPayload(body: unknown): { ok: true; payload: ParsedWebhook } | { ok: false; error: string } {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return { ok: false, error: "JSON body is required" };
  }
  const raw = body as Record<string, unknown>;
  const rawAction = nestedAction(raw);
  const action = normalizeAction(rawAction);
  if (!action) return { ok: false, error: "action must be buy/long, sell/short, or close" };

  const symbol = normalizeSymbol(raw.ticker ?? raw.symbol ?? raw.sym);
  if (!symbol) return { ok: false, error: "ticker/symbol is required" };

  const qty = asPositiveNumber(raw.qty ?? raw.quantity ?? raw.contracts);
  const notional = asPositiveNumber(raw.notional ?? raw.dollar_amount ?? raw.amount);
  const tpPct = asPositiveNumber(raw.tp_pct ?? raw.take_profit_pct);
  const slPct = asPositiveNumber(raw.sl_pct ?? raw.stop_loss_pct);
  const strategy = typeof raw.strategy_name === "string" ? raw.strategy_name : typeof raw.strategy === "string" ? raw.strategy : undefined;

  if (action !== "close" && qty == null && notional == null) {
    return { ok: true, payload: { action, symbol, qty: 1, tpPct, slPct, strategy, rawAction: String(rawAction) } };
  }

  return {
    ok: true,
    payload: { action, symbol, qty, notional, tpPct, slPct, strategy, rawAction: String(rawAction) },
  };
}

export function defaultRiskLimits(): RiskLimits {
  return {
    maxNotionalPerTrade: asPositiveNumber(process.env.ALPACA_MAX_NOTIONAL_PER_TRADE) ?? 1000,
    maxQtyPerTrade: asPositiveNumber(process.env.ALPACA_MAX_QTY_PER_TRADE) ?? 50,
    dailyLossPct: asPositiveNumber(process.env.ALPACA_DAILY_LOSS_PCT) ?? 5,
    maxDrawdownPct: asPositiveNumber(process.env.ALPACA_MAX_DRAWDOWN_PCT) ?? 10,
  };
}

export function estimateTradeNotional(payload: ParsedWebhook, lastPrice?: number | null): number | null {
  if (payload.notional != null) return payload.notional;
  if (payload.qty != null && lastPrice != null && lastPrice > 0) return payload.qty * lastPrice;
  return null;
}

export function checkRiskLimits(payload: ParsedWebhook, ctx: RiskContext): RiskDecision {
  if (ctx.paused) return { ok: false, reason: "Trading is paused by the kill-switch" };

  if (payload.action === "close") return { ok: true };

  if (payload.qty != null && payload.qty > ctx.limits.maxQtyPerTrade) {
    return { ok: false, reason: `qty ${payload.qty} exceeds max ${ctx.limits.maxQtyPerTrade}` };
  }

  const notional = estimateTradeNotional(payload, ctx.lastPrice);
  if (notional != null && notional > ctx.limits.maxNotionalPerTrade) {
    return { ok: false, reason: `notional $${notional.toFixed(2)} exceeds max $${ctx.limits.maxNotionalPerTrade}` };
  }

  if (ctx.equity != null && ctx.lastEquity != null && ctx.lastEquity > 0) {
    const dailyPnlPct = ((ctx.equity - ctx.lastEquity) / ctx.lastEquity) * 100;
    if (dailyPnlPct <= -Math.abs(ctx.limits.dailyLossPct)) {
      return { ok: false, reason: `daily loss ${dailyPnlPct.toFixed(2)}% exceeds limit ${ctx.limits.dailyLossPct}%` };
    }
  }

  const peak = ctx.highWaterEquity ?? ctx.lastEquity;
  if (ctx.equity != null && peak != null && peak > 0) {
    const drawdownPct = ((peak - ctx.equity) / peak) * 100;
    if (drawdownPct >= Math.abs(ctx.limits.maxDrawdownPct)) {
      return { ok: false, reason: `drawdown ${drawdownPct.toFixed(2)}% exceeds limit ${ctx.limits.maxDrawdownPct}%` };
    }
  }

  return { ok: true };
}

function roundPrice(n: number): string {
  return (Math.round(n * 100) / 100).toFixed(2);
}

export function mapToAlpacaOrder(payload: ParsedWebhook, lastPrice?: number | null): AlpacaOrderIntent {
  if (payload.action === "close") return { kind: "close", symbol: payload.symbol };

  const side = payload.action;
  const useNotional = payload.notional != null && payload.qty == null;
  const order: Record<string, unknown> = {
    symbol: payload.symbol,
    side,
    type: "market",
    time_in_force: "day",
  };

  if (useNotional) {
    order.notional = String(payload.notional);
  } else {
    order.qty = String(payload.qty ?? 1);
  }

  const canBracket =
    !useNotional &&
    lastPrice != null &&
    lastPrice > 0 &&
    (payload.tpPct != null || payload.slPct != null);

  if (canBracket && lastPrice) {
    order.order_class = "bracket";
    if (payload.tpPct != null) {
      const tp =
        side === "buy" ? lastPrice * (1 + payload.tpPct / 100) : lastPrice * (1 - payload.tpPct / 100);
      order.take_profit = { limit_price: roundPrice(tp) };
    }
    if (payload.slPct != null) {
      const sl =
        side === "buy" ? lastPrice * (1 - payload.slPct / 100) : lastPrice * (1 + payload.slPct / 100);
      order.stop_loss = { stop_price: roundPrice(sl) };
    }
    // Alpaca bracket orders require both legs.
    if (!order.take_profit || !order.stop_loss) {
      delete order.order_class;
      delete order.take_profit;
      delete order.stop_loss;
    }
  }

  return { kind: "order", order };
}

export function redactWebhookBody(body: Record<string, unknown> | null): Record<string, unknown> | null {
  if (!body) return null;
  const copy = { ...body };
  if ("secret" in copy) copy.secret = "[redacted]";
  return copy;
}

export function publicWebhookStatus(opts: {
  paused: boolean;
  mongodbConfigured: boolean;
  alpacaKeysConfigured: boolean;
  paperMode: boolean;
}): Record<string, unknown> {
  return {
    ok: true,
    service: "tradingview-alpaca-webhook",
    alpaca_keys_configured: opts.alpacaKeysConfigured,
    webhook_secret_configured: webhookSecretConfigured(),
    paper_mode: opts.paperMode,
    kill_switch: opts.paused,
    mongodb_configured: opts.mongodbConfigured,
  };
}
