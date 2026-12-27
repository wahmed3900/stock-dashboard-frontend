import { fetchFinvizSnapshot, type FinvizSnapshot } from "@/lib/finviz";
import { fetchQuiverSignals, type QuiverPayload } from "@/lib/quiver";
import { computeRiskReward } from "@/lib/riskReward";
import { fetchInsiderActivity, summarizeInsiderTrades, type InsiderFilingDetail } from "@/lib/sec";
import { isValidTicker, normalizeTicker } from "@/lib/signalTickers";
import { fetchUnusualWhalesFlow, type UnusualWhalesPayload } from "@/lib/unusualWhales";

export { DEFAULT_SIGNAL_TICKERS } from "@/lib/signalTickers";

export type Bias = "bullish" | "bearish" | "neutral" | "unknown";

export type SignalVote = {
  source: string;
  bias: Bias;
  detail: string;
};

export type CombinedSummary = {
  bias: Bias;
  score: number;
  votes: SignalVote[];
};

export type SourceState<T> =
  | { status: "ok"; data: T }
  | { status: "unavailable"; detail: string }
  | { status: "not_connected"; detail: string };

export type MarketSignalPayload = {
  ticker: string;
  days: number;
  sec: SourceState<{ filings: InsiderFilingDetail[]; summary: ReturnType<typeof summarizeInsiderTrades> }>;
  finviz: SourceState<FinvizSnapshot>;
  quiver: SourceState<Extract<QuiverPayload, { connected: true }>> | { status: "not_connected"; detail: string };
  unusualWhales:
    | SourceState<Extract<UnusualWhalesPayload, { connected: true }>>
    | { status: "not_connected"; detail: string };
  summary: CombinedSummary;
};

export { computeRiskReward, isValidTicker, normalizeTicker };

function voteFromInsider(summary: ReturnType<typeof summarizeInsiderTrades> | null): SignalVote {
  if (!summary || (summary.buys === 0 && summary.sells === 0)) {
    return { source: "SEC insiders", bias: "unknown", detail: "No open-market Form 4 buys or sells in this window." };
  }
  if (summary.netValue > 0 || (summary.netValue === 0 && summary.buys > summary.sells)) {
    return {
      source: "SEC insiders",
      bias: "bullish",
      detail: `Net insider buying: ${summary.buys} buy${summary.buys === 1 ? "" : "s"} vs ${summary.sells} sell${summary.sells === 1 ? "" : "s"}.`,
    };
  }
  if (summary.netValue < 0 || summary.sells > summary.buys) {
    return {
      source: "SEC insiders",
      bias: "bearish",
      detail: `Net insider selling: ${summary.sells} sell${summary.sells === 1 ? "" : "s"} vs ${summary.buys} buy${summary.buys === 1 ? "" : "s"}.`,
    };
  }
  return { source: "SEC insiders", bias: "neutral", detail: "Insider buys and sells are roughly balanced." };
}

function voteFromFinviz(snap: FinvizSnapshot | null): SignalVote {
  if (!snap) return { source: "Analysts", bias: "unknown", detail: "Finviz snapshot unavailable." };
  if (snap.recom == null && snap.targetPrice == null) {
    const bits = [snap.category, snap.aum ? `AUM ${snap.aum}` : null, snap.expense ? `expense ${snap.expense}` : null].filter(Boolean);
    return {
      source: "Analysts",
      bias: "unknown",
      detail: bits.length ? `No analyst rating on this snapshot · ${bits.join(" · ")}` : "No analyst rating or target on this Finviz snapshot.",
    };
  }
  const price = snap.price;
  const target = snap.targetPrice;
  const recom = snap.recom;
  const bits: string[] = [];
  if (snap.recomLabel) bits.push(`rating ${snap.recomLabel}${recom != null ? ` (${recom.toFixed(2)})` : ""}`);
  if (target != null && price != null) {
    const upside = ((target - price) / price) * 100;
    bits.push(`target ${upside >= 0 ? "+" : ""}${upside.toFixed(1)}% vs price`);
  }
  const detail = bits.join(" · ") || "Analyst snapshot loaded.";

  let score = 0;
  if (recom != null) {
    if (recom <= 2.5) score += 1;
    else if (recom >= 3.5) score -= 1;
  }
  if (target != null && price != null) {
    if (target > price * 1.05) score += 1;
    else if (target < price * 0.95) score -= 1;
  }
  const bias: Bias = score > 0 ? "bullish" : score < 0 ? "bearish" : "neutral";
  return { source: "Analysts", bias, detail };
}

