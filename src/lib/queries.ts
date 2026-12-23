import { buildCoachAnalysis } from "./coach";
import { CATEGORY_BUCKET_MAP, CATEGORY_COLOR_MAP } from "./constants";
import { ensureSchema, getSql } from "./db";
import {
  formatMonthLabel,
  getCurrentMonth,
  getMonthRange,
  normalizeDateString,
  shiftMonth,
} from "./format";
import type {
  AutoPayFrequency,
  Budget,
  BudgetWithUsage,
  CategorySlice,
  ChallengeData,
  ChallengeProfile,
  ChallengeSlotPaid,
  CoachData,
  DashboardData,
  Goal,
  GoalPriority,
  IngestTokenInfo,
  MonthlyPoint,
  Transaction,
  TransactionSource,
  TransactionStatus,
  TransactionType,
  BucketType,
  UserProfile,
} from "./types";

export function mapTransactionRow(row: Record<string, unknown>): Transaction {
  return {
    id: String(row.id),
    type: String(row.type) as TransactionType,
    bucket: String(row.bucket) as BucketType,
    category: String(row.category),
    title: String(row.title),
    amount: Number(row.amount),
    paymentMode: String(row.payment_mode || "UPI"),
    txDate: normalizeDateString(row.tx_date),
    notes: String(row.notes || ""),
    isRecurring: Boolean(row.is_recurring),
    status: (String(row.status || "confirmed") === "pending" ? "pending" : "confirmed") as TransactionStatus,
    accountLast4: String(row.account_last4 || ""),
    source: (String(row.source || "manual") === "sms" ? "sms" : "manual") as TransactionSource,
    rawSms: String(row.raw_sms || ""),
    createdAt: String(row.created_at),
  };
}

export function mapBudgetRow(row: Record<string, unknown>): Budget {
  return {
    id: String(row.id),
    category: String(row.category),
    monthlyLimit: Number(row.monthly_limit),
  };
}

export function mapGoalRow(row: Record<string, unknown>): Goal {
  return {
    id: String(row.id),
    name: String(row.name),
    targetAmount: Number(row.target_amount),
    currentAmount: Number(row.current_amount),
    targetDate: row.target_date ? normalizeDateString(row.target_date) : null,
    priority: (String(row.priority || "medium") as GoalPriority),
  };
}

export async function getUserTransactionsForRange(
  userId: string,
  start: string,
  end: string,
  options?: { includePending?: boolean }
): Promise<Transaction[]> {
  await ensureSchema();
  const sql = getSql();
  const rows = options?.includePending
    ? await sql`
        SELECT id, type, bucket, category, title, amount, payment_mode, tx_date, notes, is_recurring,
               status, account_last4, source, raw_sms, created_at
        FROM transactions
        WHERE user_id = ${userId} AND tx_date >= ${start} AND tx_date <= ${end}
        ORDER BY tx_date DESC, created_at DESC
      `
    : await sql`
        SELECT id, type, bucket, category, title, amount, payment_mode, tx_date, notes, is_recurring,
               status, account_last4, source, raw_sms, created_at
        FROM transactions
        WHERE user_id = ${userId} AND tx_date >= ${start} AND tx_date <= ${end} AND status = 'confirmed'
        ORDER BY tx_date DESC, created_at DESC
      `;
  return rows.map((r) => mapTransactionRow(r as Record<string, unknown>));
}

export async function getPendingTransactions(userId: string): Promise<Transaction[]> {
  await ensureSchema();
  const sql = getSql();
  const rows = await sql`
    SELECT id, type, bucket, category, title, amount, payment_mode, tx_date, notes, is_recurring,
           status, account_last4, source, raw_sms, created_at
    FROM transactions
    WHERE user_id = ${userId} AND status = 'pending'
    ORDER BY tx_date DESC, created_at DESC
  `;
  return rows.map((r) => mapTransactionRow(r as Record<string, unknown>));
}

export async function getPendingCount(userId: string): Promise<number> {
  await ensureSchema();
  const sql = getSql();
  const rows = await sql`
    SELECT COUNT(*)::int AS cnt FROM transactions WHERE user_id = ${userId} AND status = 'pending'
  `;
  return Number((rows[0] as Record<string, unknown> | undefined)?.cnt ?? 0);
}

export async function getIngestTokenInfo(userId: string): Promise<IngestTokenInfo> {
  await ensureSchema();
  const sql = getSql();
  const rows = await sql`
    SELECT token_prefix, last_used_at, created_at
    FROM ingest_tokens
    WHERE user_id = ${userId}
    LIMIT 1
  `;
  if (rows.length === 0) {
    return { hasToken: false, prefix: null, lastUsedAt: null, createdAt: null };
  }
  const r = rows[0] as Record<string, unknown>;
  return {
    hasToken: true,
    prefix: String(r.token_prefix),
    lastUsedAt: r.last_used_at ? String(r.last_used_at) : null,
    createdAt: r.created_at ? String(r.created_at) : null,
  };
}

