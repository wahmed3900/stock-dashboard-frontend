// MongoDB-backed store for webhook logs, kill-switch, risk limits, and the
// 6-stage strategy pipeline. Falls back to in-memory state if Mongo is down.
import { ObjectId, type Collection } from "mongodb";
import { mongoConfigured, mongoDb } from "@/lib/mongo";
import { defaultRiskLimits, type RiskLimits } from "@/lib/tradingviewWebhook";

export const PIPELINE_STAGES = [
  "research",
  "build",
  "optimize",
  "forward_test",
  "risk",
  "trader",
] as const;

export type PipelineStage = (typeof PIPELINE_STAGES)[number];

export type StrategyDoc = {
  _id?: ObjectId;
  email: string;
  name: string;
  stage: PipelineStage;
  research: {
    ideas: string;
    indicators: string;
    concepts: string;
    tickers: string;
    markets: string;
  };
  build: { pineScript: string; notes: string };
  optimize: {
    variations: string;
    assetsTimeframes: string;
    gate: "pending" | "pass" | "reject";
    notes: string;
  };
  forwardTest: {
    startedAt: string | null;
    notes: string;
    tradesRecorded: string;
    performance: string;
  };
  risk: {
    maxPositionSize: string;
    dailyLossLimit: string;
    maxDrawdown: string;
    decision: "pending" | "approve_live" | "continue_forward";
    notes: string;
  };
  trader: { status: "idle" | "active" | "paused" | "killed" };
  createdAt: string;
  updatedAt: string;
};

export type WebhookLog = {
  _id?: ObjectId;
  receivedAt: string;
  source: "tradingview" | "test";
  ok: boolean;
  status: number;
  action?: string;
  symbol?: string;
  strategy?: string;
  message: string;
  payload?: Record<string, unknown> | null;
  alpaca?: unknown;
};

export type TradingControls = {
  paused: boolean;
  updatedAt: string;
  updatedBy?: string;
  limits: RiskLimits;
  highWaterEquity?: number;
};

const memory = {
  paused: process.env.TRADING_KILL_SWITCH === "true",
  logs: [] as WebhookLog[],
  highWaterEquity: undefined as number | undefined,
};

async function collection<T extends object>(name: string): Promise<Collection<T>> {
  const db = await mongoDb();
  return db.collection<T>(name);
}

export function emptyStrategy(email: string, name: string): StrategyDoc {
  const now = new Date().toISOString();
  return {
    email,
    name,
    stage: "research",
    research: { ideas: "", indicators: "", concepts: "", tickers: "", markets: "" },
    build: { pineScript: "", notes: "" },
    optimize: { variations: "", assetsTimeframes: "", gate: "pending", notes: "" },
    forwardTest: { startedAt: null, notes: "", tradesRecorded: "", performance: "" },
    risk: {
      maxPositionSize: "1000",
      dailyLossLimit: "5",
      maxDrawdown: "10",
      decision: "pending",
      notes: "",
    },
    trader: { status: "idle" },
    createdAt: now,
    updatedAt: now,
  };
}

export async function listStrategies(email: string): Promise<StrategyDoc[]> {
  const col = await collection<StrategyDoc>("ai_trading_strategies");
  return col.find({ email }).sort({ updatedAt: -1 }).limit(100).toArray();
}

export async function createStrategy(email: string, name: string): Promise<StrategyDoc> {
  const col = await collection<StrategyDoc>("ai_trading_strategies");
  const doc = emptyStrategy(email, name);
  const result = await col.insertOne(doc);
  return { ...doc, _id: result.insertedId };
}

export async function getStrategy(email: string, id: string): Promise<StrategyDoc | null> {
  if (!ObjectId.isValid(id)) return null;
  const col = await collection<StrategyDoc>("ai_trading_strategies");
  return col.findOne({ _id: new ObjectId(id), email });
}

