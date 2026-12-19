import { redirect } from "next/navigation";
import SettingsClient from "@/components/SettingsClient";
import { getSessionUser } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function SettingsPage() {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  return <SettingsClient initialUser={user} />;
}
