import crypto from "crypto";
import { CATEGORY_BUCKET_MAP } from "./constants";
import { getTodayISO } from "./format";
import type { BucketType, TransactionType } from "./types";

export interface ParsedSmsResult {
  isBankTransaction: boolean;
  reason?: string;
  sender?: string;
  type?: TransactionType;
  bucket?: BucketType;
  amount?: number;
  merchant?: string;
  category?: string;
  txDate?: string; // YYYY-MM-DD
  accountLast4?: string;
  paymentMode?: string;
  confidence?: "high" | "medium" | "low";
  smsHash?: string;
}

const KNOWN_BANK_KEYWORDS = [
  "HDFC",
  "ICICI",
  "SBI",
  "AXIS",
  "KOTAK",
  "PNB",
  "BOB",
  "BARODA",
  "CANARA",
  "CANBNK",
  "IDFC",
  "INDUS",
  "YESB",
  "YESBNK",
  "FEDERAL",
  "FEDBNK",
  "UNION",
  "UBOI",
  "BOI",
  "IOB",
  "CBI",
  "IDBI",
  "RBL",
  "SCBL",
  "HSBC",
  "CITI",
  "AMEX",
  "PAYTM",
  "PHONEPE",
  "GPAY",
  "AMAZON",
  "SLICE",
  "FI",
  "JUPITER",
  "AU",
  "AUBANK",
  "BANDHN",
  "DCB",
  "KVB",
  "TMB",
  "CUB",
  "SIB",
  "CSB",
  "UCO",
  "INDIAN",
  "INDBNK",
  "CENTBK",
  "AIRBNK",
  "JIOPAY",
];

// Typical TRAI DLT Indian bank SMS headers: e.g. AD-HDFCBK-S, VM-SBIINB, AX-AXISBK-T, HDFCBK
const INDIAN_HEADER_RE = /^(?:[A-Z]{2}-)?([A-Z0-9]{4,10})(?:-[SPGT])?$/i;

export function isLikelyIndianBankSender(sender?: string | null): boolean {
  if (!sender || !sender.trim()) return true; // Sender is optional; fall back to SMS body rules
  const cleaned = sender.trim().toUpperCase();
  // Pure personal mobile numbers (10-12 digits) are never bank alerts
  if (/^\+?\d{10,13}$/.test(cleaned.replace(/\s|-/g, ""))) return false;

  const headerMatch = INDIAN_HEADER_RE.exec(cleaned);
  const core = headerMatch ? headerMatch[1] : cleaned;

  if (KNOWN_BANK_KEYWORDS.some((kw) => core.includes(kw))) return true;
  // Common banking suffixes in Indian TRAI sender IDs
  if (/(?:BK|BNK|INB|UPI|CRD|CARD|PAY|BANK|FIN|MSG|TXN)$/i.test(core)) return true;

  return false;
}

const IGNORE_PATTERNS = [
  /\botp\b/i,
  /\bone[\s-]?time[\s-]?password\b/i,
  /\bverification code\b/i,
  /\bdo not share\b.*\b(?:otp|pin|code|cvv)\b/i,
  /\b(?:failed|declined|unsuccessful|rejected)\b/i,
  /\bpayment\s+(?:is\s+)?due\b/i,
  /\breminder\b/i,
  /\bpre[\s-]?approved\b/i,
  /\bloan\s+offer\b/i,
  /\bapply\s+now\b/i,
];

const EXPENSE_RE =
  /\b(?:debited|spent|sent|paid|withdrawn|purchase|purchased|deducted|charged|transferred\s+to|auto[\s-]?debit(?:ed)?|dr\.?)\b/i;

const INCOME_RE =
  /\b(?:credited|received|deposited|refund(?:ed)?|cashback|reversed|cr\.?)\b/i;

const AMOUNT_RE = /(?:Rs\.?|INR|₹)\s*([\d,]+(?:\.\d{1,2})?)/i;

