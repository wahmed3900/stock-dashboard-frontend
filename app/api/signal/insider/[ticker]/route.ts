import { NextRequest, NextResponse } from "next/server";
import { fetchForm4, fetchInsiderActivity, getCik, roleLabel } from "@/lib/sec";

export const maxDuration = 30;

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ ticker: string }> },
) {
  const { ticker: rawTicker } = await context.params;
  const ticker = rawTicker.trim().toUpperCase();
  if (!/^[A-Z0-9.-]{1,10}$/.test(ticker)) {
    return NextResponse.json({ detail: "Invalid ticker" }, { status: 400 });
  }
  const requestedLimit = Number(request.nextUrl.searchParams.get("limit") ?? 20);
  const limit = Number.isFinite(requestedLimit) ? Math.min(100, Math.max(1, Math.floor(requestedLimit))) : 20;
  const parse = request.nextUrl.searchParams.get("parse") !== "0";
  const requestedDays = Number(request.nextUrl.searchParams.get("days") ?? 90);
  const days = Number.isFinite(requestedDays) ? Math.min(90, Math.max(30, Math.floor(requestedDays))) : 90;

  try {
    if (!parse) {
      const cik = await getCik(ticker);
      if (!cik) return NextResponse.json({ detail: `No SEC filer found for ${ticker}` }, { status: 404 });
      const filings = (await fetchForm4(cik, { limit })).map(({ date, url }) => ({ date, url }));
      return NextResponse.json({ ticker, filings }, { headers: { "Cache-Control": "public, s-maxage=900, stale-while-revalidate=3600" } });
    }

    const cik = await getCik(ticker);
    if (!cik) {
      return NextResponse.json(
        { ticker, days, filings: [] },
        { headers: { "Cache-Control": "public, s-maxage=900, stale-while-revalidate=3600" } },
      );
    }
    const activity = await fetchInsiderActivity(ticker, { days, limit: Math.min(limit, 12) });
    const filings = activity.filings.map((filing) => ({
      date: filing.date,
      url: filing.url,
      owner: filing.owner?.name ?? null,
      role: roleLabel(filing.owner),
      trades: filing.trades,
      parseError: filing.parseError ?? null,
    }));
    return NextResponse.json(
      { ticker, days, filings },
      { headers: { "Cache-Control": "public, s-maxage=900, stale-while-revalidate=3600" } },
    );
  } catch (error) {
    const status = typeof error === "object" && error && "status" in error ? Number((error as { status: number }).status) : 0;
    if (status === 404) return NextResponse.json({ detail: `No SEC filer found for ${ticker}` }, { status: 404 });
    return NextResponse.json({ detail: "SEC filings are temporarily unavailable. Please try again." }, { status: 502 });
  }
}
