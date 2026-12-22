import { NextRequest, NextResponse } from "next/server";
import { mongoConfigured } from "@/lib/mongo";
import { requireEmail } from "@/lib/requireEmail";
import {
  deleteStrategy,
  getStrategy,
  PIPELINE_STAGES,
  serializeStrategy,
  updateStrategy,
  type PipelineStage,
  type StrategyDoc,
} from "@/lib/tradingAgentStore";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function isStage(value: unknown): value is PipelineStage {
  return typeof value === "string" && (PIPELINE_STAGES as readonly string[]).includes(value);
}

export async function GET(_req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const email = await requireEmail();
  if (!email) return NextResponse.json({ detail: "Please sign in" }, { status: 401 });
  if (!mongoConfigured()) return NextResponse.json({ detail: "MongoDB is not configured" }, { status: 503 });

  const { id } = await ctx.params;
  try {
    const strategy = await getStrategy(email, id);
    if (!strategy) return NextResponse.json({ detail: "Strategy not found" }, { status: 404 });
    return NextResponse.json({ strategy: serializeStrategy(strategy) });
  } catch {
    return NextResponse.json({ detail: "Could not load strategy" }, { status: 502 });
  }
}

export async function PATCH(req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const email = await requireEmail();
  if (!email) return NextResponse.json({ detail: "Please sign in" }, { status: 401 });
  if (!mongoConfigured()) return NextResponse.json({ detail: "MongoDB is not configured" }, { status: 503 });

  const { id } = await ctx.params;
  const body = (await req.json().catch(() => null)) as Partial<StrategyDoc> | null;
  if (!body) return NextResponse.json({ detail: "JSON body is required" }, { status: 400 });
  if (body.stage != null && !isStage(body.stage)) {
    return NextResponse.json({ detail: "Invalid pipeline stage" }, { status: 400 });
  }

  try {
    const strategy = await updateStrategy(email, id, body);
    if (!strategy) return NextResponse.json({ detail: "Strategy not found" }, { status: 404 });
    return NextResponse.json({ strategy: serializeStrategy(strategy) });
  } catch {
    return NextResponse.json({ detail: "Could not update strategy" }, { status: 502 });
  }
}

export async function DELETE(_req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const email = await requireEmail();
  if (!email) return NextResponse.json({ detail: "Please sign in" }, { status: 401 });
  if (!mongoConfigured()) return NextResponse.json({ detail: "MongoDB is not configured" }, { status: 503 });

  const { id } = await ctx.params;
  try {
    const ok = await deleteStrategy(email, id);
    if (!ok) return NextResponse.json({ detail: "Strategy not found" }, { status: 404 });
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ detail: "Could not delete strategy" }, { status: 502 });
  }
}
