import { redirect } from "next/navigation";
import DashboardClient from "@/components/DashboardClient";
import { getSessionUser } from "@/lib/auth";
import { getCurrentMonth } from "@/lib/format";
import { getDashboardData } from "@/lib/queries";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  const data = await getDashboardData(user, getCurrentMonth());
  return <DashboardClient initialData={data} />;
}
