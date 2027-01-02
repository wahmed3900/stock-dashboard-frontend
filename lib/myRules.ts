export type BotTone = "active" | "paused" | "ideas";

export type BotRule = {
  name: string;
  status: string;
  tone: BotTone;
  summary: string;
  rules: string[];
};

export type StageId = "research" | "build" | "optimize" | "forward_test" | "risk" | "trader";

export const BOTS: BotRule[] = [
  {
    name: "Bot 1 · Main Trader",
    status: "Active",
    tone: "active",
    summary: "7 big tech/index stocks, long and short, plus SPY/QQQ options.",
    rules: [
      "Universe: SPY, QQQ, NVDA, AAPL, MSFT, AMD, TSLA",
      "Picks trades with trend + RSI + 2:1 reward-to-risk + outside signals",
      "Longs: EMA 12 above EMA 26 and price above EMA 100; RSI 50–70",
      "Shorts: EMA 12 below EMA 26 and price below EMA 100; RSI 30–50",
      "Stop about 2%, target about 4%. Skip anything under 2:1 R:R",
      "Bracket orders: entry + stop + target together",
      "Size: 5% of equity per stock, max 3 open stocks",
      "Options: SPY/QQQ only, 1% equity risk, max 1 open",
      "Options: 30–45 DTE, 0.40–0.60 delta; exit at +100% / −50% or ≤7 DTE",
      "Outside signals: SEC Form 4 and Finviz. Bearish blocks longs; bullish blocks shorts",
      "Runs every 15 minutes on weekdays",
    ],
  },
  {
    name: "Bot 1b · Crypto",
    status: "Paused",
    tone: "paused",
    summary: "BTC, ETH, SOL every 15 minutes, 24/7.",
    rules: [
      "New entries are off",
      "Backtests lost money or broke even, so it stays paused",
      "Exits are still watched if anything were open",
      "Max 2 positions when entries are turned back on",
    ],
  },
  {
    name: "Bot 1c · Macro",
    status: "Ideas only",
    tone: "ideas",
    summary: "Forex and futures scan. Analysis only — no orders.",
    rules: [
      "Watches EUR, GBP, JPY plus S&P, Nasdaq, oil, and gold",
      "Weekday morning scan for trade ideas and market context",
      "Alpaca cannot trade forex or futures, so this bot never places orders",
    ],
  },
  {
    name: "Bot 2 · Politician Copy-Trader",
    status: "Active",
    tone: "active",
    summary: "Copies newly disclosed trades from Rep. Jared Moskowitz.",
    rules: [
      "Source: public Capitol Trades filings",
      "5% of equity per copied stock trade",
      "Options copies: up to 2% of equity in premium",
      "Max 10 open copy positions",
      "40% total equity cap across all copied trades",
      "Skips filings more than 60 days old",
      "Sells only lots this bot bought. Never opens short sales",
      "Skips tickers already held or ordered by Bot 1",
    ],
  },
  {
    name: "Bot 3 · Wheel Options",
    status: "Active",
    tone: "active",
    summary: "Sells cash-secured puts, then covered calls if assigned.",
    rules: [
      "Cash-secured puts on tickers under $100",
      "10% of equity per ticker, max 3 tickers",
      "30% total collateral cap; keep at least 10% cash",
      "Covered calls only above adjusted cost basis",
      "Prefers 30–45 DTE and 0.20–0.30 delta",
      "Take profit at 50%. Roll only for a net credit, max 2 rolls",
      "Skip expirations that span earnings; no new trades around FOMC or CPI",
      "Universe: XLF, XLE, EEM, BAC, WFC, SCHW, KO, VZ, PFE, NKE, SLV",
    ],
  },
];

export const GUARDRAILS = [
  {
    title: "Paper-only lock",
    text: "Code rejects any server except the Alpaca paper API. Real money cannot be touched.",
  },
  {
    title: "Bots don’t clash",
    text: "Each bot tags its own orders, tracks its own lots, and skips tickers held by the other bots.",
  },
  {
    title: "3% daily kill-switch",
    text: "If daily equity drops 3%, Bot 1 stops opening new trades for the rest of the day.",
  },
  {
    title: "No late-day chasing",
    text: "Bot 1 stops new stock entries in the last 20 minutes before the close (12:40 PM PT).",
  },
];

export const PASSIVE_INCOME = [
  {
    n: 1,
    title: "Dividends first",
    text: "Income comes from dividend REITs: EPR, O, APLE, LTC, DOC. Higher-yield picks: AGNC and GNL.",
  },
  {
    n: 2,
    title: "70/30 rule",
    text: "About 70% in steadier picks. About 30% in higher-yield, riskier picks.",
  },
  {
    n: 3,
    title: "Cash first",
    text: "Bills and rent get covered before any new real-money buys.",
  },
  {
    n: 4,
    title: "One low-cost growth core",
    text: "FXAIX (S&P 500, 0.015% fee, about 1.1% yield) with small automatic buys. FXAIX is for growth. REITs are the income engine.",
  },
  {
    n: 5,
    title: "Reinvest and keep buying",
    text: "Turn on DRIP. Keep buying monthly. First goal: $100/month in dividends.",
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
      "Bot 1 universe: SPY, QQQ, NVDA, AAPL, MSFT, AMD, TSLA",
      "Signals: trend (EMA 12/26/100) + RSI + outside signals",
      "Bot 2 copies newly disclosed Rep. Jared Moskowitz trades",
      "Bot 3 wheel universe is liquid tickers under $100",
      "Crypto entries stay paused. Macro is ideas only",
    ],
  },
  build: {
    title: "Build rules",
    rules: [
      "Bot 1 uses bracket orders: entry + stop + target",
      "Paper-only lock: refuse any live Alpaca server",
      "Each bot tags its own orders so they do not clash",
    ],
  },
  optimize: {
    title: "Optimise rules",
    rules: [
      "Keep a setup only if reward-to-risk is at least 2:1",
      "Crypto stays paused: backtests lost money or broke even",
      "Past results do not guarantee future results",
    ],
  },
  forward_test: {
    title: "Forward-test rules",
    rules: [
      "Forward tests run on Alpaca paper trading only",
      "Log every trade and check that the rules were followed",
      "Paper fills can look cleaner than real-money fills",
    ],
  },
  risk: {
    title: "Risk rules",
    rules: [
      "Minimum 2:1 reward-to-risk. Skip weaker setups",
      "3% daily kill-switch halts new Bot 1 trades",
      "Bot 1: 5% of equity per stock, max 3; 1% risk per option, max 1",
      "Bot 2: 5% per trade, max 10, 40% total cap",
      "Bot 3: 10% per ticker, max 3, 30% total collateral",
      "Passive income: 70/30 split, and cash first for bills and rent",
    ],
  },
  trader: {
    title: "Trader rules",
    rules: [
      "Paper-only lock stays on",
      "3% daily kill-switch and the emergency pause both stop new risk",
      "No new Bot 1 stock entries in the last 20 minutes before the close",
      "Bots skip tickers held by the other bots",
      "Log every trade after it fills",
    ],
  },
};
