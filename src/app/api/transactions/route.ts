import crypto from "crypto";
import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { ensureSchema, getSql } from "@/lib/db";
import { getCurrentMonth, getMonthRange } from "@/lib/format";
import {
  getPendingTransactions,
  getUserTransactionsForRange,
  mapTransactionRow,
} from "@/lib/queries";
import { transactionSchema } from "@/lib/validation";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  try {
    const user = await getSessionUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const { searchParams } = new URL(req.url);
    const monthParam = searchParams.get("month");
    const month = monthParam && /^\d{4}-\d{2}$/.test(monthParam) ? monthParam : getCurrentMonth();
    const typeFilter = searchParams.get("type");
    const bucketFilter = searchParams.get("bucket");
    const categoryFilter = searchParams.get("category");
    const q = (searchParams.get("q") ?? "").trim().toLowerCase();

    const { start, end } = getMonthRange(month);
    const [allMonthTx, pendingTransactions] = await Promise.all([
      getUserTransactionsForRange(user.id, start, end),
      getPendingTransactions(user.id),
    ]);
    let transactions = allMonthTx;

    if (typeFilter === "income" || typeFilter === "expense") {
      transactions = transactions.filter((t) => t.type === typeFilter);
    }
    if (
      bucketFilter === "need" ||
      bucketFilter === "want" ||
      bucketFilter === "savings" ||
      bucketFilter === "income"
    ) {
      transactions = transactions.filter((t) => t.bucket === bucketFilter);
    }
    if (categoryFilter && categoryFilter !== "all") {
      transactions = transactions.filter((t) => t.category === categoryFilter);
    }
    if (q) {
      transactions = transactions.filter(
        (t) =>
          t.title.toLowerCase().includes(q) ||
          t.category.toLowerCase().includes(q) ||
          t.notes.toLowerCase().includes(q) ||
          t.paymentMode.toLowerCase().includes(q) ||
          t.accountLast4.toLowerCase().includes(q)
      );
    }

    return NextResponse.json({
      month,
      transactions,
      pendingTransactions,
      pendingCount: pendingTransactions.length,
    });
  } catch (err) {
    console.error("Transactions GET error:", err);
    return NextResponse.json({ error: "Failed to load transactions." }, { status: 500 });
  }
}

export async function POST(req: Request) {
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
    const id = crypto.randomUUID();

    const rows = await sql`
      INSERT INTO transactions (
        id, user_id, type, bucket, category, title, amount, payment_mode, tx_date,
        notes, is_recurring, status, account_last4, source, raw_sms
      )
      VALUES (
        ${id}, ${user.id}, ${d.type}, ${bucket}, ${d.category}, ${d.title}, ${d.amount},
        ${d.paymentMode}, ${d.txDate}, ${d.notes}, ${d.isRecurring}, 'confirmed',
        ${d.accountLast4 ?? ""}, 'manual', ''
      )
      RETURNING id, type, bucket, category, title, amount, payment_mode, tx_date, notes,
                is_recurring, status, account_last4, source, raw_sms, created_at
    `;

    return NextResponse.json(
      { transaction: mapTransactionRow(rows[0] as Record<string, unknown>) },
      { status: 201 }
    );
  } catch (err) {
    console.error("Transactions POST error:", err);
    return NextResponse.json({ error: "Failed to save transaction." }, { status: 500 });
  }
}
