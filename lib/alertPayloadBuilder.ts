// Copy-ready TradingView alert payloads and Pine alert_message snippets.
// Secrets stay as placeholders; Alpaca keys are never included.

export type AlertBuilderInput = {
  webhookUrl: string;
  qty?: string;
  notional?: string;
  tpPct?: string;
  slPct?: string;
};

function sizingFields(input: AlertBuilderInput): Record<string, string> {
  const fields: Record<string, string> = {};
  if (input.notional?.trim()) fields.notional = input.notional.trim();
  else fields.qty = (input.qty?.trim() || "1");
  if (input.tpPct?.trim()) fields.tp_pct = input.tpPct.trim();
  if (input.slPct?.trim()) fields.sl_pct = input.slPct.trim();
  return fields;
}

export function buildAlertPayload(
  action: "buy" | "sell" | "close",
  input: AlertBuilderInput,
): Record<string, string> {
  const payload: Record<string, string> = {
    secret: "YOUR_TRADINGVIEW_WEBHOOK_SECRET",
    ticker: "{{ticker}}",
    action,
    strategy_name: "{{strategy.order.comment}}",
  };
  if (action !== "close") Object.assign(payload, sizingFields(input));
  return payload;
}

export function formatAlertJson(payload: Record<string, string>): string {
  return JSON.stringify(payload, null, 2);
}

export function buildPineAlertSnippet(input: AlertBuilderInput): string {
  const extras: string[] = [];
  if (input.notional?.trim()) extras.push(`"notional":"${input.notional.trim()}"`);
  else extras.push(`"qty":"${input.qty?.trim() || "1"}"`);
  if (input.tpPct?.trim()) extras.push(`"tp_pct":"${input.tpPct.trim()}"`);
  if (input.slPct?.trim()) extras.push(`"sl_pct":"${input.slPct.trim()}"`);
  const extraJson = extras.length ? `,${extras.join(",")}` : "";
  return [
    "// Pine alert_message builder. Replace the secret placeholder before going live.",
    `alert_message = '{"secret":"YOUR_TRADINGVIEW_WEBHOOK_SECRET","ticker":"' + syminfo.ticker + '","action":"' + strategy.order.action + '"${extraJson}}'`,
    'strategy.entry("Long", strategy.long, alert_message=alert_message)',
    'strategy.entry("Short", strategy.short, alert_message=alert_message)',
    'strategy.close_all(alert_message=\'{"secret":"YOUR_TRADINGVIEW_WEBHOOK_SECRET","ticker":"\' + syminfo.ticker + \'","action":"close"}\')',
  ].join("\n");
}

export function webhookUrlFromOrigin(origin: string): string {
  return `${origin.replace(/\/$/, "")}/api/tradingview/webhook`;
}
