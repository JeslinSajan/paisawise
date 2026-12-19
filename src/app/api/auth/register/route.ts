import crypto from "crypto";
import { NextResponse } from "next/server";
import { createSession, hashPassword, mapUserRow, setSessionCookie } from "@/lib/auth";
import { DEFAULT_STARTER_BUDGETS } from "@/lib/constants";
import { ensureSchema, getSql } from "@/lib/db";
import { registerSchema } from "@/lib/validation";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const parsed = registerSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid registration details." },
        { status: 400 }
      );
    }

    const { name, email, password, currency, monthlyIncome } = parsed.data;
    const normalizedEmail = email.toLowerCase();

    await ensureSchema();
    const sql = getSql();

    const existing = await sql`SELECT id FROM users WHERE email = ${normalizedEmail} LIMIT 1`;
    if (existing.length > 0) {
      return NextResponse.json(
        { error: "An account with this email already exists. Try signing in." },
        { status: 409 }
      );
    }

    const userId = crypto.randomUUID();
    const passwordHash = hashPassword(password);

    const rows = await sql`
      INSERT INTO users (id, name, email, password_hash, currency, monthly_income, needs_pct, wants_pct, savings_pct)
      VALUES (${userId}, ${name}, ${normalizedEmail}, ${passwordHash}, ${currency}, ${monthlyIncome}, 50, 30, 20)
      RETURNING id, name, email, currency, monthly_income, needs_pct, wants_pct, savings_pct
    `;

    // Seed starter budgets scaled reasonably for currency
    const scale = currency === "INR" ? 1 : 0.02;
    for (const b of DEFAULT_STARTER_BUDGETS) {
      const limit = Math.round(b.monthlyLimit * scale);
      await sql`
        INSERT INTO budgets (id, user_id, category, monthly_limit)
        VALUES (${crypto.randomUUID()}, ${userId}, ${b.category}, ${limit})
        ON CONFLICT (user_id, category) DO NOTHING
      `;
    }

    // Seed one starter Emergency Fund goal
    const goalTarget =
      monthlyIncome > 0
        ? Math.round(monthlyIncome * 3)
        : currency === "INR"
          ? 75000
          : 3000;
    await sql`
      INSERT INTO goals (id, user_id, name, target_amount, current_amount, priority)
      VALUES (${crypto.randomUUID()}, ${userId}, ${"Emergency Fund"}, ${goalTarget}, 0, ${"high"})
    `;

    const { token, expiresAt } = await createSession(userId);
    setSessionCookie(token, expiresAt);

    return NextResponse.json(
      { user: mapUserRow(rows[0] as Record<string, unknown>) },
      { status: 201 }
    );
  } catch (err) {
    console.error("Register error:", err);
    return NextResponse.json(
      { error: "Could not create account. Please verify database connection." },
      { status: 500 }
    );
  }
}