const ACCOUNT_RE =
  /(?:A\/c|Acct\.?|Account|Card|card\s+ending|ending(?:\s+with)?|no\.?)\s*[:\-]?\s*[xX*#]*(\d{4})\b/i;

const FALLBACK_MASKED_ACCOUNT_RE = /[xX*]{2,}(\d{4})\b/;

const MONTHS: Record<string, string> = {
  jan: "01",
  feb: "02",
  mar: "03",
  apr: "04",
  may: "05",
  jun: "06",
  jul: "07",
  aug: "08",
  sep: "09",
  sept: "09",
  oct: "10",
  nov: "11",
  dec: "12",
};

function stripBalanceTail(text: string): string {
  // Prevent matching available balance amount/details instead of transaction amount
  return text.replace(
    /\b(?:avl\.?|avail(?:able)?\.?|bal(?:ance)?\.?|clear\s+bal|a\/c\s+bal|updated\s+bal|curr(?:ent)?\.?\s+bal|limit|outstanding)\b.*$/i,
    ""
  );
}

function parseIndianDate(text: string): string {
  // DD-MM-YYYY or DD/MM/YY or DD-MM-YY
  const numeric = /\b(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{2,4})\b/.exec(text);
  if (numeric) {
    const day = Number(numeric[1]);
    const month = Number(numeric[2]);
    let year = Number(numeric[3]);
    if (year < 100) year += 2000;
    if (day >= 1 && day <= 31 && month >= 1 && month <= 12 && year >= 2020 && year <= 2035) {
      return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
    }
  }

  // DD-MMM-YY or DD MMM YYYY (e.g. 20-Dec-26, 20 Dec 2026)
  const named = /\b(\d{1,2})[\s\-\/]([A-Za-z]{3,4})[\s\-\/](\d{2,4})\b/.exec(text);
  if (named) {
    const day = Number(named[1]);
    const mStr = MONTHS[named[2].toLowerCase()];
    let year = Number(named[3]);
    if (year < 100) year += 2000;
    if (mStr && day >= 1 && day <= 31 && year >= 2020 && year <= 2035) {
      return `${year}-${mStr}-${String(day).padStart(2, "0")}`;
    }
  }

  return getTodayISO();
}

function detectPaymentMode(text: string): string {
  if (/\bupi\b|\bvpa\b|@[a-z]{2,}/i.test(text)) return "UPI";
  if (/\bcredit\s*card\b|\bcc\b/i.test(text)) return "Credit Card";
  if (/\bdebit\s*card\b|\bdc\b|\bpos\b/i.test(text)) return "Debit Card";
  if (/\batm\b|\bcash\s+withdraw/i.test(text)) return "Cash";
  if (/\bimps\b|\bneft\b|\brtgs\b|\bnach\b/i.test(text)) return "Bank Transfer";
  if (/\bwallet\b|\bpaytm\b|\bamazon\s*pay\b/i.test(text)) return "Wallet";
  return "UPI";
}

function humanizeMerchant(raw: string): string {
  let clean = raw.trim();
  // Remove leading punctuation / articles
  clean = clean.replace(/^[:\-;,\s]+/, "");
  // If UPI ID like swiggy.order@icici -> Swiggy Order
  if (clean.includes("@")) {
    const handle = clean.split("@")[0] ?? clean;
    clean = handle.replace(/[._\-]+/g, " ");
  }
  // Cut trailing reference/noise phrases
  clean = clean.split(
    /\s+(?:on|ref(?:no\.?)?|upi(?:\s+ref)?|txn|utr|avl|avail|bal|not\s+you|if\s+not|call|sms|block|via|from|using|thru)\b/i
  )[0] ?? clean;
  clean = clean.replace(/[\.\,\;\:\-\s\(\)]+$/, "").replace(/\s{2,}/g, " ").trim();

  if (!clean || clean.length < 2) return "";
  if (clean.length > 60) clean = clean.slice(0, 60).trim();

  // Title-case if ALL CAPS or all lowercase
  if (clean === clean.toUpperCase() || clean === clean.toLowerCase()) {
    clean = clean
      .toLowerCase()
      .replace(/\b[a-z]/g, (ch) => ch.toUpperCase());
  }
  return clean;
}

function extractMerchant(text: string, type: TransactionType): string {
  const withoutBal = stripBalanceTail(text);

  const patterns: RegExp[] =
    type === "income"
      ? [
          /\b(?:from|by|via)\s+([A-Za-z0-9@._\-&' ]{2,55}?)(?=\s+(?:on|ref|upi|utr|avl|bal|to\s+a\/c|in\s+a\/c|towards|if\s+not|call)\b|[.,;\n]|$)/i,
          /\bVPA\s+([A-Za-z0-9@._\-]+)/i,
          /\binfo[:\-]?\s*([A-Za-z0-9@._\-&' ]{2,50}?)(?=[.,;\n]|$)/i,
        ]
      : [
          /\bVPA\s+([A-Za-z0-9@._\-]+)/i,
          /\bto\s+VPA\s+([A-Za-z0-9@._\-]+)/i,
          /\b(?:at|to|towards)\s+([A-Za-z0-9@._\-&' ]{2,55}?)(?=\s+(?:on|ref|upi|utr|avl|bal|not\s+you|if\s+not|call|via|using|from)\b|[.,;\n]|$)/i,
          /\binfo[:\-]?\s*([A-Za-z0-9@._\-&' ]{2,50}?)(?=[.,;\n]|$)/i,
          /\bpaid\s+(?:for\s+)?([A-Za-z0-9@._\-&' ]{2,45}?)(?=\s+(?:on|ref|avl|bal)\b|[.,;\n]|$)/i,
        ];

  for (const re of patterns) {
    const match = re.exec(withoutBal);
    if (match?.[1]) {
      const candidate = match[1].trim();
      // Skip generic account references like "your A/c", "account", "XX1234"
      if (/^(?:your|a\/c|acct|account|rs\.?|inr|\d+|xx\d+|\*\*\d+|upi|ref)\b/i.test(candidate)) {
        continue;
      }
      const nice = humanizeMerchant(candidate);
      if (nice) return nice;
    }
  }

  return type === "income" ? "Bank Credit" : "Bank Debit";
}

function guessCategory(merchant: string, fullText: string, type: TransactionType): string {
  const hay = `${merchant} ${fullText}`.toLowerCase();

  if (type === "income") {
    if (/salary|payroll|stipend/.test(hay)) return "Salary";
    if (/refund|cashback|reversal|reversed/.test(hay)) return "Cashback / Refund";
    if (/interest|dividend/.test(hay)) return "Interest / Dividend";
    if (/freelance|upwork|fiverr/.test(hay)) return "Freelance / Side Income";
    return "Other Income";
  }

  if (/swiggy|zomato|eatsure|dominos|pizza|mcdonald|kfc|burger|starbucks|cafe|coffee|tea|restaurant|biryani|bakery|food|dine|barbeque/.test(hay)) {
    return "Dining & Delivery";
  }
  if (/blinkit|zepto|instamart|bigbasket|dmart|reliance\s*smart|jiomart|grocery|groceries|supermarket|more\s+mega|kirana|milk|dairy/.test(hay)) {
    return "Groceries";
  }
  if (/uber|ola|rapido|metro|irctc|redbus|indigo|air\s*india|vistara|petrol|diesel|fuel|hpcl|bpcl|iocl|indian\s*oil|shell|fastag|toll|parking|auto|cab/.test(hay)) {
    return "Transport & Fuel";
  }
  if (/netflix|spotify|hotstar|jio\s*cinema|prime\s*video|youtube|apple\.com|icloud|google\s*one|chatgpt|openai|adobe|subscription|sonyliv|zee5/.test(hay)) {
    return "Subscriptions";
  }
  if (/amazon|flipkart|myntra|ajio|meesho|nykaa|decathlon|ikea|croma|reliance\s*digital|zudio|westside|shopping|mall|store/.test(hay)) {
    return "Shopping";
  }
  if (/airtel|jio|vi\b|vodafone|bsnl|electricity|bescom|tneb|msedcl|tata\s*power|adani\s*elec|gas|igl|piped|water|broadband|act\s*fibernet|recharge|bill/.test(hay)) {
    return "Bills & Utilities";
  }
  if (/apollo|pharmeasy|1mg|medplus|hospital|clinic|doctor|pharmacy|medical|health|lab|diagnostic|dentist/.test(hay)) {
    return "Health & Medical";
  }
  if (/rent|landlord|nobroker|brokerage|maintenance|society/.test(hay)) {
    return "Rent & Housing";
  }
  if (/emi|loan|bajaj\s*fin|repayment/.test(hay)) {
    return "EMI & Loan";
  }
  if (/lic\b|insurance|policybazaar|star\s*health|acko/.test(hay)) {
    return "Insurance";
  }
  if (/sip|mutual\s*fund|zerodha|groww|upstox|kuvera|coin|nippon|sbi\s*mf|hdfc\s*mf/.test(hay)) {
    return "SIP / Mutual Fund";
  }
  if (/bookmyshow|pvr|inox|movie|cinema|gaming|steam|playstation/.test(hay)) {
    return "Entertainment";
  }
  if (/udemy|coursera|school|college|tuition|fees|exam|university/.test(hay)) {
    return "Education";
  }
  if (/salon|spa|barber|grooming|cosmetic|parlour/.test(hay)) {
    return "Personal Care";
  }
  if (/hotel|oyo|airbnb|makemytrip|goibibo|cleartrip|trip|flight|holiday/.test(hay)) {
    return "Travel & Leisure";
  }

  return "Other Expense";
}

export function buildSmsHash(userId: string, smsText: string): string {
  const normalized = smsText.trim().replace(/\s+/g, " ").toLowerCase();
  return crypto.createHash("sha256").update(`${userId}:${normalized}`).digest("hex");
}

export function parseBankSms(
  text: string,
  sender?: string | null,
  userIdForHash?: string
): ParsedSmsResult {
  const trimmed = text.trim();
  if (trimmed.length < 10) {
    return { isBankTransaction: false, reason: "SMS text is too short." };
  }

  if (!isLikelyIndianBankSender(sender)) {
    return {
      isBankTransaction: false,
      reason: `Sender "${sender}" does not match Indian bank SMS format.`,
      sender: sender ?? undefined,
    };
  }

  for (const pat of IGNORE_PATTERNS) {
    if (pat.test(trimmed)) {
      return {
        isBankTransaction: false,
        reason: "Ignored non-transaction SMS (OTP, failed txn, reminder, or promo).",
        sender: sender ?? undefined,
      };
    }
  }

  const head = stripBalanceTail(trimmed);

  // Detect transaction type (prefer earliest match when both appear, e.g., "debited... credited to X")
  const expMatch = EXPENSE_RE.exec(head);
  const incMatch = INCOME_RE.exec(head);
  let type: TransactionType | null = null;
  if (expMatch && incMatch) {
    type = expMatch.index <= incMatch.index ? "expense" : "income";
  } else if (expMatch) {
    type = "expense";
  } else if (incMatch) {
    type = "income";
  }

  if (!type) {
    return {
      isBankTransaction: false,
      reason: "Could not find debit/credit keywords (debited, spent, sent, credited, received).",
      sender: sender ?? undefined,
    };
  }

  // Extract amount from stripped head first, fallback to full text if needed
  const amtMatch = AMOUNT_RE.exec(head) ?? AMOUNT_RE.exec(trimmed);
  if (!amtMatch?.[1]) {
    return {
      isBankTransaction: false,
      reason: "Could not extract amount (expected Rs./INR/₹ followed by digits).",
      sender: sender ?? undefined,
    };
  }

  const amount = Number(amtMatch[1].replace(/,/g, ""));
  if (!Number.isFinite(amount) || amount <= 0) {
    return {
      isBankTransaction: false,
      reason: "Extracted amount is invalid.",
      sender: sender ?? undefined,
    };
  }

  const acctMatch = ACCOUNT_RE.exec(head) ?? FALLBACK_MASKED_ACCOUNT_RE.exec(head);
  const accountLast4 = acctMatch?.[1] ?? "";
  const txDate = parseIndianDate(head);
  const paymentMode = detectPaymentMode(head);
  const merchant = extractMerchant(trimmed, type);
  const category = guessCategory(merchant, trimmed, type);
  const bucket: BucketType = type === "income" ? "income" : (CATEGORY_BUCKET_MAP[category] ?? "want");

  const confidence: "high" | "medium" | "low" =
    merchant !== "Bank Debit" && merchant !== "Bank Credit" && accountLast4
      ? "high"
      : merchant !== "Bank Debit" && merchant !== "Bank Credit"
        ? "medium"
        : "low";

  return {
    isBankTransaction: true,
    sender: sender?.trim() || undefined,
    type,
    bucket,
    amount: Math.round(amount * 100) / 100,
    merchant,
    category,
    txDate,
    accountLast4,
    paymentMode,
    confidence,
    smsHash: userIdForHash ? buildSmsHash(userIdForHash, trimmed) : undefined,
  };
}
