import { NextResponse } from "next/server";
import { alpacaKeysConfigured, getAlpacaBaseUrl, isPaperMode } from "@/lib/alpaca";
import { mongoConfigured } from "@/lib/mongo";
import { requireEmail } from "@/lib/requireEmail";
import { getTradingControls } from "@/lib/tradingAgentStore";
import { defaultRiskLimits, webhookSecretConfigured } from "@/lib/tradingviewWebhook";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const email = await requireEmail();
  if (!email) return NextResponse.json({ detail: "Please sign in" }, { status: 401 });

  const controls = await getTradingControls();
  return NextResponse.json({
    alpaca_keys_configured: alpacaKeysConfigured(),
    webhook_secret_configured: webhookSecretConfigured(),
    mongodb_configured: mongoConfigured(),
    paper_mode: isPaperMode(),
    alpaca_base_url: getAlpacaBaseUrl(),
    kill_switch: controls.paused,
    limits: controls.limits ?? defaultRiskLimits(),
    env: {
      ALPACA_API_KEY: alpacaKeysConfigured(),
      ALPACA_SECRET_KEY: Boolean((process.env.ALPACA_SECRET_KEY ?? "").trim()),
      TRADINGVIEW_WEBHOOK_SECRET: webhookSecretConfigured(),
      ALPACA_PAPER: (process.env.ALPACA_PAPER ?? "").trim() === "" ? "default-true" : process.env.ALPACA_PAPER,
      MONGODB_URI: mongoConfigured(),
    },
  });
}
