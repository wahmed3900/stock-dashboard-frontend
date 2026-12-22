import { NextRequest, NextResponse } from "next/server";
import { mongoConfigured } from "@/lib/mongo";
import { requireEmail } from "@/lib/requireEmail";
import { createStrategy, listStrategies, serializeStrategy } from "@/lib/tradingAgentStore";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const email = await requireEmail();
  if (!email) return NextResponse.json({ detail: "Please sign in" }, { status: 401 });
  if (!mongoConfigured()) {
    return NextResponse.json({ detail: "MongoDB is not configured", strategies: [] }, { status: 503 });
  }
  try {
    const strategies = await listStrategies(email);
    return NextResponse.json({ strategies: strategies.map(serializeStrategy) });
  } catch {
    return NextResponse.json({ detail: "Could not load strategies", strategies: [] }, { status: 502 });
  }
}

export async function POST(req: NextRequest) {
  const email = await requireEmail();
  if (!email) return NextResponse.json({ detail: "Please sign in" }, { status: 401 });
  if (!mongoConfigured()) {
    return NextResponse.json({ detail: "MongoDB is not configured" }, { status: 503 });
  }

  const body = await req.json().catch(() => null);
  const name = String(body?.name ?? "").trim();
  if (!name) return NextResponse.json({ detail: "Strategy name is required" }, { status: 400 });

  try {
    const strategy = await createStrategy(email, name.slice(0, 80));
    return NextResponse.json({ strategy: serializeStrategy(strategy) });
  } catch {
    return NextResponse.json({ detail: "Could not create strategy" }, { status: 502 });
  }
}
