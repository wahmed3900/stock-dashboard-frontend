import { auth } from "@/auth";

export async function requireEmail(): Promise<string | null> {
  const email = (await auth())?.user?.email?.trim().toLowerCase();
  return email || null;
}
