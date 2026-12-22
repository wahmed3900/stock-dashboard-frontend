# TradingView → Alpaca paper trading setup

StockAI can receive TradingView strategy alerts and place **Alpaca paper** orders. Alpaca API keys stay on the server. TradingView only sends a shared webhook secret plus the order fields.

## 1. Create Alpaca paper API keys

1. Sign in at [Alpaca](https://app.alpaca.markets/).
2. Switch to the **Paper Trading** account.
3. Open **API Keys** and generate a key pair.
4. Copy the key ID and secret. You will paste them into Vercel, not into TradingView.

## 2. Set Vercel environment variables

In the Vercel project → **Settings → Environment Variables**, add:

| Name | Required | Notes |
| --- | --- | --- |
| `ALPACA_API_KEY` | Yes | Paper key ID. `Alpaca_API_KEY` is also accepted if that name already exists. |
| `ALPACA_SECRET_KEY` | Yes | Paper secret key. |
| `TRADINGVIEW_WEBHOOK_SECRET` | Yes | Long random string shared only with TradingView alerts. |
| `ALPACA_PAPER` | No | Optional. Paper mode is the default. Set `true` to be explicit. |
| `ALPACA_BASE_URL` | No | Optional override. Defaults to `https://paper-api.alpaca.markets`. |
| `MONGODB_URI` | Recommended | Stores strategies, webhook logs, and the kill-switch. |
| `MONGODB_DB_NAME` | No | Defaults to `stock_dashboard`. |

Optional risk caps:

- `ALPACA_MAX_NOTIONAL_PER_TRADE` (default `1000`)
- `ALPACA_MAX_QTY_PER_TRADE` (default `50`)
- `ALPACA_DAILY_LOSS_PCT` (default `5`)
- `ALPACA_MAX_DRAWDOWN_PCT` (default `10`)
- `TRADING_KILL_SWITCH=true` forces trading paused until the env var is removed

Redeploy after saving the variables.

## 3. Confirm the webhook is configured

Open:

```text
https://YOUR-DOMAIN/api/tradingview/webhook
```

The JSON should show `alpaca_keys_configured`, `webhook_secret_configured`, `paper_mode`, and `kill_switch`. It never returns secret values.

Signed-in users can also use **AI Trading Agent** (`/ai-trading-agent`) for the same checklist, paper account status, and a **Send Test Paper Order** button.

## 4. Create the TradingView alert

1. Open `/ai-trading-agent`, go to **Build**, and copy the webhook URL:
   `https://YOUR-DOMAIN/api/tradingview/webhook`
2. Copy the Long, Short, or Close JSON payload.
3. Replace `YOUR_TRADINGVIEW_WEBHOOK_SECRET` with the Vercel secret.
4. In TradingView, create an alert on the strategy:
   - **Webhook URL**: the StockAI webhook URL
   - **Message**: the JSON payload
5. TradingView will substitute `{{ticker}}`. You can also use the Pine `alert_message` snippet from the same page.

Example long entry:

```json
{
  "secret": "YOUR_TRADINGVIEW_WEBHOOK_SECRET",
  "ticker": "{{ticker}}",
  "action": "buy",
  "qty": "1"
}
```

Supported `action` values: `buy` / `long`, `sell` / `short`, `close`. Size with `qty` or `notional`. Optional `tp_pct` and `sl_pct` attach a bracket when a share quantity is used.

The secret can also be sent as an `x-webhook-secret` header.

## 5. Safety defaults

- Orders go to Alpaca paper unless live mode is explicitly configured.
- The kill-switch on `/ai-trading-agent` blocks new webhook orders immediately.
- Max notional, quantity, daily loss, and drawdown checks run before Alpaca is called.
- Use **Send Test Paper Order** to submit a $1 AAPL paper order and confirm the round trip.
