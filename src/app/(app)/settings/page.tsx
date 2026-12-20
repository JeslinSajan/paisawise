import { redirect } from "next/navigation";
import SettingsClient from "@/components/SettingsClient";
import { getSessionUser } from "@/lib/auth";
import { getIngestTokenInfo } from "@/lib/queries";

export const dynamic = "force-dynamic";

export default async function SettingsPage() {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  const tokenInfo = await getIngestTokenInfo(user.id);
  return <SettingsClient initialUser={user} initialTokenInfo={tokenInfo} />;
}
