import { redirect } from "next/navigation";
import CoachClient from "@/components/CoachClient";
import { getSessionUser } from "@/lib/auth";
import { getCurrentMonth } from "@/lib/format";
import { getCoachData, getChallengeData } from "@/lib/queries";

export const dynamic = "force-dynamic";

export default async function CoachPage() {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  const [data, challenge] = await Promise.all([
    getCoachData(user, getCurrentMonth()),
    getChallengeData(user.id),
  ]);
  return <CoachClient initialData={data} initialChallenge={challenge} />;
}
