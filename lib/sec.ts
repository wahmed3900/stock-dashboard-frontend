// SEC EDGAR helpers shared by the insider filings, signal alert, and market-signal routes.
// SEC requires a User-Agent with a contact email and asks callers to stay under 10 requests/second.
export const SEC_HEADERS = { "User-Agent": "StockAI wahmed07860786@gmail.com" };

const DAY_MS = 24 * 60 * 60 * 1000;
const SEC_MIN_INTERVAL_MS = 120; // ~8 req/s, under the SEC fair-access cap
let cikCache: Map<string, string> | null = null;
let cikLoadedAt = 0;
let lastSecAt = 0;
let secChain: Promise<void> = Promise.resolve();

export type Form4 = {
  accession: string;
  date: string;
  url: string;
  xmlUrl: string;
};

export type InsiderRole = {
  name: string;
  title: string;
  isDirector: boolean;
  isOfficer: boolean;
  isTenPercentOwner: boolean;
};

export type InsiderTrade = {
  date: string;
  code: string;
  action: "buy" | "sell" | "other";
  shares: number | null;
  price: number | null;
  value: number | null;
  acquiredDisposed: string | null;
  sharesOwnedAfter: number | null;
  security: string | null;
};

export type ParsedForm4 = {
  issuerCik: string;
  issuerName: string;
  ticker: string;
  owner: InsiderRole;
  trades: InsiderTrade[];
};

export type InsiderFilingDetail = Form4 & {
  owner: InsiderRole | null;
  trades: InsiderTrade[];
  parseError?: string;
};

const xmlCache = new Map<string, { at: number; parsed: ParsedForm4 }>();

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** Serialize SEC calls and keep them under 10 requests/second on this instance. */
async function secFetch(url: string, init: RequestInit & { next?: { revalidate: number } } = {}) {
  const run = secChain.then(async () => {
    const wait = SEC_MIN_INTERVAL_MS - (Date.now() - lastSecAt);
    if (wait > 0) await sleep(wait);
    lastSecAt = Date.now();
  });
  secChain = run.catch(() => {});
  await run;
  return fetch(url, { ...init, headers: { ...SEC_HEADERS, ...(init.headers ?? {}) } });
}

function tagText(xml: string, tag: string): string {
  const match = xml.match(new RegExp(`<${tag}(?:\\s[^>]*)?>([\\s\\S]*?)</${tag}>`, "i"));
  return match ? match[1].replace(/<[^>]+>/g, "").trim() : "";
}

function tagValue(xml: string, tag: string): string {
  const block = xml.match(new RegExp(`<${tag}(?:\\s[^>]*)?>([\\s\\S]*?)</${tag}>`, "i"));
  if (!block) return "";
  const value = block[1].match(/<value>([\s\S]*?)<\/value>/i);
  return (value ? value[1] : block[1]).replace(/<[^>]+>/g, "").trim();
}

function blocks(xml: string, tag: string): string[] {
  return [...xml.matchAll(new RegExp(`<${tag}(?:\\s[^>]*)?>([\\s\\S]*?)</${tag}>`, "gi"))].map((m) => m[1]);
}

function num(raw: string): number | null {
  if (!raw) return null;
  const n = Number(raw.replace(/,/g, ""));
  return Number.isFinite(n) ? n : null;
}

function flag(xml: string, tag: string): boolean {
  const v = tagText(xml, tag).toLowerCase();
  return v === "1" || v === "true" || v === "yes";
}

export function tradeAction(code: string): InsiderTrade["action"] {
  const c = code.trim().toUpperCase();
  if (c === "P") return "buy";
  if (c === "S") return "sell";
  return "other";
}

export function roleLabel(owner: InsiderRole | null | undefined): string {
  if (!owner) return "Insider";
  if (owner.title) return owner.title;
  if (owner.isOfficer) return "Officer";
  if (owner.isDirector) return "Director";
  if (owner.isTenPercentOwner) return "10% owner";
  return "Insider";
}

