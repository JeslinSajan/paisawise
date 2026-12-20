import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { ensureSchema, getSql } from "@/lib/db";
import { mapTransactionRow } from "@/lib/queries";
import { z } from "zod";

export const dynamic = "force-dynamic";

const patchTransactionSchema = z.object({
  type: z.enum(["income", "expense"]).optional(),
  bucket: z.enum(["income", "need", "want", "savings"]).optional(),
  category: z.string().trim().min(1).max(60).optional(),
  title: z.string().trim().min(1).max(100).optional(),
  amount: z.coerce.number().finite().positive().max(100000000).optional(),
  paymentMode: z.string().trim().min(1).max(40).optional(),
  txDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  notes: z.string().trim().max(300).optional(),
  isRecurring: z.boolean().optional(),
  status: z.enum(["pending", "confirmed"]).optional(),
  accountLast4: z.string().trim().max(4).optional(),
});

export async function PATCH(req: Request, { params }: { params: { id: string } }) {
  try {
    const user = await getSessionUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const body = await req.json();
    const parsed = patchTransactionSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid transaction data." },
        { status: 400 }
      );
    }

    await ensureSchema();
    const sql = getSql();

    const existingRows = await sql`
      SELECT id, type, bucket, category, title, amount, payment_mode, tx_date, notes,
             is_recurring, status, account_last4, source, raw_sms, created_at
      FROM transactions
      WHERE id = ${params.id} AND user_id = ${user.id}
      LIMIT 1
    `;
    if (existingRows.length === 0) {
      return NextResponse.json({ error: "Transaction not found." }, { status: 404 });
    }

    const existing = mapTransactionRow(existingRows[0] as Record<string, unknown>);
    const d = parsed.data;
    const nextType = d.type ?? existing.type;
    const rawBucket = d.bucket ?? existing.bucket;
    const nextBucket = nextType === "income" ? "income" : rawBucket === "income" ? "want" : rawBucket;

    const rows = await sql`
      UPDATE transactions
      SET type = ${nextType},
          bucket = ${nextBucket},
          category = ${d.category ?? existing.category},
          title = ${d.title ?? existing.title},
          amount = ${d.amount ?? existing.amount},
          payment_mode = ${d.paymentMode ?? existing.paymentMode},
          tx_date = ${d.txDate ?? existing.txDate},
          notes = ${d.notes ?? existing.notes},
          is_recurring = ${d.isRecurring ?? existing.isRecurring},
          status = ${d.status ?? existing.status},
          account_last4 = ${d.accountLast4 ?? existing.accountLast4}
      WHERE id = ${params.id} AND user_id = ${user.id}
      RETURNING id, type, bucket, category, title, amount, payment_mode, tx_date, notes,
                is_recurring, status, account_last4, source, raw_sms, created_at
    `;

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
