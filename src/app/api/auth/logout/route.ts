import { NextResponse } from "next/server";
import { clearSessionCookie, deleteCurrentSession } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function POST() {
  await deleteCurrentSession();
  clearSessionCookie();
  return NextResponse.json({ ok: true });
}