/** Raw Form 4 XML sits next to the rendered XSL view named in submissions JSON. */
export function form4XmlUrl(cik: string, accession: string, primaryDocument: string): string {
  const file = primaryDocument.split("/").pop() || "form4.xml";
  return `https://www.sec.gov/Archives/edgar/data/${Number(cik)}/${accession.replaceAll("-", "")}/${file
    .split("/")
    .map(encodeURIComponent)
    .join("/")}`;
}

export function parseForm4Xml(xml: string): ParsedForm4 {
  if (!/<ownershipDocument[\s>]/i.test(xml)) {
    throw new Error("SEC response was not a Form 4 ownership document");
  }
  const issuer = tagText(xml, "issuer") ? xml.match(/<issuer[\s>][\s\S]*?<\/issuer>/i)?.[0] ?? xml : xml;
  const ownerBlock = xml.match(/<reportingOwner[\s>][\s\S]*?<\/reportingOwner>/i)?.[0] ?? xml;
  const relationship = ownerBlock.match(/<reportingOwnerRelationship[\s>][\s\S]*?<\/reportingOwnerRelationship>/i)?.[0] ?? ownerBlock;
  const owner: InsiderRole = {
    name: tagText(ownerBlock, "rptOwnerName") || "Unknown insider",
    title: tagText(relationship, "officerTitle"),
    isDirector: flag(relationship, "isDirector"),
    isOfficer: flag(relationship, "isOfficer"),
    isTenPercentOwner: flag(relationship, "isTenPercentOwner"),
  };

  const trades: InsiderTrade[] = [];
  for (const row of [...blocks(xml, "nonDerivativeTransaction"), ...blocks(xml, "derivativeTransaction")]) {
    const code = tagText(row, "transactionCode").toUpperCase();
    const shares = num(tagValue(row, "transactionShares"));
    const price = num(tagValue(row, "transactionPricePerShare"));
    trades.push({
      date: tagValue(row, "transactionDate"),
      code,
      action: tradeAction(code),
      shares,
      price,
      value: shares != null && price != null ? Math.round(shares * price) : null,
      acquiredDisposed: tagValue(row, "transactionAcquiredDisposedCode") || null,
      sharesOwnedAfter: num(tagValue(row, "sharesOwnedFollowingTransaction")),
      security: tagValue(row, "securityTitle") || null,
    });
  }

  return {
    issuerCik: tagText(issuer, "issuerCik").padStart(10, "0"),
    issuerName: tagText(issuer, "issuerName"),
    ticker: tagText(issuer, "issuerTradingSymbol").toUpperCase(),
    owner,
    trades,
  };
}

/** Map a ticker (AAPL) to its 10-digit SEC CIK. Refreshes once a day. */
export async function getCik(ticker: string): Promise<string | undefined> {
  if (!cikCache || Date.now() - cikLoadedAt > DAY_MS) {
    const response = await secFetch("https://www.sec.gov/files/company_tickers.json", {
      next: { revalidate: 86400 },
    });
    if (!response.ok) throw new Error("SEC ticker data is temporarily unavailable");
    const rows = (await response.json()) as Record<string, { ticker: string; cik_str: number }>;
    cikCache = new Map(
      Object.values(rows).map((row) => [row.ticker.toUpperCase(), String(row.cik_str).padStart(10, "0")]),
    );
    // Equity ticker file omits some ETFs such as QQQ; the mutual-fund list fills those gaps.
    try {
      const mf = await secFetch("https://www.sec.gov/files/company_tickers_mf.json", {
        next: { revalidate: 86400 },
      });
      if (mf.ok) {
        const payload = (await mf.json()) as { data?: [number, string, string, string][] };
        for (const row of payload.data ?? []) {
          const ticker = String(row[3] ?? "").toUpperCase();
          if (ticker && !cikCache.has(ticker)) cikCache.set(ticker, String(row[0]).padStart(10, "0"));
        }
      }
    } catch {
      // Keep the equity map if the fund list is unavailable.
    }
    cikLoadedAt = Date.now();
  }
  return cikCache.get(ticker.toUpperCase());
}

