import crypto from "crypto";
import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { ensureSchema, getSql } from "@/lib/db";
import { getUserGoals, mapGoalRow } from "@/lib/queries";
import { goalCreateSchema } from "@/lib/validation";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const user = await getSessionUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const goals = await getUserGoals(user.id);
    return NextResponse.json({ goals });
  } catch (err) {
    console.error("Goals GET error:", err);
    return NextResponse.json({ error: "Failed to load goals." }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const user = await getSessionUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const body = await req.json();
    const parsed = goalCreateSchema.safeParse({
      ...body,
      targetDate: body?.targetDate ? body.targetDate : null,
    });
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid goal data." },
        { status: 400 }
      );
    }

    const d = parsed.data;
    await ensureSchema();
    const sql = getSql();

    const rows = await sql`
      INSERT INTO goals (id, user_id, name, target_amount, current_amount, target_date, priority)
      VALUES (
        ${crypto.randomUUID()}, ${user.id}, ${d.name}, ${d.targetAmount},
        ${d.currentAmount}, ${d.targetDate}, ${d.priority}
      )
      RETURNING id, name, target_amount, current_amount, target_date, priority
    `;

    return NextResponse.json(
      { goal: mapGoalRow(rows[0] as Record<string, unknown>) },
      { status: 201 }
    );
  } catch (err) {
    console.error("Goals POST error:", err);
    return NextResponse.json({ error: "Failed to create goal." }, { status: 500 });
  }
}
