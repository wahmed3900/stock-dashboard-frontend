import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { parseFinvizSnapshot, recomLabel } from "../lib/finviz";
import { combineSignals } from "../lib/marketSignals";
import { DEFAULT_SIGNAL_TICKERS } from "../lib/signalTickers";
import { fetchQuiverSignals } from "../lib/quiver";
import { computeRiskReward } from "../lib/riskReward";
import { form4XmlUrl, parseForm4Xml, summarizeInsiderTrades, tradeAction } from "../lib/sec";
import { fetchUnusualWhalesFlow } from "../lib/unusualWhales";

const here = dirname(fileURLToPath(import.meta.url));
const form4 = readFileSync(join(here, "fixtures/aapl-form4.xml"), "utf8");

test("default watchlist matches the requested tickers", () => {
  assert.deepEqual([...DEFAULT_SIGNAL_TICKERS], ["SPY", "QQQ", "NVDA", "AAPL", "MSFT", "AMD", "TSLA"]);
});

test("Form 4 XML parser reads insider, role, sell code, shares, and value", () => {
  const parsed = parseForm4Xml(form4);
  assert.equal(parsed.ticker, "AAPL");
  assert.equal(parsed.owner.name, "Newstead Jennifer");
  assert.equal(parsed.owner.title, "SVP, GC and Government Affairs");
  assert.equal(parsed.owner.isOfficer, true);
  assert.equal(parsed.trades.length, 1);
  assert.equal(parsed.trades[0].code, "S");
  assert.equal(parsed.trades[0].action, "sell");
  assert.equal(parsed.trades[0].shares, 2480);
  assert.equal(parsed.trades[0].price, 345.04);
  assert.equal(parsed.trades[0].value, 855699);
  assert.equal(tradeAction("P"), "buy");
});

test("Form 4 XML URL drops the rendered XSL folder", () => {
  assert.equal(
    form4XmlUrl("0000320193", "0001140361-26-049485", "xslF345X06/form4.xml"),
    "https://www.sec.gov/Archives/edgar/data/320193/000114036126049485/form4.xml",
  );
});

test("insider summary nets buys against sells", () => {
  const summary = summarizeInsiderTrades([
    {
      accession: "1",
      date: "2026-12-01",
      url: "https://example.com",
      xmlUrl: "https://example.com/xml",
      owner: null,
      trades: [
        { date: "2026-12-01", code: "P", action: "buy", shares: 10, price: 5, value: 50, acquiredDisposed: "A", sharesOwnedAfter: 10, security: "Common Stock" },
        { date: "2026-12-01", code: "S", action: "sell", shares: 4, price: 5, value: 20, acquiredDisposed: "D", sharesOwnedAfter: 6, security: "Common Stock" },
      ],
    },
  ]);
  assert.equal(summary.buys, 1);
  assert.equal(summary.sells, 1);
  assert.equal(summary.netValue, 30);
});

test("Finviz snapshot parser reads analyst, target, short float, and insider stats", () => {
  const html = `
    <div class="snapshot-td-label">Recom</div></td><td><div class="snapshot-td-content"><b>2.27</b></div>
    <div class="snapshot-td-label">Target Price</div></td><td><div class="snapshot-td-content"><b>350.40</b></div>
    <div class="snapshot-td-label">Short Float</div></td><td><div class="snapshot-td-content"><b>1.03%</b></div>
    <div class="snapshot-td-label">Insider Own</div></td><td><div class="snapshot-td-content"><b>0.12%</b></div>
    <div class="snapshot-td-label">Insider Trans</div></td><td><div class="snapshot-td-content"><b>-2.83%</b></div>
    <div class="snapshot-td-label">Price</div></td><td><div class="snapshot-td-content"><b>345.67</b></div>
    <div class="snapshot-td-label">Market Cap</div></td><td><div class="snapshot-td-content"><b>5023.34B</b></div>
    <div class="snapshot-td-label">P/E</div></td><td><div class="snapshot-td-content"><b>38.52</b></div>
  `;
  const snap = parseFinvizSnapshot(html, "aapl");
  assert.equal(snap.recom, 2.27);
  assert.equal(snap.recomLabel, "Buy");
  assert.equal(snap.targetPrice, 350.4);
  assert.equal(snap.shortFloat, "1.03%");
  assert.equal(snap.insiderOwn, "0.12%");
  assert.equal(recomLabel(4.6), "Strong Sell");

  const etf = parseFinvizSnapshot(`
    <div class="snapshot-td-label">Category</div></td><td><div class="snapshot-td-content"><b>US Equities</b></div>
    <div class="snapshot-td-label">Sponsor</div></td><td><div class="snapshot-td-content"><b>State Street</b></div>
    <div class="snapshot-td-label">AUM</div></td><td><div class="snapshot-td-content"><b>790.18B</b></div>
    <div class="snapshot-td-label">Expense</div></td><td><div class="snapshot-td-content"><b>0.09%</b></div>
    <div class="snapshot-td-label">Price</div></td><td><div class="snapshot-td-content"><b>740.23</b></div>
  `, "SPY");
  assert.equal(etf.aum, "790.18B");
  assert.equal(etf.expense, "0.09%");
  assert.equal(etf.recom, null);
});

test("risk-to-reward flags 2:1 or better as good", () => {
  const good = computeRiskReward({ entry: 100, stop: 95, target: 110 });
  assert.ok(!("error" in good));
  if ("error" in good) return;
  assert.equal(good.ratio, 2);
  assert.equal(good.good, true);
  const weak = computeRiskReward({ entry: 100, stop: 95, target: 108 });
  assert.ok(!("error" in weak) && weak.good === false);
});

test("combined summary ignores unknown votes", () => {
  const summary = combineSignals([
    { source: "SEC insiders", bias: "bearish", detail: "selling" },
    { source: "Analysts", bias: "bullish", detail: "buy" },
    { source: "Options flow", bias: "unknown", detail: "offline" },
  ]);
  assert.equal(summary.bias, "neutral");
});

test("missing Quiver and Unusual Whales keys return a not-connected state", async () => {
  const previousQuiver = process.env.QUIVER_API_KEY;
  const previousUw = process.env.UNUSUAL_WHALES_API_KEY;
  delete process.env.QUIVER_API_KEY;
  delete process.env.UNUSUAL_WHALES_API_KEY;
  try {
    const quiver = await fetchQuiverSignals("AAPL");
    const uw = await fetchUnusualWhalesFlow("AAPL");
    assert.equal(quiver.connected, false);
    assert.equal(uw.connected, false);
    if (!quiver.connected) assert.match(quiver.detail, /Not connected: add API key/);
    if (!uw.connected) assert.match(uw.detail, /Not connected: add API key/);
  } finally {
    if (previousQuiver === undefined) delete process.env.QUIVER_API_KEY;
    else process.env.QUIVER_API_KEY = previousQuiver;
    if (previousUw === undefined) delete process.env.UNUSUAL_WHALES_API_KEY;
    else process.env.UNUSUAL_WHALES_API_KEY = previousUw;
  }
});
