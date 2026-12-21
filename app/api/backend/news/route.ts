import { NextRequest, NextResponse } from "next/server";
import { loadNews, normalizeCategory, normalizeSymbol } from "@/lib/news";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const symbolParam = req.nextUrl.searchParams.get("symbol");
  const symbol = symbolParam ? normalizeSymbol(symbolParam) : null;
  if (symbolParam && !symbol) {
    return NextResponse.json({ detail: "Invalid symbol", articles: [] }, { status: 400 });
  }

  const limitParam = Number(req.nextUrl.searchParams.get("limit") ?? "");
  const limit = Number.isFinite(limitParam) && limitParam > 0 ? limitParam : undefined;

  try {
    const result = await loadNews({
      symbol: symbol ?? undefined,
      category: symbol ? undefined : normalizeCategory(req.nextUrl.searchParams.get("category")),
      limit,
    });
    return NextResponse.json(
      { articles: result.articles, source: result.source },
      { headers: { "Cache-Control": "public, s-maxage=60, stale-while-revalidate=120" } },
    );
  } catch (err) {
    console.error("[api/backend/news] news fetch failed", err);
    return NextResponse.json(
      { detail: "News is temporarily unavailable", articles: [] },
      { status: 502, headers: { "Cache-Control": "no-store" } },
    );
  }
}
