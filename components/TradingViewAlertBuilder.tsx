"use client";

import { useMemo, useState } from "react";
import {
  buildAlertPayload,
  buildPineAlertSnippet,
  formatAlertJson,
  webhookUrlFromOrigin,
  type AlertBuilderInput,
} from "@/lib/alertPayloadBuilder";

const inputCls =
  "rounded-lg border border-[#27272a] bg-[#18181b] px-3 py-2 text-sm text-white focus:outline-none focus:ring-1 focus:ring-zinc-400";
const btnCls = "rounded-lg bg-white px-3 py-1.5 text-xs font-medium text-black hover:bg-zinc-200";

function CopyBlock({ label, value }: { label: string; value: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs font-semibold uppercase tracking-wide text-[#a1a1aa]">{label}</p>
        <button
          type="button"
          className={btnCls}
          onClick={async () => {
            await navigator.clipboard.writeText(value);
            setCopied(true);
            setTimeout(() => setCopied(false), 1500);
          }}
        >
          {copied ? "Copied" : "Copy"}
        </button>
      </div>
      <pre className="overflow-x-auto rounded-lg border border-[#27272a] bg-[#09090b] p-3 text-xs leading-relaxed text-[#d4d4d8]">
        {value}
      </pre>
    </div>
  );
}

export default function TradingViewAlertBuilder({ origin }: { origin: string }) {
  const [qty, setQty] = useState("1");
  const [notional, setNotional] = useState("");
  const [tpPct, setTpPct] = useState("");
  const [slPct, setSlPct] = useState("");

  const input: AlertBuilderInput = { webhookUrl: webhookUrlFromOrigin(origin), qty, notional, tpPct, slPct };
  const webhookUrl = input.webhookUrl;

  const longJson = useMemo(() => formatAlertJson(buildAlertPayload("buy", input)), [qty, notional, tpPct, slPct, origin]);
  const shortJson = useMemo(() => formatAlertJson(buildAlertPayload("sell", input)), [qty, notional, tpPct, slPct, origin]);
  const closeJson = useMemo(() => formatAlertJson(buildAlertPayload("close", input)), [origin]);
  const pine = useMemo(() => buildPineAlertSnippet(input), [qty, notional, tpPct, slPct]);

  return (
    <div className="space-y-4 rounded-2xl border border-[#1e1e24] bg-[#0c0c0e] p-4 sm:p-5">
      <div>
        <h3 className="text-base font-semibold text-white">TradingView Alert Payload Builder</h3>
        <p className="mt-1 text-sm text-[#a1a1aa]">
          Copy the webhook URL and JSON into a TradingView alert. Replace the secret placeholder with
          <code className="mx-1 text-[#d4d4d8]">TRADINGVIEW_WEBHOOK_SECRET</code>
          from Vercel. Alpaca keys stay on the server and never go in these payloads.
        </p>
      </div>

      <CopyBlock label="Webhook URL" value={webhookUrl} />

      <div className="grid gap-3 sm:grid-cols-4">
        <label className="space-y-1 text-xs text-[#a1a1aa]">
          Qty
          <input className={`${inputCls} w-full`} value={qty} onChange={(e) => setQty(e.target.value)} />
        </label>
        <label className="space-y-1 text-xs text-[#a1a1aa]">
          Notional USD (optional)
          <input className={`${inputCls} w-full`} value={notional} onChange={(e) => setNotional(e.target.value)} placeholder="e.g. 25" />
        </label>
        <label className="space-y-1 text-xs text-[#a1a1aa]">
          Take profit %
          <input className={`${inputCls} w-full`} value={tpPct} onChange={(e) => setTpPct(e.target.value)} placeholder="2" />
        </label>
        <label className="space-y-1 text-xs text-[#a1a1aa]">
          Stop loss %
          <input className={`${inputCls} w-full`} value={slPct} onChange={(e) => setSlPct(e.target.value)} placeholder="1" />
        </label>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <CopyBlock label="Long entry JSON" value={longJson} />
        <CopyBlock label="Short entry JSON" value={shortJson} />
        <CopyBlock label="Close position JSON" value={closeJson} />
        <CopyBlock label="Pine alert_message snippet" value={pine} />
      </div>
    </div>
  );
}
