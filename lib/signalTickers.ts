export const DEFAULT_SIGNAL_TICKERS = ["SPY", "QQQ", "NVDA", "AAPL", "MSFT", "AMD", "TSLA"] as const;

export const normalizeTicker = (t: string) => t.trim().toUpperCase();
export const isValidTicker = (t: string) => /^[A-Z0-9.-]{1,10}$/.test(t);
