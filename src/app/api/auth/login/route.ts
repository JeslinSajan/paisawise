import { NextResponse } from "next/server";
import { createSession, mapUserRow, setSessionCookie, verifyPassword } from "@/lib/auth";
import { ensureSchema, getSql } from "@/lib/db";
import { loginSchema } from "@/lib/validation";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const parsed = loginSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid email or password." },
        { status: 400 }
      );
    }

    const email = parsed.data.email.toLowerCase();
    const { password } = parsed.data;

    await ensureSchema();
    const sql = getSql();

    const rows = await sql`
      SELECT id, name, email, password_hash, currency, monthly_income, needs_pct, wants_pct, savings_pct
      FROM users
      WHERE email = ${email}
      LIMIT 1
    `;

    if (rows.length === 0) {
      return NextResponse.json({ error: "Invalid email or password." }, { status: 401 });
    }

    const row = rows[0] as Record<string, unknown>;
    const valid = verifyPassword(password, String(row.password_hash));
    if (!valid) {
      return NextResponse.json({ error: "Invalid email or password." }, { status: 401 });
    }

    const user = mapUserRow(row);
    const { token, expiresAt } = await createSession(user.id);
    setSessionCookie(token, expiresAt);

    return NextResponse.json({ user });
  } catch (err) {
    console.error("Login error:", err);
    return NextResponse.json(
      { error: "Unable to sign in right now. Please try again." },
      { status: 500 }
    );
  }
}
