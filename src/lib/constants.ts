import type { BucketType, CurrencyCode, SavingsMethod } from "./types";

export const CURRENCIES: { code: CurrencyCode; symbol: string; label: string; locale: string }[] = [
  { code: "INR", symbol: "₹", label: "Indian Rupee (₹)", locale: "en-IN" },
  { code: "USD", symbol: "$", label: "US Dollar ($)", locale: "en-US" },
  { code: "EUR", symbol: "€", label: "Euro (€)", locale: "de-DE" },
  { code: "GBP", symbol: "£", label: "British Pound (£)", locale: "en-GB" },
];

export interface CategoryMeta {
  name: string;
  defaultBucket: BucketType;
  type: "expense" | "income";
  color: string;
}

export const CATEGORIES: CategoryMeta[] = [
  // Needs
  { name: "Rent & Housing", defaultBucket: "need", type: "expense", color: "#0f766e" },
  { name: "Groceries", defaultBucket: "need", type: "expense", color: "#059669" },
  { name: "Bills & Utilities", defaultBucket: "need", type: "expense", color: "#0284c7" },
  { name: "Transport & Fuel", defaultBucket: "need", type: "expense", color: "#2563eb" },
  { name: "Health & Medical", defaultBucket: "need", type: "expense", color: "#0891b2" },
  { name: "Education", defaultBucket: "need", type: "expense", color: "#4f46e5" },
  { name: "EMI & Loan", defaultBucket: "need", type: "expense", color: "#475569" },
  { name: "Insurance", defaultBucket: "need", type: "expense", color: "#334155" },
  // Wants
  { name: "Dining & Delivery", defaultBucket: "want", type: "expense", color: "#f97316" },
  { name: "Shopping", defaultBucket: "want", type: "expense", color: "#ec4899" },
  { name: "Entertainment", defaultBucket: "want", type: "expense", color: "#8b5cf6" },
  { name: "Subscriptions", defaultBucket: "want", type: "expense", color: "#a855f7" },
  { name: "Travel & Leisure", defaultBucket: "want", type: "expense", color: "#eab308" },
  { name: "Personal Care", defaultBucket: "want", type: "expense", color: "#f43f5e" },
  { name: "Other Expense", defaultBucket: "want", type: "expense", color: "#64748b" },
  // Savings / Investment transfers
  { name: "Emergency Fund", defaultBucket: "savings", type: "expense", color: "#10b981" },
  { name: "SIP / Mutual Fund", defaultBucket: "savings", type: "expense", color: "#16a34a" },
  { name: "RD / FD Savings", defaultBucket: "savings", type: "expense", color: "#14b8a6" },
  { name: "Goal Transfer", defaultBucket: "savings", type: "expense", color: "#22c55e" },
  // Income
  { name: "Salary", defaultBucket: "income", type: "income", color: "#059669" },
  { name: "Freelance / Side Income", defaultBucket: "income", type: "income", color: "#10b981" },
  { name: "Business", defaultBucket: "income", type: "income", color: "#0d9488" },
  { name: "Interest / Dividend", defaultBucket: "income", type: "income", color: "#22c55e" },
  { name: "Cashback / Refund", defaultBucket: "income", type: "income", color: "#84cc16" },
  { name: "Other Income", defaultBucket: "income", type: "income", color: "#14b8a6" },
];

export const EXPENSE_CATEGORIES = CATEGORIES.filter((c) => c.type === "expense");
export const INCOME_CATEGORIES = CATEGORIES.filter((c) => c.type === "income");

export const PAYMENT_MODES = ["UPI", "Debit Card", "Credit Card", "Bank Transfer", "Cash", "Wallet"];

export const CATEGORY_COLOR_MAP: Record<string, string> = Object.fromEntries(
  CATEGORIES.map((c) => [c.name, c.color])
);

export const CATEGORY_BUCKET_MAP: Record<string, BucketType> = Object.fromEntries(
  CATEGORIES.map((c) => [c.name, c.defaultBucket])
);

export const DEFAULT_STARTER_BUDGETS: { category: string; monthlyLimit: number }[] = [
  { category: "Groceries", monthlyLimit: 6000 },
  { category: "Dining & Delivery", monthlyLimit: 3000 },
  { category: "Transport & Fuel", monthlyLimit: 2500 },
  { category: "Bills & Utilities", monthlyLimit: 3000 },
  { category: "Shopping", monthlyLimit: 2500 },
  { category: "Entertainment", monthlyLimit: 1500 },
];

export const SAVINGS_METHODS: SavingsMethod[] = [
  {
    id: "50-30-20",
    name: "50 / 30 / 20 Rule",
    badge: "Most Popular",
    tagline: "Balance today's comfort with tomorrow's security.",
    howItWorks:
      "Divide your monthly take-home income into 50% Needs (rent, groceries, bills, EMIs), 30% Wants (dining, shopping, movies), and 20% Savings & Investments.",
    bestFor: "Salaried beginners who want a stress-free monthly guideline.",
    rulePreview: "50% Needs • 30% Wants • 20% Savings",
  },
  {
    id: "pay-yourself-first",
    name: "Pay Yourself First",
    badge: "Auto-Habit",
    tagline: "Save before you spend, never after.",
    howItWorks:
      "On payday, automatically transfer your savings target (e.g. 20%) into a separate savings account, RD, or SIP. Live comfortably off whatever remains.",
    bestFor: "Anyone who reaches month-end with zero money left to save.",
    rulePreview: "Income − Savings = Spending Budget",
  },
  {
    id: "24-hour-rule",
    name: "24-Hour Cooling Rule",
    badge: "Impulse Killer",
    tagline: "Pause non-essential buys to beat impulse spending.",
    howItWorks:
      "Before buying any 'Want' above a personal limit (e.g., ₹500 or ₹1,000), wait 24 hours. For items over ₹5,000, wait 7 days. Most urges fade.",
    bestFor: "Frequent online shoppers and food-delivery spenders.",
    rulePreview: "Wait 24h before clicking Buy",
  },
  {
    id: "upi-buckets",
    name: "UPI / Digital Envelope Method",
    badge: "Modern Cash",
    tagline: "Separate spending money into hard-capped buckets.",
    howItWorks:
      "Keep one main bank account for salary, bills, and savings, and load only your weekly 'Wants' allowance into a secondary wallet/account used for UPI payments.",
    bestFor: "People who lose track of quick daily UPI scans.",
    rulePreview: "Main Account (Bills/Save) + Wallet (Daily)",
  },
  {
    id: "zero-based",
    name: "Zero-Based Budgeting",
    badge: "Maximum Control",
    tagline: "Give every single rupee a clear job.",
    howItWorks:
      "Assign 100% of your income across bills, groceries, fun, and savings goals until Unassigned Money equals ₹0. No mystery spending disappears.",
    bestFor: "Tight budgets, irregular incomes, or paying off debt fast.",
    rulePreview: "Income − Planned Allocations = 0",
  },
  {
    id: "step-up-challenge",
    name: "Daily ₹50 / Weekly Step-Up",
    badge: "Easy Win",
    tagline: "Build momentum with tiny painless transfers.",
    howItWorks:
      "Start by saving ₹50/day (₹1,500/month) or ₹100 in week 1, adding ₹100 more each week. Pair it with 1–2 'No-Spend Days' every week.",
    bestFor: "Students and first-time savers building a savings streak.",
    rulePreview: "Small daily habit → Big yearly fund",
  },
];
