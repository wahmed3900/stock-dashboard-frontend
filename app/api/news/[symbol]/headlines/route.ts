import { NextRequest, NextResponse } from "next/server";
import { loadNews, normalizeSymbol } from "@/lib/news";

export const dynamic = "force-dynamic";

export async function GET(
  req: NextRequest,
  ctx: { params: Promise<{ symbol: string }> },
) {
  const { symbol: raw } = await ctx.params;
  const symbol = normalizeSymbol(raw);
  if (!symbol) {
    return NextResponse.json({ detail: "Invalid symbol", articles: [] }, { status: 400 });
  }

  const limitParam = Number(req.nextUrl.searchParams.get("limit") ?? "");
  const limit = Number.isFinite(limitParam) && limitParam > 0 ? limitParam : undefined;

  try {
    const result = await loadNews({ symbol, headlines: true, limit });
    return NextResponse.json(
      { articles: result.articles, source: result.source, symbol },
      { headers: { "Cache-Control": "public, s-maxage=60, stale-while-revalidate=120" } },
    );
  } catch (err) {
    console.error(`[api/news/${symbol}/headlines] news fetch failed`, err);
    return NextResponse.json(
      { detail: "News is temporarily unavailable", articles: [] },
      { status: 502, headers: { "Cache-Control": "no-store" } },
    );
  }
}
