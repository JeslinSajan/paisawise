import { CATEGORY_BUCKET_MAP, SAVINGS_METHODS } from "./constants";
import { formatMoney, getCurrentMonth, getMonthRange } from "./format";
import type {
  Budget,
  CoachData,
  CoachInsight,
  Goal,
  Transaction,
  UserProfile,
} from "./types";

interface CoachInput {
  month: string;
  user: UserProfile;
  currentTx: Transaction[];
  previousTx: Transaction[];
  budgets: Budget[];
  goals: Goal[];
}

export function buildCoachAnalysis(input: CoachInput): CoachData {
  const { month, user, currentTx, previousTx, budgets, goals } = input;
  const currency = user.currency;

  const actualIncome = currentTx
    .filter((t) => t.type === "income")
    .reduce((sum, t) => sum + t.amount, 0);

  const effectiveIncome = actualIncome > 0 ? actualIncome : user.monthlyIncome;

  const needSpend = currentTx
    .filter((t) => t.type === "expense" && t.bucket === "need")
    .reduce((sum, t) => sum + t.amount, 0);

  const wantSpend = currentTx
    .filter((t) => t.type === "expense" && t.bucket === "want")
    .reduce((sum, t) => sum + t.amount, 0);

  const explicitSavings = currentTx
    .filter((t) => t.type === "expense" && t.bucket === "savings")
    .reduce((sum, t) => sum + t.amount, 0);

  const livingExpense = needSpend + wantSpend;
  const netSaved =
    effectiveIncome > 0
      ? Math.max(effectiveIncome - livingExpense, explicitSavings)
      : explicitSavings;
  const savingsRate = effectiveIncome > 0 ? (netSaved / effectiveIncome) * 100 : 0;

  // Projected month-end living spend
  const { daysInMonth } = getMonthRange(month);
  const currentMonth = getCurrentMonth();
  const isCurrentMonth = month === currentMonth;
  const elapsedDays = isCurrentMonth ? Math.max(1, new Date().getDate()) : daysInMonth;
  const dailyPace = livingExpense / elapsedDays;
  const projectedMonthEndSpend = Math.round(dailyPace * daysInMonth);

  // Category spend maps
  const currByCat = new Map<string, number>();
  const prevByCat = new Map<string, number>();
  for (const t of currentTx) {
    if (t.type === "expense" && t.bucket !== "savings") {
      currByCat.set(t.category, (currByCat.get(t.category) ?? 0) + t.amount);
    }
  }
  for (const t of previousTx) {
    if (t.type === "expense" && t.bucket !== "savings") {
      prevByCat.set(t.category, (prevByCat.get(t.category) ?? 0) + t.amount);
    }
  }

  // Small-leak detector (frequent small want transactions <= 500 INR or equivalent)
  const smallThreshold = currency === "INR" ? 500 : 12;
  const smallLeaks = currentTx.filter(
    (t) => t.type === "expense" && t.bucket === "want" && t.amount <= smallThreshold
  );
  const smallLeakTotal = smallLeaks.reduce((sum, t) => sum + t.amount, 0);
  const smallLeakCount = smallLeaks.length;

  // Emergency fund tracking
  const emergencyGoal = goals.find((g) => /emergency|safety|backup/i.test(g.name));
  const baselineMonthlyNeeds =
    needSpend > 0
      ? needSpend
      : effectiveIncome > 0
        ? effectiveIncome * (user.needsPct / 100)
        : currency === "INR"
          ? 20000
          : 1000;
  const emergencyFundTarget = Math.round(baselineMonthlyNeeds * 6);
  const emergencyFundSaved = emergencyGoal ? emergencyGoal.currentAmount : explicitSavings;
  const emergencyFundMonths =
    baselineMonthlyNeeds > 0 ? Number((emergencyFundSaved / baselineMonthlyNeeds).toFixed(1)) : 0;

  // Budget adherence score
  const activeBudgets = budgets.filter((b) => b.monthlyLimit > 0);
  let withinBudgetCount = 0;
  const exceededBudgets: { category: string; spent: number; limit: number }[] = [];
  for (const b of activeBudgets) {
    const spent = currByCat.get(b.category) ?? 0;
    if (spent <= b.monthlyLimit) {
      withinBudgetCount += 1;
    } else {
      exceededBudgets.push({ category: b.category, spent, limit: b.monthlyLimit });
    }
  }

  // Build Insights
  const insights: CoachInsight[] = [];

  if (effectiveIncome <= 0) {
    insights.push({
      id: "set-income",
      severity: "tip",
      title: "Add your monthly income to unlock exact targets",
      description:
        "PaisaWise needs either an income entry this month or your target monthly income in Settings to compute your 50/30/20 rule and safe daily spend.",
      action: "Set your monthly income in Settings or log your salary transaction.",
      impactMonthly: 0,
    });
  }

  if (currentTx.length === 0) {
    insights.push({
      id: "first-entry",
      severity: "tip",
      title: "Start with 7 days of tracking for instant clarity",
      description:
        "Most people discover 10–15% of 'invisible' spending in their very first week — mostly small UPI scans, snacks, delivery fees, and forgotten subscriptions.",
      action: "Log today's expenses (takes under 10 seconds with Quick Add).",
      impactMonthly: effectiveIncome > 0 ? Math.round(effectiveIncome * 0.1) : 0,
    });
  }

  // Overspend projection
  if (effectiveIncome > 0 && projectedMonthEndSpend > effectiveIncome && livingExpense > 0) {
    const gap = projectedMonthEndSpend - effectiveIncome;
    insights.push({
      id: "burn-rate",
      severity: "critical",
      title: "Pace Alert: On track to overspend this month",
      description: `At your current pace of ${formatMoney(dailyPace, currency)}/day, you may spend ${formatMoney(projectedMonthEndSpend, currency)} — which is ${formatMoney(gap, currency)} above your income.`,
      action: `Slow daily spending below ${formatMoney(Math.max(0, (effectiveIncome - livingExpense) / Math.max(1, daysInMonth - elapsedDays)), currency)}/day for the rest of the month.`,
      impactMonthly: Math.round(gap),
    });
  }

  // Exceeded budgets
  for (const b of exceededBudgets.slice(0, 3)) {
    const over = b.spent - b.limit;
    insights.push({
      id: `budget-${b.category}`,
      severity: "critical",
      title: `${b.category} is over budget by ${formatMoney(over, currency)}`,
      description: `You spent ${formatMoney(b.spent, currency)} against a cap of ${formatMoney(b.limit, currency)} (${Math.round((b.spent / b.limit) * 100)}%).`,
      action: `Pause non-essential ${b.category.toLowerCase()} purchases until next month or shift budget from a lower-spend category.`,
      impactMonthly: Math.round(over),
      category: b.category,
    });
  }

  // 50/30/20 wants check
  const wantsPctActual = effectiveIncome > 0 ? (wantSpend / effectiveIncome) * 100 : 0;
  const needsPctActual = effectiveIncome > 0 ? (needSpend / effectiveIncome) * 100 : 0;

  if (effectiveIncome > 0 && wantsPctActual > user.wantsPct) {
    const targetWant = effectiveIncome * (user.wantsPct / 100);
    const excess = wantSpend - targetWant;
    insights.push({
      id: "wants-high",
      severity: "warning",
      title: `Wants are ${Math.round(wantsPctActual)}% of income (target ${user.wantsPct}%)`,
      description: `Lifestyle spending is ${formatMoney(excess, currency)} above your ideal limit. Cutting just half of this instantly boosts your monthly savings.`,
      action: "Apply the 24-Hour Cooling Rule before any non-essential buy and cap weekly UPI fun money.",
      impactMonthly: Math.round(excess),
    });
  }

  if (effectiveIncome > 0 && needsPctActual > user.needsPct + 5) {
    const targetNeed = effectiveIncome * (user.needsPct / 100);
    const excess = needSpend - targetNeed;
    insights.push({
      id: "needs-high",
      severity: "warning",
      title: `Fixed Needs take ${Math.round(needsPctActual)}% of income (target ${user.needsPct}%)`,
      description: `Essentials like rent, bills, or EMIs exceed your target by ${formatMoney(excess, currency)}. High fixed costs leave less room for savings.`,
      action: "Review utility plans, bulk-buy staples, and avoid adding new EMIs until fixed costs drop closer to 50%.",
      impactMonthly: Math.round(excess * 0.25),
    });
  }

  // Small leaks
  if (smallLeakCount >= 4 && smallLeakTotal > 0) {
    const savePotential = Math.round(smallLeakTotal * 0.5);
    insights.push({
      id: "small-leaks",
      severity: "warning",
      title: `${smallLeakCount} small purchases added up to ${formatMoney(smallLeakTotal, currency)}`,
      description: `Quick Wants under ${formatMoney(smallThreshold, currency)} (tea/coffee, snacks, delivery charges, impulse UPI) quietly drain your budget.`,
      action: `Try 2 No-Spend Days per week and a weekly fun-money cap to save around ${formatMoney(savePotential, currency)}/month.`,
      impactMonthly: savePotential,
    });
  }

  // Month-over-month category spikes
  const topCutCategories = Array.from(currByCat.entries())
    .map(([category, amount]) => {
      const prevAmount = prevByCat.get(category) ?? 0;
      const changePct =
        prevAmount > 0 ? Math.round(((amount - prevAmount) / prevAmount) * 100) : null;
      return {
        category,
        amount,
        bucket: CATEGORY_BUCKET_MAP[category] ?? "want",
        prevAmount,
        changePct,
      };
    })
    .sort((a, b) => {
      // Prioritize wants first when amounts are comparable
      const scoreA = a.amount * (a.bucket === "want" ? 1.25 : 0.8);
      const scoreB = b.amount * (b.bucket === "want" ? 1.25 : 0.8);
      return scoreB - scoreA;
    })
    .slice(0, 5);

  const biggestSpike = topCutCategories.find(
    (c) => c.changePct !== null && c.changePct >= 25 && c.amount >= (currency === "INR" ? 1000 : 25)
  );
  if (biggestSpike && biggestSpike.changePct !== null) {
    const increase = biggestSpike.amount - biggestSpike.prevAmount;
    insights.push({
      id: `spike-${biggestSpike.category}`,
      severity: "warning",
      title: `${biggestSpike.category} jumped +${biggestSpike.changePct}% vs last month`,
      description: `Up from ${formatMoney(biggestSpike.prevAmount, currency)} to ${formatMoney(biggestSpike.amount, currency)} (+${formatMoney(increase, currency)}).`,
      action: `Aim to bring ${biggestSpike.category} back near last month's level next cycle.`,
      impactMonthly: Math.round(increase),
      category: biggestSpike.category,
    });
  }

  // Positive reinforcement
  if (effectiveIncome > 0 && savingsRate >= user.savingsPct && livingExpense > 0) {
    insights.push({
      id: "great-savings",
      severity: "positive",
      title: `Strong month! Saving ${Math.round(savingsRate)}% of your income`,
      description: `You are beating your ${user.savingsPct}% savings goal (${formatMoney(netSaved, currency)} saved). Consistency compounds faster than chasing high returns.`,
      action: "Lock surplus cash into your Emergency Fund or a goal transfer before it gets spent.",
      impactMonthly: Math.round(netSaved),
    });
  } else if (effectiveIncome > 0) {
    const targetSave = Math.round(effectiveIncome * (user.savingsPct / 100));
    const gap = Math.max(0, targetSave - netSaved);
    if (gap > 0) {
      insights.push({
        id: "pay-yourself-first",
        severity: "tip",
        title: `Pay Yourself First: automate ${formatMoney(targetSave, currency)} on payday`,
        description: `You're ${formatMoney(gap, currency)} short of your ${user.savingsPct}% savings target this month. Automating savings right after salary hits removes willpower from the equation.`,
        action: `Set a recurring auto-transfer or RD on the 1st/2nd of every month for ${formatMoney(targetSave, currency)}.`,
        impactMonthly: gap,
      });
    }
  }

  // Emergency fund tip
  if (emergencyFundMonths < 3) {
    insights.push({
      id: "emergency-fund",
      severity: "tip",
      title: `Build your Emergency Fund (${emergencyFundMonths} / 6 months covered)`,
      description: `Keep 3–6 months of essential expenses (${formatMoney(Math.round(baselineMonthlyNeeds * 3), currency)}–${formatMoney(emergencyFundTarget, currency)}) in an instant-access savings account or liquid fund so emergencies never become debt.`,
      action: emergencyGoal
        ? "Top up your Emergency Fund goal whenever you get refunds, bonuses, or extra cash."
        : "Create an 'Emergency Fund' goal in the Budgets & Goals tab.",
      impactMonthly: Math.round(effectiveIncome * 0.1),
    });
  }

  // Subscription reminder if present
  const subsSpend = currByCat.get("Subscriptions") ?? 0;
  if (subsSpend > 0) {
    insights.push({
      id: "subscriptions-audit",
      severity: "tip",
      title: `Audit subscriptions (${formatMoney(subsSpend, currency)} this month)`,
      description: "Unused OTT, music, cloud, or app renewals silently drain thousands every year.",
      action: "Cancel any service you haven't used in the last 14 days and switch annual plans only for keepers.",
      impactMonthly: Math.round(subsSpend * 0.35),
      category: "Subscriptions",
    });
  }

  // Sort insights by severity
  const severityRank = { critical: 0, warning: 1, tip: 2, positive: 3 };
  insights.sort((a, b) => severityRank[a.severity] - severityRank[b.severity]);

  // Financial Health Score (0 - 100)
  const savingsScore =
    effectiveIncome > 0
      ? Math.min(35, Math.round((Math.max(0, savingsRate) / Math.max(10, user.savingsPct)) * 35))
      : 0;

  const budgetScore =
    activeBudgets.length > 0
      ? Math.round((withinBudgetCount / activeBudgets.length) * 20)
      : livingExpense > 0
        ? 10
        : 0;

  const balanceWants =
    effectiveIncome > 0
      ? wantsPctActual <= user.wantsPct
        ? 10
        : Math.max(0, Math.round(10 - (wantsPctActual - user.wantsPct) * 0.5))
      : 0;
  const balanceNeeds =
    effectiveIncome > 0
      ? needsPctActual <= user.needsPct
        ? 10
        : Math.max(0, Math.round(10 - (needsPctActual - user.needsPct) * 0.4))
      : 0;
  const balanceScore = balanceWants + balanceNeeds;

  const emergencyScore = Math.min(15, Math.round((emergencyFundMonths / 6) * 15));

  const paceScore =
    effectiveIncome > 0 && livingExpense > 0
      ? projectedMonthEndSpend <= effectiveIncome * 0.85
        ? 10
        : projectedMonthEndSpend <= effectiveIncome
          ? 7
          : 2
      : 0;

  const healthScore = Math.min(
    100,
    savingsScore + budgetScore + balanceScore + emergencyScore + paceScore
  );

  const healthLabel =
    healthScore >= 80
      ? "Excellent Control"
      : healthScore >= 60
        ? "On Track"
        : healthScore >= 40
          ? "Needs Tuning"
          : "Action Needed";

  const payYourselfFirstAmount =
    effectiveIncome > 0 ? Math.round(effectiveIncome * (user.savingsPct / 100)) : 0;

  return {
    month,
    user,
    healthScore,
    healthLabel,
    scoreBreakdown: [
      { label: "Savings Rate", score: savingsScore, max: 35 },
      { label: "Budget Adherence", score: budgetScore, max: 20 },
      { label: "50/30/20 Balance", score: balanceScore, max: 20 },
      { label: "Emergency Buffer", score: emergencyScore, max: 15 },
      { label: "Spending Pace", score: paceScore, max: 10 },
    ],
    effectiveIncome,
    totalExpense: livingExpense,
    needSpend,
    wantSpend,
    netSaved,
    savingsRate: Number(savingsRate.toFixed(1)),
    projectedMonthEndSpend,
    payYourselfFirstAmount,
    emergencyFundTarget,
    emergencyFundSaved,
    emergencyFundMonths,
    smallLeakTotal,
    smallLeakCount,
    insights,
    topCutCategories,
    methods: SAVINGS_METHODS,
  };
}
