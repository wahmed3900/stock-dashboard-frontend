# StockAI

Next.js dashboard for stock analysis, insider filings, and market signals. The live app is deployed on Vercel.

## Local development

```bash
cp .env.example .env.local
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## Environment variables

Copy `.env.example` and fill in the values you use. Browser calls stay on same-origin `/api/*` routes.

| Name | Required | Notes |
| --- | --- | --- |
| `BACKEND_URL` | Yes | Cloud Run API used by the analyzer. |
| `AUTH_SECRET`, `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | For sign-in | NextAuth / Google. |
| `MONGODB_URI` | For follows and the trading agent | Shared with the backend. |
| `ALPACA_API_KEY`, `ALPACA_SECRET_KEY`, `TRADINGVIEW_WEBHOOK_SECRET` | For paper trading | See `docs/TRADINGVIEW_ALPACA_SETUP.md`. |
| `QUIVER_API_KEY` | No | Quiver Quantitative congressional and insider trades. Missing key shows **Not connected: add API key**. |
| `UNUSUAL_WHALES_API_KEY` | No | Unusual Whales options flow. Missing key shows **Not connected: add API key**. |

SEC EDGAR and Finviz need no API key. SEC requests send a descriptive User-Agent and stay under 10 requests/second. All third-party calls run on the server.

## Market Signals

- Analyzer (`/`): Form 4 insider buys/sells plus Finviz, Quiver, Unusual Whales, a combined summary, and a risk-to-reward helper.
- `/signals`: multi-ticker watchlist. Defaults: SPY, QQQ, NVDA, AAPL, MSFT, AMD, TSLA.

## Scripts

- `npm run dev` — local server
- `npm run build` — production build
- `npm test` — unit tests
- `npm run typecheck` — TypeScript check
