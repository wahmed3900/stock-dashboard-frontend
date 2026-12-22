import { NextResponse } from "next/server";
import {
  alpacaKeysConfigured,
  AlpacaError,
  getAlpacaAccount,
  getAlpacaOrders,
  getAlpacaPositions,
  isPaperMode,
} from "@/lib/alpaca";
import { requireEmail } from "@/lib/requireEmail";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const email = await requireEmail();
  if (!email) return NextResponse.json({ detail: "Please sign in" }, { status: 401 });
  if (!alpacaKeysConfigured()) {
    return NextResponse.json({ detail: "Alpaca API keys are not configured", connected: false }, { status: 503 });
  }

  try {
    const [account, positions, orders] = await Promise.all([
      getAlpacaAccount(),
      getAlpacaPositions(),
      getAlpacaOrders(20),
    ]);
    return NextResponse.json({
      connected: true,
      paper_mode: isPaperMode(),
      account,
      positions,
      orders,
    });
  } catch (error) {
    const status = error instanceof AlpacaError ? error.status : 502;
    const message = error instanceof Error ? error.message : "Could not load Alpaca account";
    return NextResponse.json({ detail: message, connected: false }, { status });
  }
}
