import crypto from "crypto";
import { NextResponse } from "next/server";
import { getSessionUser, hashToken } from "@/lib/auth";
import { ensureSchema, getSql } from "@/lib/db";
import { getIngestTokenInfo } from "@/lib/queries";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const user = await getSessionUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const info = await getIngestTokenInfo(user.id);
    return NextResponse.json({ tokenInfo: info });
  } catch (err) {
    console.error("Ingest token GET error:", err);
    return NextResponse.json({ error: "Failed to load ingest token info." }, { status: 500 });
  }
}

export async function POST() {
  try {
    const user = await getSessionUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    await ensureSchema();
    const sql = getSql();

    // Generate a readable high-entropy secret token (shown once to the user)
    const rawToken = `pw_${crypto.randomBytes(24).toString("base64url")}`;
    const tokenHash = hashToken(rawToken);
    const tokenPrefix = `${rawToken.slice(0, 10)}...`;

    await sql`
      INSERT INTO ingest_tokens (user_id, token_hash, token_prefix, last_used_at, created_at)
      VALUES (${user.id}, ${tokenHash}, ${tokenPrefix}, NULL, NOW())
      ON CONFLICT (user_id)
      DO UPDATE SET token_hash = EXCLUDED.token_hash,
                    token_prefix = EXCLUDED.token_prefix,
                    last_used_at = NULL,
                    created_at = NOW()
    `;

    const info = await getIngestTokenInfo(user.id);
    return NextResponse.json({ token: rawToken, tokenInfo: info }, { status: 201 });
  } catch (err) {
    console.error("Ingest token POST error:", err);
    return NextResponse.json({ error: "Failed to generate ingest token." }, { status: 500 });
  }
}

export async function DELETE() {
  try {
    const user = await getSessionUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    await ensureSchema();
    const sql = getSql();
    await sql`DELETE FROM ingest_tokens WHERE user_id = ${user.id}`;
    return NextResponse.json({ deleted: true });
  } catch (err) {
    console.error("Ingest token DELETE error:", err);
    return NextResponse.json({ error: "Failed to revoke ingest token." }, { status: 500 });
  }
}
