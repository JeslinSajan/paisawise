export type CurrencyCode = "INR" | "USD" | "EUR" | "GBP";
export type TransactionType = "income" | "expense";
export type BucketType = "income" | "need" | "want" | "savings";
export type GoalPriority = "high" | "medium" | "low";
export type TransactionStatus = "pending" | "confirmed";
export type TransactionSource = "manual" | "sms";

export interface UserProfile {
  id: string;
  name: string;
  email: string;
  currency: CurrencyCode;
  monthlyIncome: number;
  needsPct: number;
  wantsPct: number;
  savingsPct: number;
}

export interface Transaction {
  id: string;
  type: TransactionType;
  bucket: BucketType;
  category: string;
  title: string;
  amount: number;
  paymentMode: string;
  txDate: string; // YYYY-MM-DD
  notes: string;
  isRecurring: boolean;
  status: TransactionStatus;
  accountLast4: string;
  source: TransactionSource;
  rawSms: string;
  createdAt: string;
}

export interface IngestTokenInfo {
  hasToken: boolean;
  prefix: string | null;
  lastUsedAt: string | null;
  createdAt: string | null;
}

export interface Budget {
  id: string;
  category: string;
  monthlyLimit: number;
}

export interface BudgetWithUsage extends Budget {
  spent: number;
  pct: number;
  bucket: BucketType;
}

export interface Goal {
  id: string;
  name: string;
  targetAmount: number;
  currentAmount: number;
  targetDate: string | null;
  priority: GoalPriority;
}

export interface MonthlyPoint {
  month: string; // YYYY-MM
  label: string; // e.g. Oct
  income: number;
  expense: number;
  saved: number;
}

export interface CategorySlice {
  category: string;
  amount: number;
  bucket: BucketType;
  color: string;
}

export interface DashboardData {
  month: string;
  user: UserProfile;
  income: number;
  expense: number;
  needSpend: number;
  wantSpend: number;
  explicitSavings: number;
  netSaved: number;
  savingsRate: number;
  dailySafeToSpend: number;
  daysLeftInMonth: number;
  categoryBreakdown: CategorySlice[];
  monthlyTrend: MonthlyPoint[];
  recentTransactions: Transaction[];
  budgetAlerts: BudgetWithUsage[];
  topInsight: CoachInsight | null;
  goalCount: number;
  totalGoalSaved: number;
  totalGoalTarget: number;
  pendingCount: number;
}

export type InsightSeverity = "critical" | "warning" | "positive" | "tip";

export interface CoachInsight {
  id: string;
  severity: InsightSeverity;
  title: string;
  description: string;
  action: string;
  impactMonthly: number;
  category?: string;
}

export interface SavingsMethod {
  id: string;
  name: string;
  badge: string;
  tagline: string;
  howItWorks: string;
  bestFor: string;
  rulePreview: string;
}

export interface CoachData {
  month: string;
  user: UserProfile;
  healthScore: number;
  healthLabel: string;
  scoreBreakdown: {
    label: string;
    score: number;
    max: number;
  }[];
  effectiveIncome: number;
  totalExpense: number;
  needSpend: number;
  wantSpend: number;
  netSaved: number;
  savingsRate: number;
  projectedMonthEndSpend: number;
  payYourselfFirstAmount: number;
  emergencyFundTarget: number;
  emergencyFundSaved: number;
  emergencyFundMonths: number;
  smallLeakTotal: number;
  smallLeakCount: number;
  insights: CoachInsight[];
  topCutCategories: {
    category: string;
    amount: number;
    bucket: BucketType;
    prevAmount: number;
    changePct: number | null;
  }[];
  methods: SavingsMethod[];
}

export type AutoPayFrequency = "daily" | "weekly" | "monthly";

export interface ChallengeProfile {
  targetAmount: number;
  stepAmount: number;
  totalSlots: number;
  bankName: string;
  accountLabel: string;
  accountLast4: string;
  upiId: string;
  autoPayEnabled: boolean;
  autoPayFrequency: AutoPayFrequency;
  autoPayAmount: number;
  autoPayDay: number;
  logToTransactions: boolean;
  startedAt: string;
}

export interface ChallengeSlotPaid {
  slotNumber: number;
  amount: number;
  paidAt: string;
  txId: string | null;
}

export interface ChallengeData {
  profile: ChallengeProfile;
  paidSlots: ChallengeSlotPaid[];
  totalSaved: number;
  remainingAmount: number;
  slotsDone: number;
  slotsRemaining: number;
  last10Remaining: number;
}
