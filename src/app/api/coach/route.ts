import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { getCurrentMonth } from "@/lib/format";
import { getCoachData } from "@/lib/queries";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  try {
    const user = await getSessionUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const { searchParams } = new URL(req.url);
    const monthParam = searchParams.get("month");
    const month = monthParam && /^\d{4}-\d{2}$/.test(monthParam) ? monthParam : getCurrentMonth();

    const data = await getCoachData(user, month);
    return NextResponse.json(data);
  } catch (err) {
    console.error("Coach API error:", err);
    return NextResponse.json({ error: "Failed to generate savings insights." }, { status: 500 });
  }
}
