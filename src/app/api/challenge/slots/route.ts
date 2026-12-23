import crypto from "crypto";
import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { ensureSchema, getSql } from "@/lib/db";
import { getTodayISO } from "@/lib/format";
import { getChallengeData } from "@/lib/queries";
import { challengeSlotsActionSchema } from "@/lib/validation";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  try {
    const user = await getSessionUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const body = await req.json();
    const parsed = challengeSlotsActionSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid slot selection." },
        { status: 400 }
      );
    }

    const { action } = parsed.data;
    const uniqueSlots = Array.from(new Set(parsed.data.slots)).sort((a, b) => a - b);

    await ensureSchema();
    const sql = getSql();

    const current = await getChallengeData(user.id);
    const step = current.profile.stepAmount || 20;
    const paidMap = new Map(current.paidSlots.map((s) => [s.slotNumber, s]));

    if (action === "mark_paid") {
      const toInsert = uniqueSlots.filter((n) => !paidMap.has(n));
      if (toInsert.length > 0) {
        let txId: string | null = null;
        const totalAdded = toInsert.reduce((sum, n) => sum + n * step, 0);

        if (current.profile.logToTransactions && totalAdded > 0) {
          txId = crypto.randomUUID();
          const acctNote = current.profile.bankName
            ? `To ${current.profile.bankName}${current.profile.accountLast4 ? ` ••••${current.profile.accountLast4}` : ""}`
            : current.profile.upiId
              ? `To ${current.profile.upiId}`
              : "100-Day ₹1L Challenge";
          const slotListPreview =
            toInsert.length <= 4
              ? toInsert.map((n) => `₹${n * step}`).join(", ")
              : `${toInsert.length} slots`;
          await sql`
            INSERT INTO transactions (
              id, user_id, type, bucket, category, title, amount, payment_mode, tx_date,
              notes, is_recurring, status, account_last4, source, raw_sms
            )
            VALUES (
              ${txId}, ${user.id}, 'expense', 'savings', 'Goal Transfer',
              ${`100-Day Challenge (${slotListPreview})`}, ${totalAdded},
              ${current.profile.upiId ? "UPI" : "Bank Transfer"}, ${getTodayISO()},
              ${acctNote}, FALSE, 'confirmed', ${current.profile.accountLast4 || ""},
              'manual', ''
            )
          `;
        }

        for (const n of toInsert) {
          await sql`
            INSERT INTO challenge_slots (user_id, slot_number, amount, paid_at, tx_id)
            VALUES (${user.id}, ${n}, ${n * step}, NOW(), ${txId})
            ON CONFLICT (user_id, slot_number) DO NOTHING
          `;
        }
      }
    } else {
      // Unmark selected slots
      for (const n of uniqueSlots) {
        const existing = paidMap.get(n);
        await sql`
          DELETE FROM challenge_slots WHERE user_id = ${user.id} AND slot_number = ${n}
        `;
        // Only remove linked transaction if no other slot still references it
        if (existing?.txId) {
          const refs = await sql`
            SELECT COUNT(*)::int AS cnt FROM challenge_slots WHERE user_id = ${user.id} AND tx_id = ${existing.txId}
          `;
          const remainingRefs = Number((refs[0] as Record<string, unknown> | undefined)?.cnt ?? 0);
          if (remainingRefs === 0) {
            await sql`DELETE FROM transactions WHERE id = ${existing.txId} AND user_id = ${user.id}`;
          }
        }
      }
    }

    const updated = await getChallengeData(user.id);
    return NextResponse.json(updated);
  } catch (err) {
    console.error("Challenge slots POST error:", err);
    return NextResponse.json({ error: "Failed to update challenge slots." }, { status: 500 });
  }
}
