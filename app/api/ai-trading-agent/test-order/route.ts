import { NextRequest, NextResponse } from "next/server";
import {
  alpacaKeysConfigured,
  AlpacaError,
  isPaperMode,
  submitAlpacaOrder,
} from "@/lib/alpaca";
import { requireEmail } from "@/lib/requireEmail";
import { appendWebhookLog, getTradingControls } from "@/lib/tradingAgentStore";
import { checkRiskLimits, mapToAlpacaOrder, parseWebhookPayload } from "@/lib/tradingviewWebhook";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  const email = await requireEmail();
  if (!email) return NextResponse.json({ detail: "Please sign in" }, { status: 401 });
  if (!isPaperMode()) {
    return NextResponse.json({ detail: "Test orders are allowed only in Alpaca paper mode" }, { status: 403 });
  }
  if (!alpacaKeysConfigured()) {
    return NextResponse.json({ detail: "Alpaca API keys are not configured" }, { status: 503 });
  }

  const body = await req.json().catch(() => ({}));
  const parsed = parseWebhookPayload({
    ticker: body?.ticker ?? body?.symbol ?? "AAPL",
    action: "buy",
    notional: body?.notional ?? 1,
  });
  if (parsed.ok === false) return NextResponse.json({ detail: parsed.error }, { status: 400 });

  const controls = await getTradingControls();
  const risk = checkRiskLimits(parsed.payload, { paused: controls.paused, limits: controls.limits });
  if (risk.ok === false) return NextResponse.json({ detail: risk.reason }, { status: 403 });

  const receivedAt = new Date().toISOString();
  try {
    const intent = mapToAlpacaOrder(parsed.payload);
    if (intent.kind !== "order") {
      return NextResponse.json({ detail: "Unexpected test order mapping" }, { status: 500 });
    }
    const alpaca = await submitAlpacaOrder({
      ...intent.order,
      client_order_id: `stockai-test-${Date.now()}`,
    });
    await appendWebhookLog({
      receivedAt,
      source: "test",
      ok: true,
      status: 200,
      action: "buy",
      symbol: parsed.payload.symbol,
      message: `Test paper order submitted by ${email}`,
      alpaca,
    });
    return NextResponse.json({ ok: true, paper_mode: true, alpaca });
  } catch (error) {
    const status = error instanceof AlpacaError ? error.status : 502;
    const message = error instanceof Error ? error.message : "Test order failed";
    await appendWebhookLog({
      receivedAt,
      source: "test",
      ok: false,
      status,
      action: "buy",
      symbol: parsed.payload.symbol,
      message,
      alpaca: error instanceof AlpacaError ? error.body : undefined,
    });
    return NextResponse.json({ detail: message }, { status });
  }
}
