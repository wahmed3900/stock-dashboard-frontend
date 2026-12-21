// Intercept /api/backend/news/* so the Cloud Run rewrite does not surface a
// bare 502 when the main backend news provider is down.
import { NextRequest, NextResponse } from "next/server";
import { loadNews, normalizeCategory, normalizeSymbol } from "@/lib/news";

export const dynamic = "force-dynamic";

export async function GET(
  req: NextRequest,
  ctx: { params: Promise<{ path: string[] }> },
) {
  const { path } = await ctx.params;
  const [first, second] = path ?? [];
  const headlines = second === "headlines";
  const limitParam = Number(req.nextUrl.searchParams.get("limit") ?? "");
  const limit = Number.isFinite(limitParam) && limitParam > 0 ? limitParam : undefined;

  if (!first) {
    const symbolParam = req.nextUrl.searchParams.get("symbol");
    const symbol = symbolParam ? normalizeSymbol(symbolParam) : null;
    if (symbolParam && !symbol) {
      return NextResponse.json({ detail: "Invalid symbol", articles: [] }, { status: 400 });
    }
    try {
      const result = await loadNews({
        symbol: symbol ?? undefined,
        category: symbol ? undefined : normalizeCategory(req.nextUrl.searchParams.get("category")),
        limit,
      });
      return NextResponse.json({ articles: result.articles, source: result.source });
    } catch (err) {
      console.error("[api/backend/news] news fetch failed", err);
      return NextResponse.json({ detail: "News is temporarily unavailable", articles: [] }, { status: 502 });
    }
  }

  const symbol = normalizeSymbol(first);
  if (!symbol) {
    return NextResponse.json({ detail: "Invalid symbol", articles: [] }, { status: 400 });
  }
  if (second && second !== "headlines") {
    return NextResponse.json({ detail: "Not found" }, { status: 404 });
  }

  try {
    const result = await loadNews({ symbol, headlines, limit });
    return NextResponse.json({ articles: result.articles, source: result.source, symbol });
  } catch (err) {
    console.error(`[api/backend/news/${symbol}] news fetch failed`, err);
    return NextResponse.json({ detail: "News is temporarily unavailable", articles: [] }, { status: 502 });
  }
}
