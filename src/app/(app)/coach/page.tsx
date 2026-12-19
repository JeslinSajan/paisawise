import { redirect } from "next/navigation";
import CoachClient from "@/components/CoachClient";
import { getSessionUser } from "@/lib/auth";
import { getCurrentMonth } from "@/lib/format";
import { getCoachData } from "@/lib/queries";

export const dynamic = "force-dynamic";

export default async function CoachPage() {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  const data = await getCoachData(user, getCurrentMonth());
  return <CoachClient initialData={data} />;
}
