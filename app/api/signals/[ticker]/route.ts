import { NextRequest, NextResponse } from "next/server";
import { isValidTicker, loadMarketSignals, normalizeTicker } from "@/lib/marketSignals";

export const maxDuration = 30;

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ ticker: string }> },
) {
  const { ticker: rawTicker } = await context.params;
  const ticker = normalizeTicker(rawTicker);
  if (!isValidTicker(ticker)) {
    return NextResponse.json({ detail: "Invalid ticker" }, { status: 400 });
  }
  const requestedDays = Number(request.nextUrl.searchParams.get("days") ?? 90);
  const days = Number.isFinite(requestedDays) ? requestedDays : 90;

  try {
    const payload = await loadMarketSignals(ticker, days);
    return NextResponse.json(payload, {
      headers: { "Cache-Control": "public, s-maxage=300, stale-while-revalidate=900" },
    });
  } catch {
    return NextResponse.json({ detail: "Market signals are temporarily unavailable. Please try again." }, { status: 502 });
  }
}
