import assert from "node:assert/strict";
import test from "node:test";
import { getAlpacaBaseUrl, isPaperMode } from "../lib/alpaca";
import {
  buildAlertPayload,
  buildPineAlertSnippet,
  webhookUrlFromOrigin,
} from "../lib/alertPayloadBuilder";
import {
  authenticateWebhook,
  checkRiskLimits,
  defaultRiskLimits,
  mapToAlpacaOrder,
  parseWebhookPayload,
  publicWebhookStatus,
  secretsMatch,
} from "../lib/tradingviewWebhook";

function withEnv(vars: Record<string, string | undefined>, fn: () => void) {
  const previous: Record<string, string | undefined> = {};
  for (const [key, value] of Object.entries(vars)) {
    previous[key] = process.env[key];
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }
  try {
    fn();
  } finally {
    for (const [key, value] of Object.entries(previous)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  }
}

test("webhook secrets compare in constant time and reject mismatches", () => {
  assert.equal(secretsMatch("abc", "abc"), true);
  assert.equal(secretsMatch("abc", "abd"), false);
  assert.equal(secretsMatch("short", "much-longer-secret"), false);
  assert.equal(secretsMatch("", "abc"), false);
});

test("webhook auth accepts header or JSON body secret", () => {
  withEnv({ TRADINGVIEW_WEBHOOK_SECRET: "tv-secret" }, () => {
    const headers = new Headers({ "x-webhook-secret": "tv-secret" });
    assert.equal(authenticateWebhook(headers, { ticker: "AAPL" }), true);
    assert.equal(authenticateWebhook(new Headers(), { secret: "tv-secret", ticker: "AAPL" }), true);
    assert.equal(authenticateWebhook(new Headers({ "x-webhook-secret": "nope" }), { secret: "tv-secret" }), true);
    assert.equal(authenticateWebhook(new Headers(), { secret: "wrong" }), false);
    assert.equal(authenticateWebhook(new Headers(), { ticker: "AAPL" }), false);
  });
});

test("webhook auth fails closed when the server secret is missing", () => {
  withEnv({ TRADINGVIEW_WEBHOOK_SECRET: undefined }, () => {
    assert.equal(authenticateWebhook(new Headers({ "x-webhook-secret": "anything" }), { secret: "anything" }), false);
  });
});

test("payload parser maps long/short/close aliases and TradingView tickers", () => {
  const long = parseWebhookPayload({ ticker: "NASDAQ:AAPL", action: "long", qty: "2" });
  assert.equal(long.ok, true);
  if (long.ok) {
    assert.equal(long.payload.action, "buy");
    assert.equal(long.payload.symbol, "AAPL");
    assert.equal(long.payload.qty, 2);
  }

  const short = parseWebhookPayload({ symbol: "tsla", action: "short", notional: 25, tp_pct: 2, sl_pct: 1 });
  assert.equal(short.ok, true);
  if (short.ok) {
    assert.equal(short.payload.action, "sell");
    assert.equal(short.payload.notional, 25);
    assert.equal(short.payload.tpPct, 2);
    assert.equal(short.payload.slPct, 1);
  }

  const close = parseWebhookPayload({ ticker: "MSFT", action: "{{strategy.order.action}}" });
  assert.equal(close.ok, false);

  const closeOk = parseWebhookPayload({ ticker: "MSFT", action: "close" });
  assert.equal(closeOk.ok, true);
  if (closeOk.ok) assert.equal(closeOk.payload.action, "close");

  const nested = parseWebhookPayload({ ticker: "NVDA", strategy: { order: { action: "buy" } }, qty: 1 });
  assert.equal(nested.ok, true);
  if (nested.ok) assert.equal(nested.payload.action, "buy");
});

test("payload parser defaults qty to 1 when sizing is omitted", () => {
  const parsed = parseWebhookPayload({ ticker: "AAPL", action: "buy" });
  assert.equal(parsed.ok, true);
  if (parsed.ok) assert.equal(parsed.payload.qty, 1);
});

test("kill-switch and risk limits block oversized or losing accounts", () => {
  const payload = parseWebhookPayload({ ticker: "AAPL", action: "buy", notional: 2500 });
  assert.equal(payload.ok, true);
  if (!payload.ok) return;

  const limits = { maxNotionalPerTrade: 1000, maxQtyPerTrade: 50, dailyLossPct: 5, maxDrawdownPct: 10 };

  const paused = checkRiskLimits(payload.payload, { paused: true, limits });
  assert.equal(paused.ok, false);

  const tooBig = checkRiskLimits(payload.payload, { paused: false, limits });
  assert.equal(tooBig.ok, false);

  const dailyLoss = checkRiskLimits(
    { action: "buy", symbol: "AAPL", qty: 1, rawAction: "buy" },
    { paused: false, limits, equity: 9400, lastEquity: 10000, lastPrice: 100 },
  );
  assert.equal(dailyLoss.ok, false);

  const drawdown = checkRiskLimits(
    { action: "buy", symbol: "AAPL", qty: 1, rawAction: "buy" },
    { paused: false, limits, equity: 8800, lastEquity: 9000, highWaterEquity: 10000, lastPrice: 100 },
  );
  assert.equal(drawdown.ok, false);

  const closeOk = checkRiskLimits(
    { action: "close", symbol: "AAPL", rawAction: "close" },
    { paused: false, limits, equity: 8000, lastEquity: 10000 },
  );
  assert.equal(closeOk.ok, true);

  const allowed = checkRiskLimits(
    { action: "buy", symbol: "AAPL", qty: 1, rawAction: "buy" },
    { paused: false, limits, equity: 10000, lastEquity: 10000, lastPrice: 100 },
  );
  assert.equal(allowed.ok, true);
});

test("Alpaca order mapping supports qty, notional, close, and brackets", () => {
  const qtyOrder = mapToAlpacaOrder({ action: "buy", symbol: "AAPL", qty: 2, rawAction: "buy" });
  assert.equal(qtyOrder.kind, "order");
  if (qtyOrder.kind === "order") {
    assert.deepEqual(qtyOrder.order, {
      symbol: "AAPL",
      side: "buy",
      type: "market",
      time_in_force: "day",
      qty: "2",
    });
  }

  const notionalOrder = mapToAlpacaOrder({ action: "sell", symbol: "TSLA", notional: 25, rawAction: "short" });
  assert.equal(notionalOrder.kind, "order");
  if (notionalOrder.kind === "order") {
    assert.equal(notionalOrder.order.notional, "25");
    assert.equal(notionalOrder.order.side, "sell");
    assert.equal(notionalOrder.order.qty, undefined);
  }

  const close = mapToAlpacaOrder({ action: "close", symbol: "MSFT", rawAction: "close" });
  assert.deepEqual(close, { kind: "close", symbol: "MSFT" });

  const bracket = mapToAlpacaOrder(
    { action: "buy", symbol: "AAPL", qty: 1, tpPct: 2, slPct: 1, rawAction: "long" },
    100,
  );
  assert.equal(bracket.kind, "order");
  if (bracket.kind === "order") {
    assert.equal(bracket.order.order_class, "bracket");
    assert.deepEqual(bracket.order.take_profit, { limit_price: "102.00" });
    assert.deepEqual(bracket.order.stop_loss, { stop_price: "99.00" });
  }

  const shortBracket = mapToAlpacaOrder(
    { action: sellAction(), symbol: "AAPL", qty: 1, tpPct: 2, slPct: 1, rawAction: "short" },
    100,
  );
  assert.equal(shortBracket.kind, "order");
  if (shortBracket.kind === "order") {
    assert.deepEqual(shortBracket.order.take_profit, { limit_price: "98.00" });
    assert.deepEqual(shortBracket.order.stop_loss, { stop_price: "101.00" });
  }
});

function sellAction(): "sell" {
  return "sell";
}

test("Alpaca defaults to paper trading and health status never includes secrets", () => {
  withEnv({ ALPACA_BASE_URL: undefined, ALPACA_PAPER: undefined, ALPACA_API_KEY: "key", ALPACA_SECRET_KEY: "secret", TRADINGVIEW_WEBHOOK_SECRET: "tv" }, () => {
    assert.equal(isPaperMode(), true);
    assert.equal(getAlpacaBaseUrl(), "https://paper-api.alpaca.markets");
    const status = publicWebhookStatus({
      paused: false,
      mongodbConfigured: true,
      alpacaKeysConfigured: true,
      paperMode: true,
    });
    const dumped = JSON.stringify(status);
    assert.equal(dumped.includes("ALPACA_SECRET_KEY"), false);
    assert.equal(dumped.includes('"secret"'), false);
    assert.equal(dumped.includes("tv-secret-value"), false);
    assert.equal(status.paper_mode, true);
    assert.equal(status.webhook_secret_configured, true);
  });
});

test("alert builder emits placeholders and never includes Alpaca keys", () => {
  const payload = buildAlertPayload("buy", { webhookUrl: webhookUrlFromOrigin("https://example.com"), qty: "1" });
  const json = JSON.stringify(payload);
  assert.equal(payload.secret, "YOUR_TRADINGVIEW_WEBHOOK_SECRET");
  assert.equal(payload.ticker, "{{ticker}}");
  assert.equal(json.includes("ALPACA"), false);
  assert.equal(webhookUrlFromOrigin("https://example.com/"), "https://example.com/api/tradingview/webhook");
  const pine = buildPineAlertSnippet({ webhookUrl: "https://example.com/api/tradingview/webhook", qty: "1" });
  assert.match(pine, /strategy\.order\.action/);
  assert.match(pine, /YOUR_TRADINGVIEW_WEBHOOK_SECRET/);
});

test("default risk limits stay conservative for paper trading", () => {
  withEnv({
    ALPACA_MAX_NOTIONAL_PER_TRADE: undefined,
    ALPACA_MAX_QTY_PER_TRADE: undefined,
    ALPACA_DAILY_LOSS_PCT: undefined,
    ALPACA_MAX_DRAWDOWN_PCT: undefined,
  }, () => {
    const limits = defaultRiskLimits();
    assert.equal(limits.maxNotionalPerTrade, 1000);
    assert.equal(limits.maxQtyPerTrade, 50);
  });
});
