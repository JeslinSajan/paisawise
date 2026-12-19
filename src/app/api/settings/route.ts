import { NextResponse } from "next/server";
import { getSessionUser, mapUserRow } from "@/lib/auth";
import { ensureSchema, getSql } from "@/lib/db";
import { settingsSchema } from "@/lib/validation";

export const dynamic = "force-dynamic";

export async function PATCH(req: Request) {
  try {
    const user = await getSessionUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const body = await req.json();
    const parsed = settingsSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid settings." },
        { status: 400 }
      );
    }

    const d = parsed.data;
    await ensureSchema();
    const sql = getSql();

    const rows = await sql`
      UPDATE users
      SET name = ${d.name},
          currency = ${d.currency},
          monthly_income = ${d.monthlyIncome},
          needs_pct = ${d.needsPct},
          wants_pct = ${d.wantsPct},
          savings_pct = ${d.savingsPct}
      WHERE id = ${user.id}
      RETURNING id, name, email, currency, monthly_income, needs_pct, wants_pct, savings_pct
    `;

    return NextResponse.json({ user: mapUserRow(rows[0] as Record<string, unknown>) });
  } catch (err) {
    console.error("Settings PATCH error:", err);
    return NextResponse.json({ error: "Failed to save settings." }, { status: 500 });
  }
}
