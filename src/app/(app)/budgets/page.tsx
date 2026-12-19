import { redirect } from "next/navigation";
import BudgetsClient from "@/components/BudgetsClient";
import { getSessionUser } from "@/lib/auth";
import { CATEGORY_BUCKET_MAP } from "@/lib/constants";
import { getCurrentMonth, getMonthRange } from "@/lib/format";
import { getUserBudgets, getUserGoals, getUserTransactionsForRange } from "@/lib/queries";

export const dynamic = "force-dynamic";

export default async function BudgetsPage() {
  const user = await getSessionUser();
  if (!user) redirect("/login");

  const month = getCurrentMonth();
  const { start, end } = getMonthRange(month);
  const [budgets, goals, txs] = await Promise.all([
    getUserBudgets(user.id),
    getUserGoals(user.id),
    getUserTransactionsForRange(user.id, start, end),
  ]);

  const spentByCat = new Map<string, number>();
  for (const t of txs) {
    if (t.type === "expense" && t.bucket !== "savings") {
      spentByCat.set(t.category, (spentByCat.get(t.category) ?? 0) + t.amount);
    }
  }

  const enriched = budgets.map((b) => {
    const spent = Math.round(spentByCat.get(b.category) ?? 0);
    const pct = b.monthlyLimit > 0 ? Math.round((spent / b.monthlyLimit) * 100) : 0;
    return {
      ...b,
      spent,
      pct,
      bucket: CATEGORY_BUCKET_MAP[b.category] ?? "want",
    };
  });

  return (
    <BudgetsClient
      user={user}
      month={month}
      initialBudgets={enriched}
      initialGoals={goals}
    />
  );
}
