import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { ensureSchema, getSql } from "@/lib/db";
import { mapGoalRow } from "@/lib/queries";
import { goalUpdateSchema } from "@/lib/validation";

export const dynamic = "force-dynamic";

export async function PATCH(req: Request, { params }: { params: { id: string } }) {
  try {
    const user = await getSessionUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const body = await req.json();
    const parsed = goalUpdateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid goal update." },
        { status: 400 }
      );
    }

    await ensureSchema();
    const sql = getSql();

    const existingRows = await sql`
      SELECT id, name, target_amount, current_amount, target_date, priority
      FROM goals
      WHERE id = ${params.id} AND user_id = ${user.id}
      LIMIT 1
    `;
    if (existingRows.length === 0) {
      return NextResponse.json({ error: "Goal not found." }, { status: 404 });
    }

    const existing = mapGoalRow(existingRows[0] as Record<string, unknown>);
    const d = parsed.data;

    const nextName = d.name ?? existing.name;
    const nextTarget = d.targetAmount ?? existing.targetAmount;
    const nextCurrent =
      d.addAmount !== undefined
        ? existing.currentAmount + d.addAmount
        : d.currentAmount !== undefined
          ? d.currentAmount
          : existing.currentAmount;
    const nextDate = d.targetDate !== undefined ? d.targetDate : existing.targetDate;
    const nextPriority = d.priority ?? existing.priority;

    const rows = await sql`
      UPDATE goals
      SET name = ${nextName},
          target_amount = ${nextTarget},
          current_amount = ${nextCurrent},
          target_date = ${nextDate},
          priority = ${nextPriority}
      WHERE id = ${params.id} AND user_id = ${user.id}
      RETURNING id, name, target_amount, current_amount, target_date, priority
    `;

    return NextResponse.json({ goal: mapGoalRow(rows[0] as Record<string, unknown>) });
  } catch (err) {
    console.error("Goal PATCH error:", err);
    return NextResponse.json({ error: "Failed to update goal." }, { status: 500 });
  }
}

export async function DELETE(_req: Request, { params }: { params: { id: string } }) {
  try {
    const user = await getSessionUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    await ensureSchema();
    const sql = getSql();

    const rows = await sql`
      DELETE FROM goals WHERE id = ${params.id} AND user_id = ${user.id} RETURNING id
    `;
    if (rows.length === 0) {
      return NextResponse.json({ error: "Goal not found." }, { status: 404 });
    }

    return NextResponse.json({ deleted: true });
  } catch (err) {
    console.error("Goal DELETE error:", err);
    return NextResponse.json({ error: "Failed to delete goal." }, { status: 500 });
  }
}
