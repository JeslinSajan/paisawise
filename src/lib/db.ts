import { neon } from "@neondatabase/serverless";

export function getSql() {
  const url =
    process.env.DATABASE_URL ||
    process.env.PAISAWISE_DATABASE_URL ||
    process.env.PAISAWISE_POSTGRES_URL ||
    process.env.POSTGRES_URL;
  if (!url) {
    throw new Error(
      "Database URL is not configured. Add DATABASE_URL (or link Neon Postgres in Vercel Storage)."
    );
  }
  return neon(url);
}

let schemaPromise: Promise<void> | null = null;

export async function ensureSchema(): Promise<void> {
  if (!schemaPromise) {
    schemaPromise = (async () => {
      const sql = getSql();

      await sql`
        CREATE TABLE IF NOT EXISTS users (
          id UUID PRIMARY KEY,
          name TEXT NOT NULL,
          email TEXT UNIQUE NOT NULL,
          password_hash TEXT NOT NULL,
          currency TEXT NOT NULL DEFAULT 'INR',
          monthly_income NUMERIC(12, 2) NOT NULL DEFAULT 0,
          needs_pct INTEGER NOT NULL DEFAULT 50,
          wants_pct INTEGER NOT NULL DEFAULT 30,
          savings_pct INTEGER NOT NULL DEFAULT 20,
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        )
      `;

      await sql`
        CREATE TABLE IF NOT EXISTS sessions (
          token_hash TEXT PRIMARY KEY,
          user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
          expires_at TIMESTAMPTZ NOT NULL,
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        )
      `;

      await sql`
        CREATE INDEX IF NOT EXISTS idx_sessions_user_id ON sessions(user_id)
      `;

      await sql`
        CREATE TABLE IF NOT EXISTS transactions (
          id UUID PRIMARY KEY,
          user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
          type TEXT NOT NULL CHECK (type IN ('income', 'expense')),
          bucket TEXT NOT NULL CHECK (bucket IN ('income', 'need', 'want', 'savings')),
          category TEXT NOT NULL,
          title TEXT NOT NULL,
          amount NUMERIC(12, 2) NOT NULL CHECK (amount > 0),
          payment_mode TEXT NOT NULL DEFAULT 'UPI',
          tx_date DATE NOT NULL,
          notes TEXT NOT NULL DEFAULT '',
          is_recurring BOOLEAN NOT NULL DEFAULT FALSE,
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        )
      `;

      await sql`
        CREATE INDEX IF NOT EXISTS idx_transactions_user_date ON transactions(user_id, tx_date DESC)
      `;

      await sql`
        CREATE TABLE IF NOT EXISTS budgets (
          id UUID PRIMARY KEY,
          user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
          category TEXT NOT NULL,
          monthly_limit NUMERIC(12, 2) NOT NULL CHECK (monthly_limit >= 0),
          updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
          UNIQUE(user_id, category)
        )
      `;

      await sql`
        CREATE TABLE IF NOT EXISTS goals (
          id UUID PRIMARY KEY,
          user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
          name TEXT NOT NULL,
          target_amount NUMERIC(12, 2) NOT NULL CHECK (target_amount > 0),
          current_amount NUMERIC(12, 2) NOT NULL DEFAULT 0 CHECK (current_amount >= 0),
          target_date DATE,
          priority TEXT NOT NULL DEFAULT 'medium' CHECK (priority IN ('high', 'medium', 'low')),
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        )
      `;

      await sql`
        CREATE INDEX IF NOT EXISTS idx_goals_user_id ON goals(user_id)
      `;
    })().catch((err) => {
      schemaPromise = null;
      throw err;
    });
  }

  return schemaPromise;
}
