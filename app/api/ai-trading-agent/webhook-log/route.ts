import { NextResponse } from "next/server";
import { requireEmail } from "@/lib/requireEmail";
import { listWebhookLogs } from "@/lib/tradingAgentStore";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const email = await requireEmail();
  if (!email) return NextResponse.json({ detail: "Please sign in" }, { status: 401 });

  const logs = await listWebhookLogs(40);
  return NextResponse.json({
    logs: logs.map((log) => ({
      id: log._id ? String(log._id) : undefined,
      receivedAt: log.receivedAt,
      source: log.source,
      ok: log.ok,
      status: log.status,
      action: log.action,
      symbol: log.symbol,
      strategy: log.strategy,
      message: log.message,
    })),
  });
}
