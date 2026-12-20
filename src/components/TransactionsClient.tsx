"use client";

import { useState } from "react";
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Download,
  Loader2,
  MessageSquareText,
  Pencil,
  Plus,
  Search,
  Trash2,
} from "lucide-react";
import {
  CATEGORIES,
  CATEGORY_BUCKET_MAP,
  EXPENSE_CATEGORIES,
  INCOME_CATEGORIES,
} from "@/lib/constants";
import { formatMoney, formatMonthLabel, formatShortDate, shiftMonth } from "@/lib/format";
import type { Transaction, UserProfile } from "@/lib/types";
import TransactionModal from "./TransactionModal";

export default function TransactionsClient({
  user,
  initialMonth,
  initialTransactions,
  initialPending,
}: {
  user: UserProfile;
  initialMonth: string;
  initialTransactions: Transaction[];
  initialPending: Transaction[];
}) {
  const [month, setMonth] = useState(initialMonth);
  const [transactions, setTransactions] = useState<Transaction[]>(initialTransactions);
  const [pending, setPending] = useState<Transaction[]>(initialPending);
  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState("all");
  const [bucketFilter, setBucketFilter] = useState("all");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [accountFilter, setAccountFilter] = useState("all");
  const [loading, setLoading] = useState(false);
  const [confirmingId, setConfirmingId] = useState<string | null>(null);
  const [pendingCategories, setPendingCategories] = useState<Record<string, string>>({});
  const [expandedSmsId, setExpandedSmsId] = useState<string | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingTx, setEditingTx] = useState<Transaction | null>(null);

  async function refresh(targetMonth = month) {
    setLoading(true);
    try {
      const res = await fetch(`/api/transactions?month=${encodeURIComponent(targetMonth)}`, {
        cache: "no-store",
      });
      if (res.ok) {
        const data = await res.json();
        setMonth(targetMonth);
        setTransactions(data.transactions);
        if (Array.isArray(data.pendingTransactions)) {
          setPending(data.pendingTransactions);
        }
      }
    } finally {
      setLoading(false);
    }
  }

  async function handleConfirmPending(tx: Transaction) {
    setConfirmingId(tx.id);
    const chosenCategory = pendingCategories[tx.id] ?? tx.category;
    const chosenBucket =
      tx.type === "income" ? "income" : (CATEGORY_BUCKET_MAP[chosenCategory] ?? tx.bucket);
    try {
      const res = await fetch(`/api/transactions/${tx.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          status: "confirmed",
          category: chosenCategory,
          bucket: chosenBucket,
        }),
      });
      if (res.ok) {
        await refresh(month);
      }
    } finally {
      setConfirmingId(null);
    }
  }

  async function handleConfirmAll() {
    setConfirmingId("ALL");
    try {
      for (const tx of pending) {
        const chosenCategory = pendingCategories[tx.id] ?? tx.category;
        const chosenBucket =
          tx.type === "income" ? "income" : (CATEGORY_BUCKET_MAP[chosenCategory] ?? tx.bucket);
        await fetch(`/api/transactions/${tx.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            status: "confirmed",
            category: chosenCategory,
            bucket: chosenBucket,
          }),
        });
      }
      await refresh(month);
    } finally {
      setConfirmingId(null);
    }
  }

  async function handleDelete(id: string, isPending = false) {
    if (!window.confirm(isPending ? "Discard this pending SMS entry?" : "Delete this transaction?")) {
      return;
    }
    const res = await fetch(`/api/transactions/${id}`, { method: "DELETE" });
    if (res.ok) {
      if (isPending) {
        setPending((prev) => prev.filter((t) => t.id !== id));
      } else {
        setTransactions((prev) => prev.filter((t) => t.id !== id));
      }
    }
  }

  const accounts = Array.from(
    new Set(
      [...transactions, ...pending]
        .map((t) => t.accountLast4)
        .filter((a) => Boolean(a))
    )
  ).sort();

  const filtered = transactions.filter((t) => {
    if (typeFilter !== "all" && t.type !== typeFilter) return false;
    if (bucketFilter !== "all" && t.bucket !== bucketFilter) return false;
    if (categoryFilter !== "all" && t.category !== categoryFilter) return false;
    if (accountFilter !== "all" && t.accountLast4 !== accountFilter) return false;
    if (search.trim()) {
      const q = search.toLowerCase();
      return (
        t.title.toLowerCase().includes(q) ||
        t.category.toLowerCase().includes(q) ||
        t.notes.toLowerCase().includes(q) ||
        t.paymentMode.toLowerCase().includes(q) ||
        t.accountLast4.toLowerCase().includes(q)
      );
    }
    return true;
  });

  const sumIncome = filtered.filter((t) => t.type === "income").reduce((s, t) => s + t.amount, 0);
  const sumExpense = filtered
    .filter((t) => t.type === "expense" && t.bucket !== "savings")
    .reduce((s, t) => s + t.amount, 0);
  const sumSavings = filtered
    .filter((t) => t.type === "expense" && t.bucket === "savings")
    .reduce((s, t) => s + t.amount, 0);

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900">Expenses &amp; Income</h1>
          <p className="text-xs sm:text-sm text-slate-500">
            Review auto-detected bank SMS or manage your confirmed entries
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center bg-white border border-slate-200 rounded-xl px-1 py-1">
            <button
              onClick={() => refresh(shiftMonth(month, -1))}
              disabled={loading}
              className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span className="px-2.5 text-xs font-semibold text-slate-700 min-w-[116px] text-center">
              {formatMonthLabel(month)}
            </span>
            <button
              onClick={() => refresh(shiftMonth(month, 1))}
              disabled={loading}
              className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          <a
            href="/api/export"
            className="inline-flex items-center gap-1.5 rounded-xl bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-semibold px-3 py-2.5"
          >
            <Download className="w-3.5 h-3.5" />
            CSV
          </a>

          <button
            onClick={() => {
              setEditingTx(null);
              setModalOpen(true);
            }}
            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold px-4 py-2.5"
          >
            <Plus className="w-4 h-4" />
            Add Entry
          </button>
        </div>
      </div>

      {/* Pending Bank SMS Review Queue */}
      {pending.length > 0 && (
        <div className="bg-amber-50/70 border border-amber-200 rounded-2xl p-4 sm:p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center">
                <MessageSquareText className="w-4 h-4" />
              </div>
              <div>
                <h2 className="text-sm font-bold text-slate-900">
                  Pending Bank SMS ({pending.length})
                </h2>
                <p className="text-[11px] text-amber-900/80">
                  Confirm or adjust category below — pending entries don&apos;t count in budgets
                  until confirmed.
                </p>
              </div>
            </div>
            {pending.length > 1 && (
              <button
                onClick={handleConfirmAll}
                disabled={confirmingId === "ALL"}
                className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-xs font-semibold px-3.5 py-2"
              >
                {confirmingId === "ALL" ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Check className="w-3.5 h-3.5" />
                )}
                Confirm All
              </button>
            )}
          </div>

          <div className="space-y-2.5">
            {pending.map((tx) => {
              const catOptions = tx.type === "income" ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;
              const selectedCat = pendingCategories[tx.id] ?? tx.category;
              const expanded = expandedSmsId === tx.id;
              return (
                <div
                  key={tx.id}
                  className="bg-white border border-amber-200/80 rounded-xl p-3.5 space-y-2.5 shadow-sm"
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-bold text-slate-900 truncate">
                          {tx.title}
                        </span>
                        <span className="text-[10px] font-bold uppercase px-1.5 py-0.5 rounded-full bg-amber-100 text-amber-800">
                          Pending
                        </span>
                        {tx.accountLast4 && (
                          <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded-full bg-slate-100 text-slate-700">
                            •••• {tx.accountLast4}
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-slate-500 mt-0.5">
                        {formatShortDate(tx.txDate)} • {tx.paymentMode}
                        {tx.rawSms && (
                          <>
                            {" • "}
                            <button
                              type="button"
                              onClick={() => setExpandedSmsId(expanded ? null : tx.id)}
                              className="text-emerald-600 hover:underline font-medium"
                            >
                              {expanded ? "Hide SMS" : "View SMS"}
                            </button>
                          </>
                        )}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <span
                        className={`text-sm font-bold mr-1 ${
                          tx.type === "income" ? "text-emerald-600" : "text-rose-600"
                        }`}
                      >
                        {tx.type === "income" ? "+" : "-"}
                        {formatMoney(tx.amount, user.currency)}
                      </span>
                      <select
                        value={selectedCat}
                        onChange={(e) =>
                          setPendingCategories((prev) => ({ ...prev, [tx.id]: e.target.value }))
                        }
                        className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs bg-slate-50 font-medium outline-none focus:border-emerald-500"
                      >
                        {catOptions.map((c) => (
                          <option key={c.name} value={c.name}>
                            {c.name}
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        onClick={() => handleConfirmPending(tx)}
                        disabled={confirmingId === tx.id}
                        className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-xs font-semibold px-3 py-1.5"
                      >
                        {confirmingId === tx.id ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <Check className="w-3.5 h-3.5" />
                        )}
                        Confirm
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setEditingTx(tx);
                          setModalOpen(true);
                        }}
                        className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 hover:text-emerald-600"
                        title="Edit details"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(tx.id, true)}
                        className="p-1.5 rounded-lg text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                        title="Discard"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  {expanded && tx.rawSms && (
                    <p className="text-[11px] font-mono bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-slate-600 leading-relaxed">
                      {tx.rawSms}
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Summary Strip */}
      <div className="grid grid-cols-3 gap-3">
        <div className="bg-white border border-slate-200 rounded-2xl p-3.5 shadow-card">
          <p className="text-[11px] font-medium text-slate-500">Filtered Income</p>
          <p className="text-sm sm:text-lg font-bold text-emerald-600 mt-0.5">
            {formatMoney(sumIncome, user.currency)}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-2xl p-3.5 shadow-card">
          <p className="text-[11px] font-medium text-slate-500">Living Spend</p>
          <p className="text-sm sm:text-lg font-bold text-rose-600 mt-0.5">
            {formatMoney(sumExpense, user.currency)}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-2xl p-3.5 shadow-card">
          <p className="text-[11px] font-medium text-slate-500">Saved / Invested</p>
          <p className="text-sm sm:text-lg font-bold text-sky-600 mt-0.5">
            {formatMoney(sumSavings, user.currency)}
          </p>
        </div>
      </div>

      {/* Filter Bar */}
      <div
        className={`bg-white border border-slate-200 rounded-2xl p-4 shadow-card grid grid-cols-1 sm:grid-cols-2 ${
          accounts.length > 0 ? "lg:grid-cols-5" : "lg:grid-cols-4"
        } gap-3`}
      >
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search title, UPI, account..."
            className="w-full rounded-xl border border-slate-200 pl-9 pr-3 py-2 text-xs outline-none focus:border-emerald-500"
          />
        </div>
        <select
          value={typeFilter}
          onChange={(e) => setTypeFilter(e.target.value)}
          className="rounded-xl border border-slate-200 px-3 py-2 text-xs bg-white outline-none"
        >
          <option value="all">All Types</option>
          <option value="expense">Expense</option>
          <option value="income">Income</option>
        </select>
        <select
          value={bucketFilter}
          onChange={(e) => setBucketFilter(e.target.value)}
          className="rounded-xl border border-slate-200 px-3 py-2 text-xs bg-white outline-none"
        >
          <option value="all">All Buckets</option>
          <option value="need">Need</option>
          <option value="want">Want</option>
          <option value="savings">Savings</option>
          <option value="income">Income</option>
        </select>
        <select
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          className="rounded-xl border border-slate-200 px-3 py-2 text-xs bg-white outline-none"
        >
          <option value="all">All Categories</option>
          {CATEGORIES.map((c) => (
            <option key={c.name} value={c.name}>
              {c.name}
            </option>
          ))}
        </select>
        {accounts.length > 0 && (
          <select
            value={accountFilter}
            onChange={(e) => setAccountFilter(e.target.value)}
            className="rounded-xl border border-slate-200 px-3 py-2 text-xs bg-white outline-none"
          >
            <option value="all">All Accounts</option>
            {accounts.map((acc) => (
              <option key={acc} value={acc}>
                A/c •••• {acc}
              </option>
            ))}
          </select>
        )}
      </div>

      {/* Confirmed Transactions List */}
      <div className="bg-white border border-slate-200 rounded-2xl shadow-card overflow-hidden">
        {filtered.length === 0 ? (
          <div className="py-12 text-center px-4">
            <p className="text-sm text-slate-500">
              No confirmed transactions found for this month.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead className="hidden md:table-header-group bg-slate-50 border-b border-slate-100 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-5 py-3">Date</th>
                  <th className="px-5 py-3">Title</th>
                  <th className="px-5 py-3">Category</th>
                  <th className="px-5 py-3">Bucket</th>
                  <th className="px-5 py-3">Mode</th>
                  <th className="px-5 py-3 text-right">Amount</th>
                  <th className="px-5 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filtered.map((tx) => (
                  <tr key={tx.id} className="hover:bg-slate-50/70 transition">
                    <td className="hidden md:table-cell px-5 py-3.5 text-xs text-slate-500 whitespace-nowrap">
                      {formatShortDate(tx.txDate)}
                    </td>
                    <td className="px-4 md:px-5 py-3.5">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <p className="font-semibold text-slate-900">{tx.title}</p>
                        {tx.source === "sms" && (
                          <span className="text-[9px] font-bold uppercase px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700">
                            SMS
                          </span>
                        )}
                        {tx.accountLast4 && (
                          <span className="text-[10px] font-medium px-1.5 py-0.5 rounded bg-slate-100 text-slate-600">
                            •••• {tx.accountLast4}
                          </span>
                        )}
                      </div>
                      <p className="md:hidden text-xs text-slate-500 mt-0.5">
                        {tx.category} • {tx.paymentMode} • {formatShortDate(tx.txDate)}
                      </p>
                      {tx.notes && (
                        <p className="text-[11px] text-slate-400 truncate max-w-xs">{tx.notes}</p>
                      )}
                    </td>
                    <td className="hidden md:table-cell px-5 py-3.5 text-xs text-slate-700">
                      {tx.category}
                    </td>
                    <td className="hidden md:table-cell px-5 py-3.5">
                      <span
                        className={`inline-flex px-2 py-0.5 rounded-full text-[10px] font-semibold uppercase ${
                          tx.bucket === "need"
                            ? "bg-teal-50 text-teal-700"
                            : tx.bucket === "want"
                              ? "bg-orange-50 text-orange-700"
                              : tx.bucket === "savings"
                                ? "bg-sky-50 text-sky-700"
                                : "bg-emerald-50 text-emerald-700"
                        }`}
                      >
                        {tx.bucket}
                      </span>
                    </td>
                    <td className="hidden md:table-cell px-5 py-3.5 text-xs text-slate-500">
                      {tx.paymentMode}
                    </td>
                    <td className="px-4 md:px-5 py-3.5 text-right whitespace-nowrap font-bold">
                      <span
                        className={
                          tx.type === "income"
                            ? "text-emerald-600"
                            : tx.bucket === "savings"
                              ? "text-sky-600"
                              : "text-slate-900"
                        }
                      >
                        {tx.type === "income" ? "+" : "-"}
                        {formatMoney(tx.amount, user.currency)}
                      </span>
                    </td>
                    <td className="px-3 md:px-5 py-3.5 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        <button
                          onClick={() => {
                            setEditingTx(tx);
                            setModalOpen(true);
                          }}
                          className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 hover:text-emerald-600"
                          title="Edit"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => handleDelete(tx.id)}
                          className="p-1.5 rounded-lg text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                          title="Delete"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <TransactionModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        onSaved={() => refresh(month)}
        currency={user.currency}
        initialTx={editingTx}
      />
    </div>
  );
}