export async function getUserBudgets(userId: string): Promise<Budget[]> {
  await ensureSchema();
  const sql = getSql();
  const rows = await sql`
    SELECT id, category, monthly_limit
    FROM budgets
    WHERE user_id = ${userId}
    ORDER BY category ASC
  `;
  return rows.map((r) => mapBudgetRow(r as Record<string, unknown>));
}

export async function getUserGoals(userId: string): Promise<Goal[]> {
  await ensureSchema();
  const sql = getSql();
  const rows = await sql`
    SELECT id, name, target_amount, current_amount, target_date, priority
    FROM goals
    WHERE user_id = ${userId}
    ORDER BY
      CASE priority WHEN 'high' THEN 0 WHEN 'medium' THEN 1 ELSE 2 END,
      created_at DESC
  `;
  return rows.map((r) => mapGoalRow(r as Record<string, unknown>));
}

export async function getDashboardData(user: UserProfile, month: string): Promise<DashboardData> {
  const { start, end, daysInMonth } = getMonthRange(month);
  const trendStartMonth = shiftMonth(month, -5);
  const { start: trendStart } = getMonthRange(trendStartMonth);
  const prevMonth = shiftMonth(month, -1);
  const { start: prevStart, end: prevEnd } = getMonthRange(prevMonth);

  const [trendTx, budgets, goals, pendingCount] = await Promise.all([
    getUserTransactionsForRange(user.id, trendStart, end),
    getUserBudgets(user.id),
    getUserGoals(user.id),
    getPendingCount(user.id),
  ]);

  const currentTx = trendTx.filter((t) => t.txDate >= start && t.txDate <= end);
  const previousTx = trendTx.filter((t) => t.txDate >= prevStart && t.txDate <= prevEnd);

  const actualIncome = currentTx
    .filter((t) => t.type === "income")
    .reduce((sum, t) => sum + t.amount, 0);
  const income = actualIncome > 0 ? actualIncome : user.monthlyIncome;

  const needSpend = currentTx
    .filter((t) => t.type === "expense" && t.bucket === "need")
    .reduce((sum, t) => sum + t.amount, 0);
  const wantSpend = currentTx
    .filter((t) => t.type === "expense" && t.bucket === "want")
    .reduce((sum, t) => sum + t.amount, 0);
  const explicitSavings = currentTx
    .filter((t) => t.type === "expense" && t.bucket === "savings")
    .reduce((sum, t) => sum + t.amount, 0);

  const expense = needSpend + wantSpend;
  const netSaved = income > 0 ? Math.max(income - expense, explicitSavings) : explicitSavings;
  const savingsRate = income > 0 ? Number(((netSaved / income) * 100).toFixed(1)) : 0;

  const isCurrentMonth = month === getCurrentMonth();
  const todayDay = new Date().getDate();
  const daysLeftInMonth = isCurrentMonth ? Math.max(1, daysInMonth - todayDay + 1) : daysInMonth;
  const spendableBudget = income > 0 ? income * ((user.needsPct + user.wantsPct) / 100) : 0;
  const remainingSpendable = Math.max(0, spendableBudget - expense);
  const dailySafeToSpend = isCurrentMonth
    ? Math.round(remainingSpendable / daysLeftInMonth)
    : Math.round(spendableBudget / daysInMonth);

  // Category breakdown (living expenses only)
  const catMap = new Map<string, number>();
  for (const t of currentTx) {
    if (t.type === "expense" && t.bucket !== "savings") {
      catMap.set(t.category, (catMap.get(t.category) ?? 0) + t.amount);
    }
  }
  const categoryBreakdown: CategorySlice[] = Array.from(catMap.entries())
    .map(([category, amount]) => ({
      category,
      amount: Math.round(amount),
      bucket: CATEGORY_BUCKET_MAP[category] ?? "want",
      color: CATEGORY_COLOR_MAP[category] ?? "#64748b",
    }))
    .sort((a, b) => b.amount - a.amount);

  // 6-month trend
  const monthlyTrend: MonthlyPoint[] = [];
  for (let i = -5; i <= 0; i++) {
    const m = shiftMonth(month, i);
    const { start: mStart, end: mEnd } = getMonthRange(m);
    const mTx = trendTx.filter((t) => t.txDate >= mStart && t.txDate <= mEnd);
    const mInc = mTx.filter((t) => t.type === "income").reduce((s, t) => s + t.amount, 0);
    const mExp = mTx
      .filter((t) => t.type === "expense" && t.bucket !== "savings")
      .reduce((s, t) => s + t.amount, 0);
    const mSavTx = mTx
      .filter((t) => t.type === "expense" && t.bucket === "savings")
      .reduce((s, t) => s + t.amount, 0);
    const effInc = mInc > 0 ? mInc : i === 0 ? user.monthlyIncome : 0;
    monthlyTrend.push({
      month: m,
      label: formatMonthLabel(m, "short"),
      income: Math.round(effInc),
      expense: Math.round(mExp),
      saved: Math.round(Math.max(effInc - mExp, mSavTx)),
    });
  }

  // Budget alerts
  const budgetAlerts: BudgetWithUsage[] = budgets
    .filter((b) => b.monthlyLimit > 0)
    .map((b) => {
      const spent = Math.round(catMap.get(b.category) ?? 0);
      const pct = Math.round((spent / b.monthlyLimit) * 100);
      return {
        ...b,
        spent,
        pct,
        bucket: CATEGORY_BUCKET_MAP[b.category] ?? "want",
      };
    })
    .sort((a, b) => b.pct - a.pct);

  // Top insight from coach
  const coach = buildCoachAnalysis({
    month,
    user,
    currentTx,
    previousTx,
    budgets,
    goals,
  });

  return {
    month,
    user,
    income: Math.round(income),
    expense: Math.round(expense),
    needSpend: Math.round(needSpend),
    wantSpend: Math.round(wantSpend),
    explicitSavings: Math.round(explicitSavings),
    netSaved: Math.round(netSaved),
    savingsRate,
    dailySafeToSpend,
    daysLeftInMonth,
    categoryBreakdown,
    monthlyTrend,
    recentTransactions: currentTx.slice(0, 7),
    budgetAlerts: budgetAlerts.slice(0, 4),
    topInsight: coach.insights[0] ?? null,
    goalCount: goals.length,
    totalGoalSaved: Math.round(goals.reduce((s, g) => s + g.currentAmount, 0)),
    totalGoalTarget: Math.round(goals.reduce((s, g) => s + g.targetAmount, 0)),
    pendingCount,
  };
}

