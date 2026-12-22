// Shared lazy MongoDB client. A missing MONGODB_URI only breaks routes that
// need the database; the rest of the app keeps working.
import { MongoClient, type Db } from "mongodb";

const g = globalThis as typeof globalThis & { _stockaiMongo?: Promise<MongoClient> };

export function mongoConfigured(): boolean {
  return Boolean(process.env.MONGODB_URI);
}

export function mongoClient(): Promise<MongoClient> {
  if (!g._stockaiMongo) {
    const uri = process.env.MONGODB_URI;
    if (!uri) return Promise.reject(new Error("MONGODB_URI is not set"));
    g._stockaiMongo = new MongoClient(uri).connect().catch((error) => {
      g._stockaiMongo = undefined;
      throw error;
    });
  }
  return g._stockaiMongo;
}

export async function mongoDb(): Promise<Db> {
  const client = await mongoClient();
  return client.db(process.env.MONGODB_DB_NAME ?? "stock_dashboard");
}