export async function updateStrategy(
  email: string,
  id: string,
  patch: Partial<StrategyDoc>,
): Promise<StrategyDoc | null> {
  if (!ObjectId.isValid(id)) return null;
  const col = await collection<StrategyDoc>("ai_trading_strategies");
  const { _id, email: _email, createdAt, ...safe } = patch;
  await col.updateOne(
    { _id: new ObjectId(id), email },
    { $set: { ...safe, updatedAt: new Date().toISOString() } },
  );
  return getStrategy(email, id);
}

export async function deleteStrategy(email: string, id: string): Promise<boolean> {
  if (!ObjectId.isValid(id)) return false;
  const col = await collection<StrategyDoc>("ai_trading_strategies");
  const result = await col.deleteOne({ _id: new ObjectId(id), email });
  return result.deletedCount === 1;
}

export async function getTradingControls(): Promise<TradingControls> {
  const envPaused = process.env.TRADING_KILL_SWITCH === "true";
  const defaults: TradingControls = {
    paused: envPaused || memory.paused,
    updatedAt: new Date().toISOString(),
    limits: defaultRiskLimits(),
    highWaterEquity: memory.highWaterEquity,
  };
  if (!mongoConfigured()) return defaults;
  try {
    const col = await collection<TradingControls & { _id: string }>("ai_trading_controls");
    const doc = await col.findOne({ _id: "global" });
    if (!doc) return defaults;
    return {
      paused: envPaused || Boolean(doc.paused),
      updatedAt: doc.updatedAt ?? defaults.updatedAt,
      updatedBy: doc.updatedBy,
      limits: { ...defaultRiskLimits(), ...(doc.limits ?? {}) },
      highWaterEquity: doc.highWaterEquity ?? memory.highWaterEquity,
    };
  } catch {
    return defaults;
  }
}

export async function setKillSwitch(paused: boolean, updatedBy?: string): Promise<TradingControls> {
  memory.paused = paused;
  const current = await getTradingControls();
  const next: TradingControls = {
    ...current,
    paused: process.env.TRADING_KILL_SWITCH === "true" ? true : paused,
    updatedAt: new Date().toISOString(),
    updatedBy,
  };
  if (!mongoConfigured()) return next;
  try {
    const col = await collection<TradingControls & { _id: string }>("ai_trading_controls");
    await col.updateOne({ _id: "global" }, { $set: next }, { upsert: true });
  } catch {
    // Keep the in-memory flag so the kill-switch still works without Mongo.
  }
  return next;
}

export async function rememberEquity(equity: number): Promise<number> {
  const controls = await getTradingControls();
  const high = Math.max(controls.highWaterEquity ?? equity, equity);
  memory.highWaterEquity = high;
  if (!mongoConfigured()) return high;
  try {
    const col = await collection<TradingControls & { _id: string }>("ai_trading_controls");
    await col.updateOne(
      { _id: "global" },
      { $set: { highWaterEquity: high, limits: controls.limits, paused: controls.paused } },
      { upsert: true },
    );
  } catch {
    // High-water mark still lives in memory for this process.
  }
  return high;
}

export async function appendWebhookLog(entry: WebhookLog): Promise<void> {
  memory.logs.unshift(entry);
  memory.logs = memory.logs.slice(0, 100);
  if (!mongoConfigured()) return;
  try {
    const col = await collection<WebhookLog>("ai_trading_webhook_logs");
    await col.insertOne(entry);
  } catch {
    // Logging must never block order handling.
  }
}

export async function listWebhookLogs(limit = 40): Promise<WebhookLog[]> {
  if (mongoConfigured()) {
    try {
      const col = await collection<WebhookLog>("ai_trading_webhook_logs");
      const docs = await col.find({}).sort({ receivedAt: -1 }).limit(limit).toArray();
      if (docs.length) return docs;
    } catch {
      // Fall through to memory.
    }
  }
  return memory.logs.slice(0, limit);
}

export function serializeStrategy(doc: StrategyDoc) {
  return { ...doc, id: doc._id ? String(doc._id) : undefined, _id: undefined };
}
