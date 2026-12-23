import { z } from "zod";

export const registerSchema = z.object({
  name: z.string().trim().min(2, "Name must be at least 2 characters").max(60),
  email: z.string().trim().email("Enter a valid email address").max(120),
  password: z.string().min(6, "Password must be at least 6 characters").max(128),
  currency: z.enum(["INR", "USD", "EUR", "GBP"]).default("INR"),
  monthlyIncome: z.coerce.number().finite().min(0).max(100000000).default(0),
});

export const loginSchema = z.object({
  email: z.string().trim().email("Enter a valid email address"),
  password: z.string().min(1, "Enter your password"),
});

export const transactionSchema = z.object({
  type: z.enum(["income", "expense"]),
  bucket: z.enum(["income", "need", "want", "savings"]),
  category: z.string().trim().min(1, "Pick a category").max(60),
  title: z.string().trim().min(1, "Enter a short title").max(100),
  amount: z.coerce.number().finite().positive("Amount must be greater than 0").max(100000000),
  paymentMode: z.string().trim().min(1).max(40).default("UPI"),
  txDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD date format"),
  notes: z.string().trim().max(300).optional().default(""),
  isRecurring: z.boolean().optional().default(false),
  status: z.enum(["pending", "confirmed"]).optional(),
  accountLast4: z.string().trim().max(4).optional().default(""),
});

export const ingestSmsSchema = z.object({
  text: z.string().trim().min(5, "SMS text is required").max(2000),
  sender: z.string().trim().max(40).optional().default(""),
  token: z.string().trim().max(200).optional(),
});

export const budgetUpsertSchema = z.object({
  category: z.string().trim().min(1).max(60),
  monthlyLimit: z.coerce.number().finite().min(0).max(100000000),
});

export const goalCreateSchema = z.object({
  name: z.string().trim().min(2, "Enter a goal name").max(80),
  targetAmount: z.coerce.number().finite().positive("Target must be greater than 0").max(100000000),
  currentAmount: z.coerce.number().finite().min(0).max(100000000).optional().default(0),
  targetDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .nullable()
    .optional()
    .default(null),
  priority: z.enum(["high", "medium", "low"]).optional().default("medium"),
});

export const goalUpdateSchema = z.object({
  name: z.string().trim().min(2).max(80).optional(),
  targetAmount: z.coerce.number().finite().positive().max(100000000).optional(),
  currentAmount: z.coerce.number().finite().min(0).max(100000000).optional(),
  addAmount: z.coerce.number().finite().positive().max(100000000).optional(),
  targetDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional(),
  priority: z.enum(["high", "medium", "low"]).optional(),
});

export const settingsSchema = z
  .object({
    name: z.string().trim().min(2).max(60),
    currency: z.enum(["INR", "USD", "EUR", "GBP"]),
    monthlyIncome: z.coerce.number().finite().min(0).max(100000000),
    needsPct: z.coerce.number().int().min(10).max(80),
    wantsPct: z.coerce.number().int().min(5).max(70),
    savingsPct: z.coerce.number().int().min(5).max(75),
  })
  .refine((d) => d.needsPct + d.wantsPct + d.savingsPct === 100, {
    message: "Needs, Wants, and Savings percentages must add up to 100%.",
    path: ["savingsPct"],
  });

export const challengeSettingsSchema = z.object({
  bankName: z.string().trim().max(80).optional().default(""),
  accountLabel: z.string().trim().max(80).optional().default(""),
  accountLast4: z
    .string()
    .trim()
    .regex(/^$|^\d{4}$/, "Enter exactly 4 digits for account last 4")
    .optional()
    .default(""),
  upiId: z
    .string()
    .trim()
    .max(100)
    .regex(/^$|^[a-zA-Z0-9._\-]+@[a-zA-Z0-9.\-]+$/, "Enter a valid UPI ID (e.g. name@okaxis)")
    .optional()
    .default(""),
  autoPayEnabled: z.boolean().optional().default(false),
  autoPayFrequency: z.enum(["daily", "weekly", "monthly"]).optional().default("weekly"),
  autoPayAmount: z.coerce.number().finite().min(20).max(101000).optional().default(1010),
  autoPayDay: z.coerce.number().int().min(1).max(31).optional().default(1),
  logToTransactions: z.boolean().optional().default(true),
});

export const challengeSlotsActionSchema = z.object({
  action: z.enum(["mark_paid", "unmark"]),
  slots: z.array(z.coerce.number().int().min(1).max(100)).min(1).max(100),
});
