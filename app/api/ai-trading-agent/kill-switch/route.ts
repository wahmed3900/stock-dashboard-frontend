import { NextRequest, NextResponse } from "next/server";
import { requireEmail } from "@/lib/requireEmail";
import { getTradingControls, setKillSwitch } from "@/lib/tradingAgentStore";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const email = await requireEmail();
  if (!email) return NextResponse.json({ detail: "Please sign in" }, { status: 401 });
  const controls = await getTradingControls();
  return NextResponse.json({ paused: controls.paused, updatedAt: controls.updatedAt, limits: controls.limits });
}

export async function POST(req: NextRequest) {
  const email = await requireEmail();
  if (!email) return NextResponse.json({ detail: "Please sign in" }, { status: 401 });

  const body = await req.json().catch(() => null);
  if (typeof body?.paused !== "boolean") {
    return NextResponse.json({ detail: "paused boolean is required" }, { status: 400 });
  }
  if (process.env.TRADING_KILL_SWITCH === "true" && body.paused === false) {
    return NextResponse.json(
      { detail: "TRADING_KILL_SWITCH is set on the server; unset it before resuming" },
      { status: 409 },
    );
  }

  const controls = await setKillSwitch(body.paused, email);
  return NextResponse.json({ paused: controls.paused, updatedAt: controls.updatedAt });
}