function voteFromFlow(uw: UnusualWhalesPayload | null): SignalVote {
  if (!uw || uw.connected === false) {
    return { source: "Options flow", bias: "unknown", detail: "Unusual Whales is not connected." };
  }
  if (!uw.callPremium && !uw.putPremium) {
    return { source: "Options flow", bias: "unknown", detail: "No recent call or put premium to compare." };
  }
  if (uw.callPremium > uw.putPremium * 1.15) {
    return { source: "Options flow", bias: "bullish", detail: "Unusual call premium is ahead of put premium." };
  }
  if (uw.putPremium > uw.callPremium * 1.15) {
    return { source: "Options flow", bias: "bearish", detail: "Unusual put premium is ahead of call premium." };
  }
  return { source: "Options flow", bias: "neutral", detail: "Call and put premium are close." };
}

function voteFromCongress(quiver: QuiverPayload | null): SignalVote {
  if (!quiver || quiver.connected === false) {
    return { source: "Congress", bias: "unknown", detail: "Quiver Quantitative is not connected." };
  }
  const buys = quiver.congress.filter((t) => /purchase|buy/i.test(t.transaction)).length;
  const sells = quiver.congress.filter((t) => /sale|sell/i.test(t.transaction)).length;
  if (!buys && !sells) return { source: "Congress", bias: "unknown", detail: "No recent congressional trades for this ticker." };
  if (buys > sells) return { source: "Congress", bias: "bullish", detail: `${buys} congressional purchase${buys === 1 ? "" : "s"} vs ${sells} sale${sells === 1 ? "" : "s"}.` };
  if (sells > buys) return { source: "Congress", bias: "bearish", detail: `${sells} congressional sale${sells === 1 ? "" : "s"} vs ${buys} purchase${buys === 1 ? "" : "s"}.` };
  return { source: "Congress", bias: "neutral", detail: "Congressional purchases and sales are balanced." };
}

export function combineSignals(votes: SignalVote[]): CombinedSummary {
  const scored = votes.filter((v) => v.bias === "bullish" || v.bias === "bearish" || v.bias === "neutral");
  const score = scored.reduce((sum, v) => sum + (v.bias === "bullish" ? 1 : v.bias === "bearish" ? -1 : 0), 0);
  const bias: Bias = !scored.length ? "unknown" : score > 0 ? "bullish" : score < 0 ? "bearish" : "neutral";
  return { bias, score, votes };
}

export async function loadMarketSignals(ticker: string, days = 90): Promise<MarketSignalPayload> {
  const symbol = normalizeTicker(ticker);
  const windowDays = Math.min(90, Math.max(30, Math.floor(days) || 90));

  const [secResult, finvizResult, quiverResult, uwResult] = await Promise.allSettled([
    fetchInsiderActivity(symbol, { days: windowDays, limit: 10 }),
    fetchFinvizSnapshot(symbol),
    fetchQuiverSignals(symbol),
    fetchUnusualWhalesFlow(symbol),
  ]);

  const sec: MarketSignalPayload["sec"] =
    secResult.status === "fulfilled"
      ? { status: "ok", data: { filings: secResult.value.filings, summary: summarizeInsiderTrades(secResult.value.filings) } }
      : { status: "unavailable", detail: secResult.reason instanceof Error ? secResult.reason.message : "SEC data unavailable" };

  const finviz: MarketSignalPayload["finviz"] =
    finvizResult.status === "fulfilled"
      ? { status: "ok", data: finvizResult.value }
      : { status: "unavailable", detail: "Finviz snapshot unavailable. The quote page may be blocked or delayed." };

  let quiver: MarketSignalPayload["quiver"];
  if (quiverResult.status === "fulfilled" && quiverResult.value.connected === false) {
    quiver = { status: "not_connected", detail: quiverResult.value.detail };
  } else if (quiverResult.status === "fulfilled" && quiverResult.value.connected) {
    quiver = { status: "ok", data: quiverResult.value };
  } else {
    quiver = { status: "unavailable", detail: "Quiver data is temporarily unavailable." };
  }

  let unusualWhales: MarketSignalPayload["unusualWhales"];
  if (uwResult.status === "fulfilled" && uwResult.value.connected === false) {
    unusualWhales = { status: "not_connected", detail: uwResult.value.detail };
  } else if (uwResult.status === "fulfilled" && uwResult.value.connected) {
    unusualWhales = { status: "ok", data: uwResult.value };
  } else {
    unusualWhales = { status: "unavailable", detail: "Unusual Whales data is temporarily unavailable." };
  }

  const summary = combineSignals([
    voteFromInsider(sec.status === "ok" ? sec.data.summary : null),
    voteFromFinviz(finviz.status === "ok" ? finviz.data : null),
    voteFromFlow(uwResult.status === "fulfilled" ? uwResult.value : null),
    voteFromCongress(quiverResult.status === "fulfilled" ? quiverResult.value : null),
  ]);

  return { ticker: symbol, days: windowDays, sec, finviz, quiver, unusualWhales, summary };
}
