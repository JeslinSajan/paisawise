import crypto from "crypto";
import { NextResponse } from "next/server";
import { hashToken } from "@/lib/auth";
import { ensureSchema, getSql } from "@/lib/db";
import { mapTransactionRow } from "@/lib/queries";
import { parseBankSms } from "@/lib/smsParser";
import { ingestSmsSchema } from "@/lib/validation";

export const dynamic = "force-dynamic";

function extractToken(req: Request, bodyToken?: string): string {
  const auth = req.headers.get("authorization") ?? "";
  if (auth.toLowerCase().startsWith("bearer ")) {
    return auth.slice(7).trim();
  }
  const headerToken = req.headers.get("x-ingest-token")?.trim();
  if (headerToken) return headerToken;
  return bodyToken?.trim() ?? "";
}

export async function POST(req: Request) {
  try {
    const body = await req.json().catch(() => null);
    if (!body || typeof body !== "object") {
      return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
    }

    const parsedBody = ingestSmsSchema.safeParse(body);
    if (!parsedBody.success) {
      return NextResponse.json(
        { error: parsedBody.error.issues[0]?.message ?? "Invalid SMS payload." },
        { status: 400 }
      );
    }

    const rawToken = extractToken(req, parsedBody.data.token);
    if (!rawToken) {
      return NextResponse.json(
        {
          error:
            "Missing secret token. Send it in 'Authorization: Bearer <token>' or 'x-ingest-token' header.",
        },
        { status: 401 }
      );
    }

    await ensureSchema();
    const sql = getSql();
    const tokenHash = hashToken(rawToken);

    const tokenRows = await sql`
      SELECT user_id FROM ingest_tokens WHERE token_hash = ${tokenHash} LIMIT 1
    `;
    if (tokenRows.length === 0) {
      return NextResponse.json({ error: "Invalid or revoked ingest token." }, { status: 401 });
    }

    const userId = String((tokenRows[0] as Record<string, unknown>).user_id);

    // Update last_used_at timestamp (best effort)
    await sql`UPDATE ingest_tokens SET last_used_at = NOW() WHERE user_id = ${userId}`;

    const smsText = parsedBody.data.text;
    const sender = parsedBody.data.sender || undefined;
    const parsed = parseBankSms(smsText, sender, userId);

    if (!parsed.isBankTransaction || !parsed.amount || !parsed.type || !parsed.txDate) {
      return NextResponse.json(
        {
          saved: false,
          ignored: true,
          reason: parsed.reason ?? "SMS did not match a bank debit/credit alert.",
        },
        { status: 200 }
      );
    }

    const notesParts: string[] = [];
    if (parsed.sender) notesParts.push(`From ${parsed.sender}`);
    if (parsed.accountLast4) notesParts.push(`A/c ••••${parsed.accountLast4}`);
    const notes = notesParts.join(" • ");

    const id = crypto.randomUUID();
    const rows = await sql`
      INSERT INTO transactions (
        id, user_id, type, bucket, category, title, amount, payment_mode, tx_date,
        notes, is_recurring, status, account_last4, source, raw_sms, sms_hash
      )
      VALUES (
        ${id}, ${userId}, ${parsed.type}, ${parsed.bucket ?? "want"}, ${parsed.category ?? "Other Expense"},
        ${parsed.merchant ?? "Bank Transaction"}, ${parsed.amount}, ${parsed.paymentMode ?? "UPI"},
        ${parsed.txDate}, ${notes}, FALSE, 'pending', ${parsed.accountLast4 ?? ""},
        'sms', ${smsText.slice(0, 1000)}, ${parsed.smsHash ?? null}
      )
      ON CONFLICT (user_id, sms_hash) WHERE sms_hash IS NOT NULL
      DO NOTHING
      RETURNING id, type, bucket, category, title, amount, payment_mode, tx_date, notes,
                is_recurring, status, account_last4, source, raw_sms, created_at
    `;

    if (rows.length === 0) {
      return NextResponse.json(
        {
          saved: false,
          duplicate: true,
          message: "This SMS was already ingested earlier.",
        },
        { status: 200 }
      );
    }

    return NextResponse.json(
      {
        saved: true,
        status: "pending",
        parsed: {
          type: parsed.type,
          amount: parsed.amount,
          merchant: parsed.merchant,
          category: parsed.category,
          bucket: parsed.bucket,
          txDate: parsed.txDate,
          accountLast4: parsed.accountLast4,
          paymentMode: parsed.paymentMode,
          confidence: parsed.confidence,
        },
        transaction: mapTransactionRow(rows[0] as Record<string, unknown>),
      },
      { status: 201 }
    );
  } catch (err) {
    console.error("Ingest POST error:", err);
    return NextResponse.json({ error: "Failed to process SMS ingest." }, { status: 500 });
  }
}
