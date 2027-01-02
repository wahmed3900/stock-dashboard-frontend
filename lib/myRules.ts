export type ModuleTone = "core" | "optional" | "ideas";

export type TradingModule = {
  name: string;
  status: string;
  tone: ModuleTone;
  summary: string;
  rules: string[];
};

export type StageId = "research" | "build" | "optimize" | "forward_test" | "risk" | "trader";

export const MODULES: TradingModule[] = [
  {
    name: "Main trader module",
    status: "Core",
    tone: "core",
    summary: "Trade a short list of liquid stocks and index ETFs, long or short, plus defined-risk index options.",
    rules: [
      "Keep the stock list small and liquid. Example tickers: SPY, QQQ, NVDA, AAPL, MSFT, AMD, TSLA",
      "Enter only when trend, RSI, and a second opinion agree",
      "Long example: short-term trend above the longer trend, RSI in a healthy 50–70 range",
      "Short example: short-term trend below the longer trend, RSI in a weak 30–50 range",
      "Skip any setup whose reward-to-risk is under 2:1",
      "Use a bracket: entry, stop, and target together. Example: about 2% stop and 4% target",
      "Size stocks at about 5% of equity each, with at most 3 open stock positions",
      "Index options: risk about 1% of equity, at most 1 open. Example underlyings: SPY, QQQ",
      "Prefer 30–45 days to expiration. Exit near +100%, −50%, or 7 days left",
      "Treat outside signals as a veto, not a trigger. Bearish news can block a long; bullish news can block a short",
    ],
  },
  {
    name: "Crypto module",
    status: "Optional",
    tone: "optional",
    summary: "A 24/7 crypto sleeve. Turn new entries off when the evidence is weak.",
    rules: [
      "Trade only a short list of major coins. Example: BTC, ETH, SOL",
      "If backtests lose money or only break even, pause new entries",
      "While paused, keep watching exits on anything still open",
      "If you turn entries back on, keep the position count small. Example cap: 2",
    ],
  },
  {
    name: "Macro module",
    status: "Ideas only",
    tone: "ideas",
    summary: "Scan forex and futures for context. Do not place orders the broker cannot support.",
    rules: [
      "Watch major FX pairs and liquid futures for market context. Example: EUR, GBP, JPY, S&P, Nasdaq, oil, gold",
      "Use the scan for trade ideas and a morning briefing",
      "If the connected broker cannot trade forex or futures, place zero orders from this module",
    ],
  },
  {
    name: "Copy-trade module",
    status: "Optional",
    tone: "optional",
    summary: "Copy a chosen politician's newly disclosed trades from public filings.",
    rules: [
      "Follow one public disclosure source and copy only newly reported trades",
      "Size a copied stock trade at about 5% of equity",
      "If a filing includes options, cap premium at about 2% of equity",
      "Keep at most 10 open copy positions and 40% of equity in the copy book",
      "Skip filings that are more than 60 days old",
      "Sell only lots this module bought. Do not open short sales from a copied sell",
      "Skip a ticker already held or ordered by another module",
    ],
  },
  {
    name: "Wheel options module",
    status: "Optional",
    tone: "optional",
    summary: "Sell cash-secured puts on lower-priced names, then covered calls if assigned.",
    rules: [
      "Sell cash-secured puts only on liquid tickers under $100",
      "Cap each ticker at about 10% of equity, with at most 3 tickers",
      "Keep total collateral near 30% of equity and hold at least 10% cash",
      "Sell covered calls only above adjusted cost basis",
      "Prefer 30–45 days to expiration and a modest delta, about 0.20–0.30",
      "Take profit near 50%. Roll only for a net credit, and only a couple of times",
      "Skip expirations that span earnings, and avoid new trades around FOMC or CPI",
      "Example wheel tickers: XLF, XLE, BAC, KO, NKE",
    ],
  },
];

export const GUARDRAILS = [
  {
    title: "Paper-only lock",
    text: "Practice-trading modules should refuse any live brokerage server. Real money stays untouched until you choose otherwise.",
  },
  {
    title: "Modules don’t clash",
    text: "Each module tags its own orders, tracks its own lots, and skips tickers held by another module.",
  },
  {
    title: "3% daily kill-switch",
    text: "If daily equity drops 3%, stop opening new trades for the rest of the day.",
  },
  {
    title: "No late-day chasing",
    text: "Stop new stock entries in the last 20 minutes before the close.",
  },
];

export const PASSIVE_INCOME = [
  {
    n: 1,
    title: "Dividends first",
    text: "Treat income investing as a dividend plan. Example income holdings: dividend REITs such as O or EPR. Higher-yield names can be a smaller sleeve.",
  },
  {
    n: 2,
    title: "70/30 rule",
    text: "Keep about 70% in steadier picks and about 30% in higher-yield, riskier picks.",
  },
  {
    n: 3,
    title: "Cash first",
    text: "Cover bills and rent before any new real-money buys.",
  },
  {
    n: 4,
    title: "One low-cost growth core",
    text: "Use one low-cost index fund for growth, with small automatic buys. Example: an S&P 500 fund such as FXAIX. The income sleeve is separate from that growth core.",
  },
  {
    n: 5,
    title: "Reinvest and keep buying",
    text: "Reinvest dividends and keep buying on a regular schedule. Set a first monthly dividend goal and track progress toward it.",
  },
  {
    n: 6,
    title: "Log every trade",
    text: "Write down every trade. Check that these rules were followed.",
  },
];

export const STAGE_RULES: Record<StageId, { title: string; rules: string[] }> = {
  research: {
    title: "Research rules",
    rules: [
      "Start with a short liquid universe",
      "Require trend, RSI, and a second opinion",
      "Copy-trade only newly disclosed public filings",
      "Pause a module when the evidence is weak",
    ],
  },
  build: {
    title: "Build rules",
    rules: [
      "Attach stop and target to the entry",
      "Keep paper mode locked",
      "Tag each module’s orders so they do not clash",
    ],
  },
  optimize: {
    title: "Optimise rules",
    rules: [
      "Keep a setup only if reward-to-risk is at least 2:1",
      "Reject a module whose backtests lose or break even",
      "Past results do not guarantee future results",
    ],
  },
  forward_test: {
    title: "Forward-test rules",
    rules: [
      "Forward-test on paper trading only",
      "Log every trade and check the rules",
      "Paper fills can look cleaner than real-money fills",
    ],
  },
  risk: {
    title: "Risk rules",
    rules: [
      "Minimum 2:1 reward-to-risk",
      "3% daily kill-switch",
      "Cap size per trade and per module",
      "Cash and bills come before new buys",
    ],
  },
  trader: {
    title: "Trader rules",
    rules: [
      "Paper-only lock stays on",
      "Kill-switch and emergency pause both stop new risk",
      "No new stock entries in the last 20 minutes",
      "Log every fill",
    ],
  },
};
