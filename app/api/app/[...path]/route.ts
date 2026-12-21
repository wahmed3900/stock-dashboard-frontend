// Server-side bridge between the browser and the StockAI API.
// It reads the Google sign-in session here on the server and tells the API who
// the user is, proving itself with INTERNAL_API_KEY. That key never reaches the browser.
import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";
import { getBackendUrl } from "@/lib/backendUrl";

// Only these API paths can be reached through the bridge.
const ALLOWED: { re: RegExp; methods: string[]; publicOk?: boolean }[] = [
  { re: /^stock\/[A-Za-z0-9^=.\-]{1,15}$/, methods: ["GET"], publicOk: true },
  { re: /^plans$/, methods: ["GET"], publicOk: true },
  { re: /^me$/, methods: ["GET"] },
  { re: /^me\/phone$/, methods: ["POST", "DELETE"] },
  { re: /^me\/phone\/verify$/, methods: ["POST"] },
  { re: /^watchlist$/, methods: ["GET", "POST"] },
  { re: /^watchlist\/[A-Za-z0-9^=.\-]{1,15}$/, methods: ["DELETE"] },
  { re: /^alerts$/, methods: ["GET", "POST"] },
  { re: /^alerts\/[a-f0-9]{24}$/, methods: ["DELETE"] },
  { re: /^create-checkout-session$/, methods: ["POST"] },
  { re: /^billing-portal$/, methods: ["POST"] },
  // Paper trading (Bot 1)
  { re: /^paper\/portfolio\/[^/]+$/, methods: ["GET"] },
  { re: /^paper\/positions\/[^/]+$/, methods: ["GET"] },
  { re: /^paper\/positions\/open$/, methods: ["POST"] },
  { re: /^paper\/positions\/[a-f0-9]{24}\/close$/, methods: ["POST"] },
  { re: /^paper\/trades\/[^/]+$/, methods: ["GET"] },
  { re: /^paper\/bot\/run$/, methods: ["POST"] },
  { re: /^paper\/account\/[^/]+\/reset$/, methods: ["POST"] },
  // Live trading (Bot 2)
  { re: /^live\/account$/, methods: ["GET"] },
  { re: /^live\/positions$/, methods: ["GET"] },
  { re: /^live\/orders$/, methods: ["GET"] },
  { re: /^live\/order$/, methods: ["POST"] },
  { re: /^live\/order\/[^/]+$/, methods: ["DELETE"] },
  { re: /^live\/orders\/all$/, methods: ["DELETE"] },
  { re: /^live\/bot2\/config\/[^/]+$/, methods: ["GET", "PUT"] },
  { re: /^live\/bot2\/run\/[^/]+$/, methods: ["POST"] },
  { re: /^live\/bot2\/runs\/[^/]+$/, methods: ["GET"] },
  { re: /^live\/bot2\/liquidate\/[^/]+$/, methods: ["POST"] },
];

async function handle(req: NextRequest, ctx: { params: Promise<{ path: string[] }> }) {
  const { path } = await ctx.params;
  const p = path.map(encodeURIComponent).join("/").replace(/%5E/gi, "^").replace(/%3D/gi, "=");
  const rule = ALLOWED.find((r) => r.re.test(p) && r.methods.includes(req.method));
  if (!rule) return NextResponse.json({ detail: "Not found" }, { status: 404 });

  const session = await auth();
  const email = session?.user?.email;
  if (!email && !rule.publicOk) {
    return NextResponse.json({ detail: "Please sign in" }, { status: 401 });
  }

  const headers: Record<string, string> = { "content-type": "application/json" };
  const key = process.env.INTERNAL_API_KEY;
  if (email && key) {
        headers["Authorization"] = `Bearer ${key}`;
    headers["x-user-email"] = email;
    if (session?.user?.name) headers["x-user-name"] = session.user.name;
  } else if (email && !key) {
    console.error("INTERNAL_API_KEY is not set on Vercel; signed-in features won't work");
    return NextResponse.json(
      { detail: "Signed-in features aren't configured on this server yet" },
      { status: 503 },
    );
  }

  const url = `${getBackendUrl()}/api/${p}${req.nextUrl.search}`;
  const body = req.method === "GET" || req.method === "DELETE" ? undefined : await req.text();
  try {
    const res = await fetch(url, { method: req.method, headers, body, cache: "no-store" });
    const text = await res.text();
    return new NextResponse(text, {
      status: res.status,
      headers: { "content-type": res.headers.get("content-type") ?? "application/json" },
    });
  } catch {
    return NextResponse.json({ detail: "The server is unreachable right now" }, { status: 502 });
  }
}

export { handle as GET, handle as POST, handle as DELETE };
