import { redirect } from "next/navigation";
import TransactionsClient from "@/components/TransactionsClient";
import { getSessionUser } from "@/lib/auth";
import { getCurrentMonth, getMonthRange } from "@/lib/format";
import { getUserTransactionsForRange } from "@/lib/queries";

export const dynamic = "force-dynamic";

export default async function TransactionsPage() {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  const month = getCurrentMonth();
  const { start, end } = getMonthRange(month);
  const transactions = await getUserTransactionsForRange(user.id, start, end);
  return (
    <TransactionsClient
      user={user}
      initialMonth={month}
      initialTransactions={transactions}
    />
  );
}
