import crypto from "crypto";
import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { ensureSchema, getSql } from "@/lib/db";
import { mapTransactionRow } from "@/lib/queries";
import { parseBankSms } from "@/lib/smsParser";
import { z } from "zod";

export const dynamic = "force-dynamic";

const testSchema = z.object({
  text: z.string().trim().min(5).max(2000),
  sender: z.string().trim().max(40).optional().default(""),
  save: z.boolean().optional().default(false),
});

export async function POST(req: Request) {
  try {
    const user = await getSessionUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const body = await req.json();
    const parsedBody = testSchema.safeParse(body);
    if (!parsedBody.success) {
      return NextResponse.json({ error: "Enter sample SMS text to test." }, { status: 400 });
    }

    const { text, sender, save } = parsedBody.data;
    const parsed = parseBankSms(text, sender || undefined, user.id);

    if (!save || !parsed.isBankTransaction || !parsed.amount || !parsed.type || !parsed.txDate) {
      return NextResponse.json({ parsed, saved: false });
    }

    await ensureSchema();
    const sql = getSql();
    const notesParts: string[] = [];
    if (parsed.sender) notesParts.push(`From ${parsed.sender}`);
    if (parsed.accountLast4) notesParts.push(`A/c ••••${parsed.accountLast4}`);

    const rows = await sql`
      INSERT INTO transactions (
        id, user_id, type, bucket, category, title, amount, payment_mode, tx_date,
        notes, is_recurring, status, account_last4, source, raw_sms, sms_hash
      )
      VALUES (
        ${crypto.randomUUID()}, ${user.id}, ${parsed.type}, ${parsed.bucket ?? "want"},
        ${parsed.category ?? "Other Expense"}, ${parsed.merchant ?? "Bank Transaction"},
        ${parsed.amount}, ${parsed.paymentMode ?? "UPI"}, ${parsed.txDate},
        ${notesParts.join(" • ")}, FALSE, 'pending', ${parsed.accountLast4 ?? ""},
        'sms', ${text.slice(0, 1000)}, ${parsed.smsHash ?? null}
      )
      ON CONFLICT (user_id, sms_hash) WHERE sms_hash IS NOT NULL
      DO NOTHING
      RETURNING id, type, bucket, category, title, amount, payment_mode, tx_date, notes,
                is_recurring, status, account_last4, source, raw_sms, created_at
    `;

    if (rows.length === 0) {
      return NextResponse.json({ parsed, saved: false, duplicate: true });
    }

    return NextResponse.json({
      parsed,
      saved: true,
      transaction: mapTransactionRow(rows[0] as Record<string, unknown>),
    });
  } catch (err) {
    console.error("Ingest test error:", err);
    return NextResponse.json({ error: "Failed to test SMS parser." }, { status: 500 });
  }
}
