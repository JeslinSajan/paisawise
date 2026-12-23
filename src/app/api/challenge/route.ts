import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { ensureSchema, getSql } from "@/lib/db";
import { getChallengeData } from "@/lib/queries";
import { challengeSettingsSchema } from "@/lib/validation";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const user = await getSessionUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    const data = await getChallengeData(user.id);
    return NextResponse.json(data);
  } catch (err) {
    console.error("Challenge GET error:", err);
    return NextResponse.json({ error: "Failed to load savings challenge." }, { status: 500 });
  }
}

export async function PUT(req: Request) {
  try {
    const user = await getSessionUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const body = await req.json();
    const parsed = challengeSettingsSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid account or auto-pay settings." },
        { status: 400 }
      );
    }

    const d = parsed.data;
    await ensureSchema();
    const sql = getSql();

    await sql`
      INSERT INTO challenge_profiles (
        user_id, bank_name, account_label, account_last4, upi_id,
        auto_pay_enabled, auto_pay_frequency, auto_pay_amount, auto_pay_day,
        log_to_transactions, updated_at
      )
      VALUES (
        ${user.id}, ${d.bankName}, ${d.accountLabel}, ${d.accountLast4}, ${d.upiId},
        ${d.autoPayEnabled}, ${d.autoPayFrequency}, ${d.autoPayAmount}, ${d.autoPayDay},
        ${d.logToTransactions}, NOW()
      )
      ON CONFLICT (user_id)
      DO UPDATE SET
        bank_name = EXCLUDED.bank_name,
        account_label = EXCLUDED.account_label,
        account_last4 = EXCLUDED.account_last4,
        upi_id = EXCLUDED.upi_id,
        auto_pay_enabled = EXCLUDED.auto_pay_enabled,
        auto_pay_frequency = EXCLUDED.auto_pay_frequency,
        auto_pay_amount = EXCLUDED.auto_pay_amount,
        auto_pay_day = EXCLUDED.auto_pay_day,
        log_to_transactions = EXCLUDED.log_to_transactions,
        updated_at = NOW()
    `;

    const data = await getChallengeData(user.id);
    return NextResponse.json(data);
  } catch (err) {
    console.error("Challenge PUT error:", err);
    return NextResponse.json({ error: "Failed to save challenge settings." }, { status: 500 });
  }
}
