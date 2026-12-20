import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { ensureSchema, getSql } from "@/lib/db";
import { normalizeDateString } from "@/lib/format";

export const dynamic = "force-dynamic";

function csvCell(val: unknown): string {
  const str = String(val ?? "");
  // Prevent CSV formula injection in Excel
  const safe = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  if (/[",\n\r]/.test(safe)) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}

export async function GET() {
  try {
    const user = await getSessionUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    await ensureSchema();
    const sql = getSql();
    const rows = await sql`
      SELECT tx_date, type, bucket, category, title, amount, payment_mode, is_recurring, status, account_last4, source, notes
      FROM transactions
      WHERE user_id = ${user.id}
      ORDER BY tx_date DESC, created_at DESC
    `;

    const header = [
      "Date",
      "Status",
      "Source",
      "Type",
      "Bucket",
      "Category",
      "Title",
      `Amount (${user.currency})`,
      "Payment Mode",
      "Account",
      "Recurring",
      "Notes",
    ].join(",");

    const lines = rows.map((r) => {
      const row = r as Record<string, unknown>;
      return [
        csvCell(normalizeDateString(row.tx_date)),
        csvCell(row.status || "confirmed"),
        csvCell(row.source || "manual"),
        csvCell(row.type),
        csvCell(row.bucket),
        csvCell(row.category),
        csvCell(row.title),
        csvCell(Number(row.amount).toFixed(2)),
        csvCell(row.payment_mode),
        csvCell(row.account_last4 ? `••••${row.account_last4}` : ""),
        csvCell(row.is_recurring ? "Yes" : "No"),
        csvCell(row.notes),
      ].join(",");
    });

    const csv = [header, ...lines].join("\r\n");

    return new NextResponse(csv, {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": 'attachment; filename="paisawise-expenses.csv"',
      },
    });
  } catch (err) {
    console.error("Export error:", err);
    return NextResponse.json({ error: "Failed to export data." }, { status: 500 });
  }
}
