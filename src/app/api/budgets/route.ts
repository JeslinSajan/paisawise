import crypto from "crypto";
import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { CATEGORY_BUCKET_MAP } from "@/lib/constants";
import { ensureSchema, getSql } from "@/lib/db";
import { getCurrentMonth, getMonthRange } from "@/lib/format";
import { getUserBudgets, getUserTransactionsForRange, mapBudgetRow } from "@/lib/queries";
import { budgetUpsertSchema } from "@/lib/validation";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  try {
    const user = await getSessionUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const { searchParams } = new URL(req.url);
    const monthParam = searchParams.get("month");
    const month = monthParam && /^\d{4}-\d{2}$/.test(monthParam) ? monthParam : getCurrentMonth();
    const { start, end } = getMonthRange(month);

    const [budgets, txs] = await Promise.all([
      getUserBudgets(user.id),
      getUserTransactionsForRange(user.id, start, end),
    ]);

    const spentByCat = new Map<string, number>();
    for (const t of txs) {
      if (t.type === "expense" && t.bucket !== "savings") {
        spentByCat.set(t.category, (spentByCat.get(t.category) ?? 0) + t.amount);
      }
    }

    const enriched = budgets.map((b) => {
      const spent = Math.round(spentByCat.get(b.category) ?? 0);
      const pct = b.monthlyLimit > 0 ? Math.round((spent / b.monthlyLimit) * 100) : 0;
      return {
        ...b,
        spent,
        pct,
        bucket: CATEGORY_BUCKET_MAP[b.category] ?? "want",
      };
    });

    return NextResponse.json({ month, budgets: enriched });
  } catch (err) {
    console.error("Budgets GET error:", err);
    return NextResponse.json({ error: "Failed to load budgets." }, { status: 500 });
  }
}

export async function PUT(req: Request) {
  try {
    const user = await getSessionUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const body = await req.json();
    const parsed = budgetUpsertSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid budget." },
        { status: 400 }
      );
    }

    await ensureSchema();
    const sql = getSql();
    const { category, monthlyLimit } = parsed.data;

    const rows = await sql`
      INSERT INTO budgets (id, user_id, category, monthly_limit, updated_at)
      VALUES (${crypto.randomUUID()}, ${user.id}, ${category}, ${monthlyLimit}, NOW())
      ON CONFLICT (user_id, category)
      DO UPDATE SET monthly_limit = EXCLUDED.monthly_limit, updated_at = NOW()
      RETURNING id, category, monthly_limit
    `;

    return NextResponse.json({ budget: mapBudgetRow(rows[0] as Record<string, unknown>) });
  } catch (err) {
    console.error("Budgets PUT error:", err);
    return NextResponse.json({ error: "Failed to save budget." }, { status: 500 });
  }
}
