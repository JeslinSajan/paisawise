import crypto from "crypto";
import { cookies } from "next/headers";
import { ensureSchema, getSql } from "./db";
import type { CurrencyCode, UserProfile } from "./types";

export const SESSION_COOKIE_NAME = "paisawise_session";
const SESSION_DAYS = 30;

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(":");
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  if (!salt || !keyHex) return false;
  try {
    const expected = Buffer.from(keyHex, "hex");
    const derived = crypto.scryptSync(password, salt, 64);
    if (expected.length !== derived.length) return false;
    return crypto.timingSafeEqual(expected, derived);
  } catch {
    return false;
  }
}

export function hashToken(token: string): string {
  return crypto.createHash("sha256").update(token).digest("hex");
}

export function mapUserRow(row: Record<string, unknown>): UserProfile {
  return {
    id: String(row.id),
    name: String(row.name),
    email: String(row.email),
    currency: (String(row.currency || "INR") as CurrencyCode),
    monthlyIncome: Number(row.monthly_income ?? 0),
    needsPct: Number(row.needs_pct ?? 50),
    wantsPct: Number(row.wants_pct ?? 30),
    savingsPct: Number(row.savings_pct ?? 20),
  };
}

export async function createSession(userId: string): Promise<{ token: string; expiresAt: Date }> {
  await ensureSchema();
  const sql = getSql();
  const token = crypto.randomBytes(32).toString("hex");
  const tokenHash = hashToken(token);
  const expiresAt = new Date(Date.now() + SESSION_DAYS * 24 * 60 * 60 * 1000);

  await sql`
    INSERT INTO sessions (token_hash, user_id, expires_at)
    VALUES (${tokenHash}, ${userId}, ${expiresAt.toISOString()})
  `;

  return { token, expiresAt };
}

export function setSessionCookie(token: string, expiresAt: Date) {
  cookies().set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    expires: expiresAt,
  });
}

export function clearSessionCookie() {
  cookies().set(SESSION_COOKIE_NAME, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 0,
  });
}

export async function deleteCurrentSession(): Promise<void> {
  const token = cookies().get(SESSION_COOKIE_NAME)?.value;
  if (!token) return;
  try {
    await ensureSchema();
    const sql = getSql();
    await sql`DELETE FROM sessions WHERE token_hash = ${hashToken(token)}`;
  } catch {
    // Ignore DB errors during logout cleanup
  }
}

export async function getSessionUser(): Promise<UserProfile | null> {
  const token = cookies().get(SESSION_COOKIE_NAME)?.value;
  if (!token) return null;

  await ensureSchema();
  const sql = getSql();
  const tokenHash = hashToken(token);

  const rows = await sql`
    SELECT u.id, u.name, u.email, u.currency, u.monthly_income, u.needs_pct, u.wants_pct, u.savings_pct
    FROM sessions s
    INNER JOIN users u ON u.id = s.user_id
    WHERE s.token_hash = ${tokenHash} AND s.expires_at > NOW()
    LIMIT 1
  `;

  if (rows.length === 0) return null;
  return mapUserRow(rows[0] as Record<string, unknown>);
}
