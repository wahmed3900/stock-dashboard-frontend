import { NextRequest, NextResponse } from "next/server";
import {
  alpacaKeysConfigured,
  AlpacaError,
  closeAlpacaPosition,
  getAlpacaAccount,
  getLatestPrice,
  isPaperMode,
  submitAlpacaOrder,
} from "@/lib/alpaca";
import { mongoConfigured } from "@/lib/mongo";
import {
  appendWebhookLog,
  getTradingControls,
  rememberEquity,
} from "@/lib/tradingAgentStore";
import {
  authenticateWebhook,
  checkRiskLimits,
  mapToAlpacaOrder,
  parseWebhookPayload,
  publicWebhookStatus,
  redactWebhookBody,
  webhookSecretConfigured,
} from "@/lib/tradingviewWebhook";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

async function readJsonBody(req: NextRequest): Promise<Record<string, unknown> | null> {
  const text = await req.text();
  if (!text.trim()) return null;
  try {
    const parsed = JSON.parse(text);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return null;
    return parsed as Record<string, unknown>;
  } catch {
    return null;
  }
}

export async function GET() {
  const controls = await getTradingControls();
  return NextResponse.json(
    publicWebhookStatus({
      paused: controls.paused,
      mongodbConfigured: mongoConfigured(),
      alpacaKeysConfigured: alpacaKeysConfigured(),
      paperMode: isPaperMode(),
    }),
  );
}

export async function POST(req: NextRequest) {
  const receivedAt = new Date().toISOString();
  const body = await readJsonBody(req);
  const redacted = redactWebhookBody(body);

  const log = async (entry: {
    ok: boolean;
    status: number;
    message: string;
    action?: string;
    symbol?: string;
    strategy?: string;
    alpaca?: unknown;
  }) => {
    await appendWebhookLog({
      receivedAt,
      source: "tradingview",
      payload: redacted,
      ...entry,
    });
  };

  if (!webhookSecretConfigured()) {
    await log({ ok: false, status: 503, message: "Webhook secret is not configured" });
    return NextResponse.json({ detail: "Webhook secret is not configured" }, { status: 503 });
  }

  if (!authenticateWebhook(req.headers, body)) {
    await log({ ok: false, status: 401, message: "Invalid webhook secret" });
    return NextResponse.json({ detail: "Unauthorized" }, { status: 401 });
  }

  const parsed = parseWebhookPayload(body);
  if (parsed.ok === false) {
    await log({ ok: false, status: 400, message: parsed.error });
    return NextResponse.json({ detail: parsed.error }, { status: 400 });
  }
  const payload = parsed.payload;

  if (!alpacaKeysConfigured()) {
    await log({
      ok: false,
      status: 503,
      message: "Alpaca API keys are not configured",
      action: payload.action,
      symbol: payload.symbol,
      strategy: payload.strategy,
    });
    return NextResponse.json({ detail: "Alpaca API keys are not configured" }, { status: 503 });
  }

  const controls = await getTradingControls();
  let equity: number | undefined;
  let lastEquity: number | undefined;
  let highWaterEquity = controls.highWaterEquity;
  try {
    const account = await getAlpacaAccount();
    equity = Number(account.equity);
    lastEquity = Number(account.last_equity);
    if (Number.isFinite(equity)) highWaterEquity = await rememberEquity(equity);
  } catch {
    // Account lookup is best-effort; size limits still apply.
  }

  const lastPrice = payload.action === "close" ? null : await getLatestPrice(payload.symbol);
  const risk = checkRiskLimits(payload, {
    paused: controls.paused,
    limits: controls.limits,
    equity: Number.isFinite(equity) ? equity : undefined,
    lastEquity: Number.isFinite(lastEquity) ? lastEquity : undefined,
    highWaterEquity,
    lastPrice,
  });

  if (risk.ok === false) {
    await log({
      ok: false,
      status: 403,
      message: risk.reason,
      action: payload.action,
      symbol: payload.symbol,
      strategy: payload.strategy,
    });
    return NextResponse.json({ detail: risk.reason }, { status: 403 });
  }

  try {
    const intent = mapToAlpacaOrder(payload, lastPrice);
    const alpaca =
      intent.kind === "close"
        ? await closeAlpacaPosition(intent.symbol)
        : await submitAlpacaOrder(intent.order);

    await log({
      ok: true,
      status: 200,
      message: intent.kind === "close" ? `Closed ${payload.symbol}` : `Submitted ${payload.action} ${payload.symbol}`,
      action: payload.action,
      symbol: payload.symbol,
      strategy: payload.strategy,
      alpaca,
    });

    return NextResponse.json({
      ok: true,
      paper_mode: isPaperMode(),
      action: payload.action,
      symbol: payload.symbol,
      alpaca,
    });
  } catch (error) {
    const status = error instanceof AlpacaError ? error.status : 502;
    const message = error instanceof Error ? error.message : "Alpaca order failed";
    await log({
      ok: false,
      status,
      message,
      action: payload.action,
      symbol: payload.symbol,
      strategy: payload.strategy,
      alpaca: error instanceof AlpacaError ? error.body : undefined,
    });
    return NextResponse.json({ detail: message }, { status: status >= 400 && status < 600 ? status : 502 });
  }
}