export async function getCoachData(user: UserProfile, month: string): Promise<CoachData> {
  const { start, end } = getMonthRange(month);
  const prevMonth = shiftMonth(month, -1);
  const { start: prevStart, end: prevEnd } = getMonthRange(prevMonth);

  const [currentTx, previousTx, budgets, goals] = await Promise.all([
    getUserTransactionsForRange(user.id, start, end),
    getUserTransactionsForRange(user.id, prevStart, prevEnd),
    getUserBudgets(user.id),
    getUserGoals(user.id),
  ]);

  return buildCoachAnalysis({
    month,
    user,
    currentTx,
    previousTx,
    budgets,
    goals,
  });
}

export async function getChallengeData(userId: string): Promise<ChallengeData> {
  await ensureSchema();
  const sql = getSql();

  const [profileRows, slotRows] = await Promise.all([
    sql`
      SELECT target_amount, step_amount, total_slots, bank_name, account_label, account_last4,
             upi_id, auto_pay_enabled, auto_pay_frequency, auto_pay_amount, auto_pay_day,
             log_to_transactions, started_at
      FROM challenge_profiles
      WHERE user_id = ${userId}
      LIMIT 1
    `,
    sql`
      SELECT slot_number, amount, paid_at, tx_id
      FROM challenge_slots
      WHERE user_id = ${userId}
      ORDER BY slot_number ASC
    `,
  ]);

  const p = profileRows[0] as Record<string, unknown> | undefined;
  const profile: ChallengeProfile = p
    ? {
        targetAmount: Number(p.target_amount ?? 101000),
        stepAmount: Number(p.step_amount ?? 20),
        totalSlots: Number(p.total_slots ?? 100),
        bankName: String(p.bank_name || ""),
        accountLabel: String(p.account_label || ""),
        accountLast4: String(p.account_last4 || ""),
        upiId: String(p.upi_id || ""),
        autoPayEnabled: Boolean(p.auto_pay_enabled),
        autoPayFrequency: (String(p.auto_pay_frequency || "weekly") as AutoPayFrequency),
        autoPayAmount: Number(p.auto_pay_amount ?? 1010),
        autoPayDay: Number(p.auto_pay_day ?? 1),
        logToTransactions: p.log_to_transactions !== false,
        startedAt: normalizeDateString(p.started_at),
      }
    : {
        targetAmount: 101000,
        stepAmount: 20,
        totalSlots: 100,
        bankName: "",
        accountLabel: "",
        accountLast4: "",
        upiId: "",
        autoPayEnabled: false,
        autoPayFrequency: "weekly",
        autoPayAmount: 1010,
        autoPayDay: 1,
        logToTransactions: true,
        startedAt: normalizeDateString(new Date()),
      };

  const paidSlots: ChallengeSlotPaid[] = slotRows.map((r) => {
    const row = r as Record<string, unknown>;
    return {
      slotNumber: Number(row.slot_number),
      amount: Number(row.amount),
      paidAt: String(row.paid_at),
      txId: row.tx_id ? String(row.tx_id) : null,
    };
  });

  const paidSet = new Set(paidSlots.map((s) => s.slotNumber));
  const totalSaved = paidSlots.reduce((sum, s) => sum + s.amount, 0);
  const remainingAmount = Math.max(0, profile.targetAmount - totalSaved);
  let last10Remaining = 0;
  for (let i = 91; i <= 100; i++) {
    if (!paidSet.has(i)) last10Remaining += i * profile.stepAmount;
  }

  return {
    profile,
    paidSlots,
    totalSaved: Math.round(totalSaved),
    remainingAmount: Math.round(remainingAmount),
    slotsDone: paidSlots.length,
    slotsRemaining: Math.max(0, profile.totalSlots - paidSlots.length),
    last10Remaining: Math.round(last10Remaining),
  };
}