/** Recent Form 4 filings for a company, newest first. */
export async function fetchForm4(cik: string, { limit = Infinity, revalidate = 900 } = {}): Promise<Form4[]> {
  const response = await secFetch(`https://data.sec.gov/submissions/CIK${cik}.json`, {
    next: { revalidate },
  });
  if (!response.ok) throw new Error(`SEC filing data unavailable (${response.status})`);
  const recent = (await response.json()).filings?.recent;
  const filings: Form4[] = [];
  if (!recent) return filings;
  for (let i = 0; i < recent.form.length && filings.length < limit; i++) {
    if (recent.form[i] !== "4") continue;
    const accession: string = recent.accessionNumber[i];
    const primary: string = recent.primaryDocument[i];
    filings.push({
      accession,
      date: recent.filingDate[i],
      url: `https://www.sec.gov/Archives/edgar/data/${Number(cik)}/${accession.replaceAll("-", "")}/${primary.split("/").map(encodeURIComponent).join("/")}`,
      xmlUrl: form4XmlUrl(cik, accession, primary),
    });
  }
  return filings;
}

async function fetchParsedForm4(filing: Form4, cik: string): Promise<ParsedForm4> {
  const cached = xmlCache.get(filing.accession);
  if (cached && Date.now() - cached.at < 6 * 60 * 60 * 1000) return cached.parsed;
  const response = await secFetch(filing.xmlUrl, { next: { revalidate: 3600 } });
  if (!response.ok) throw new Error(`Form 4 XML unavailable (${response.status})`);
  const parsed = parseForm4Xml(await response.text());
  if (parsed.issuerCik && parsed.issuerCik !== cik.padStart(10, "0")) {
    throw new Error("Filing issuer does not match this company");
  }
  xmlCache.set(filing.accession, { at: Date.now(), parsed });
  return parsed;
}

function daysAgoIso(days: number): string {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() - days);
  return d.toISOString().slice(0, 10);
}

/** Form 4 filings in the last N days, with insider name, role, and parsed trades. */
export async function fetchInsiderActivity(
  ticker: string,
  { days = 90, limit = 12 }: { days?: number; limit?: number } = {},
): Promise<{ ticker: string; cik: string; days: number; filings: InsiderFilingDetail[] }> {
  const cik = await getCik(ticker);
  if (!cik) return { ticker: ticker.toUpperCase(), cik: "", days, filings: [] };
  const since = daysAgoIso(days);
  const recent = (await fetchForm4(cik, { limit: 40 })).filter((f) => f.date >= since).slice(0, limit);
  const filings: InsiderFilingDetail[] = [];
  for (const filing of recent) {
    try {
      const parsed = await fetchParsedForm4(filing, cik);
      filings.push({ ...filing, owner: parsed.owner, trades: parsed.trades });
    } catch (error) {
      filings.push({
        ...filing,
        owner: null,
        trades: [],
        parseError: error instanceof Error ? error.message : "Could not parse filing",
      });
    }
  }
  return { ticker: ticker.toUpperCase(), cik, days, filings };
}

export function summarizeInsiderTrades(filings: InsiderFilingDetail[]) {
  let buys = 0;
  let sells = 0;
  let buyValue = 0;
  let sellValue = 0;
  let buyShares = 0;
  let sellShares = 0;
  for (const filing of filings) {
    for (const trade of filing.trades) {
      if (trade.action === "buy") {
        buys += 1;
        buyShares += trade.shares ?? 0;
        buyValue += trade.value ?? 0;
      } else if (trade.action === "sell") {
        sells += 1;
        sellShares += trade.shares ?? 0;
        sellValue += trade.value ?? 0;
      }
    }
  }
  const netValue = buyValue - sellValue;
  return { buys, sells, buyValue, sellValue, buyShares, sellShares, netValue };
}
