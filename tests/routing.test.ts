import assert from "node:assert/strict";
import test from "node:test";
import {
  getBackendUrl,
  getBrowserApiBase,
  isLegacyRenderApiUrl,
} from "../lib/backendUrl";
import { extractArticles, normalizeCategory, normalizeSymbol } from "../lib/news";
import {
  checkoutErrorMessage,
  FALLBACK_PLANS,
  findPlan,
  formatMonthlyPrice,
  isStripeCheckoutUrl,
  mergePlans,
  planMissingStripePrice,
} from "../lib/plans";

test("browser API base stays same-origin", () => {
  assert.equal(getBrowserApiBase(), "/api/backend");
});

test("legacy Render host is detected", () => {
  assert.equal(isLegacyRenderApiUrl("https://stock-bull-bearish.onrender.com"), true);
  assert.equal(isLegacyRenderApiUrl("https://stock-dashboard-backend-634072894074.us-west4.run.app"), false);
});

test("backend URL ignores the Render news host", () => {
  const previousBackend = process.env.BACKEND_URL;
  const previousPublic = process.env.NEXT_PUBLIC_API_URL;
  process.env.BACKEND_URL = "";
  process.env.NEXT_PUBLIC_API_URL = "https://stock-bull-bearish.onrender.com";
  try {
    assert.equal(
      getBackendUrl(),
      "https://stock-dashboard-backend-634072894074.us-west4.run.app",
    );
  } finally {
    if (previousBackend === undefined) delete process.env.BACKEND_URL;
    else process.env.BACKEND_URL = previousBackend;
    if (previousPublic === undefined) delete process.env.NEXT_PUBLIC_API_URL;
    else process.env.NEXT_PUBLIC_API_URL = previousPublic;
  }
});

test("news helpers normalize symbols, categories, and article payloads", () => {
  assert.equal(normalizeSymbol(" aapl "), "AAPL");
  assert.equal(normalizeSymbol("???"), null);
  assert.equal(normalizeCategory("CRYPTO"), "crypto");
  assert.equal(normalizeCategory("nope"), "general");

  const articles = extractArticles({
    news: [{ title: "Apple rises", link: "https://example.com/a", source: "Wire" }],
  });
  assert.equal(articles.length, 1);
  assert.equal(articles[0].headline, "Apple rises");
  assert.equal(articles[0].url, "https://example.com/a");
});

test("checkout guards empty Stripe price IDs and unsafe redirects", () => {
  assert.equal(planMissingStripePrice({ id: "pro", name: "Starter", price: 1200, interval: "month", tier: "pro", stripe_price_id: "" }), true);
  assert.equal(planMissingStripePrice({ id: "pro", name: "Starter", price: 1200, interval: "month", tier: "pro", stripe_price_id: "price_123" }), false);
  assert.equal(planMissingStripePrice({ id: "pro", name: "Starter", price: 1200, interval: "month", tier: "pro" }), false);
  assert.equal(isStripeCheckoutUrl("https://checkout.stripe.com/c/pay/cs_test_123"), true);
  assert.equal(isStripeCheckoutUrl("https://evil.example/pay"), false);
  assert.match(checkoutErrorMessage("No such price"), /Stripe price IDs/);
});

test("Trading Rules stay public, appear on the AI Trading Agent, and omit paper-account secrets", async () => {
  const { readFile } = await import("node:fs/promises");
  const page = await readFile(new URL("../app/trading-rules/page.tsx", import.meta.url), "utf8");
  const legacy = await readFile(new URL("../app/my-rules/page.tsx", import.meta.url), "utf8");
  const panel = await readFile(new URL("../components/MyRulesPanel.tsx", import.meta.url), "utf8");
  const rules = await readFile(new URL("../lib/myRules.ts", import.meta.url), "utf8");
  const agent = await readFile(new URL("../app/ai-trading-agent/page.tsx", import.meta.url), "utf8");
  const nav = await readFile(new URL("../components/AppShell.tsx", import.meta.url), "utf8");
  const sitemap = await readFile(new URL("../app/sitemap.ts", import.meta.url), "utf8");
  const publicRules = `${page}\n${panel}\n${rules}`;

  assert.match(nav, /href: "\/trading-rules"/);
  assert.match(nav, /Trading Rules/);
  assert.match(nav, /aria-controls="mobile-nav"/);
  assert.match(page, /StockAI Trading Rules/);
  assert.match(legacy, /redirect\("\/trading-rules"\)/);
  assert.match(sitemap, /\/trading-rules/);
  assert.match(agent, /defaultOpen=\{false\}/);
  assert.match(agent, /Show trading rules|StockAI Trading Rules/);
  assert.match(panel, /Show trading rules/);
  assert.match(panel, /Paper-trading rules/);
  assert.match(panel, /Passive-income investing principles/);
  assert.match(panel, /Not financial advice/);
  assert.match(rules, /Copy-trade module/);
  assert.match(rules, /chosen politician/);
  assert.match(rules, /Example: an S&P 500 fund such as FXAIX/);
  assert.match(rules, /2:1/);
  assert.match(rules, /3% daily kill-switch/);
  assert.doesNotMatch(publicRules, /Owner playbook|My Rules|Moskowitz/);
  assert.doesNotMatch(publicRules, /PA3I18EFOC2E/);
  assert.doesNotMatch(publicRules, /100,091/);
  assert.doesNotMatch(publicRules, /Open Positions/i);
});

test("pricing fallbacks keep Starter and Premium prices visible", () => {
  assert.equal(formatMonthlyPrice(findPlan(FALLBACK_PLANS, "pro")?.price), "$12");
  assert.equal(formatMonthlyPrice(findPlan(FALLBACK_PLANS, "premium")?.price), "$50");
  const merged = mergePlans([{ id: "pro", name: "StockAI Starter", price: 1200, interval: "month", tier: "pro", stripe_price_id: "" }]);
  assert.equal(formatMonthlyPrice(findPlan(merged, "premium")?.price), "$50");
});
