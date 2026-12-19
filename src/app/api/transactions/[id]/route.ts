import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { ensureSchema, getSql } from "@/lib/db";
import { mapTransactionRow } from "@/lib/queries";
import { transactionSchema } from "@/lib/validation";

export const dynamic = "force-dynamic";

export async function PATCH(req: Request, { params }: { params: { id: string } }) {
  try {
    const user = await getSessionUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const body = await req.json();
    const parsed = transactionSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid transaction data." },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const bucket = d.type === "income" ? "income" : d.bucket === "income" ? "want" : d.bucket;

    await ensureSchema();
    const sql = getSql();

    const rows = await sql`
      UPDATE transactions
      SET type = ${d.type},
          bucket = ${bucket},
          category = ${d.category},
          title = ${d.title},
          amount = ${d.amount},
          payment_mode = ${d.paymentMode},
          tx_date = ${d.txDate},
          notes = ${d.notes},
          is_recurring = ${d.isRecurring}
      WHERE id = ${params.id} AND user_id = ${user.id}
      RETURNING id, type, bucket, category, title, amount, payment_mode, tx_date, notes, is_recurring, created_at
    `;

    if (rows.length === 0) {
      return NextResponse.json({ error: "Transaction not found." }, { status: 404 });
    }

    return NextResponse.json({ transaction: mapTransactionRow(rows[0] as Record<string, unknown>) });
  } catch (err) {
    console.error("Transaction PATCH error:", err);
    return NextResponse.json({ error: "Failed to update transaction." }, { status: 500 });
  }
}

export async function DELETE(_req: Request, { params }: { params: { id: string } }) {
  try {
    const user = await getSessionUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    await ensureSchema();
    const sql = getSql();

    const rows = await sql`
      DELETE FROM transactions
      WHERE id = ${params.id} AND user_id = ${user.id}
      RETURNING id
    `;

    if (rows.length === 0) {
      return NextResponse.json({ error: "Transaction not found." }, { status: 404 });
    }

    return NextResponse.json({ deleted: true });
  } catch (err) {
    console.error("Transaction DELETE error:", err);
    return NextResponse.json({ error: "Failed to delete transaction." }, { status: 500 });
  }
}
