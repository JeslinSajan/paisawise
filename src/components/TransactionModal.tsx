"use client";

import { useEffect, useState } from "react";
import { Loader2, X } from "lucide-react";
import {
  CATEGORY_BUCKET_MAP,
  EXPENSE_CATEGORIES,
  INCOME_CATEGORIES,
  PAYMENT_MODES,
} from "@/lib/constants";
import { getTodayISO } from "@/lib/format";
import type { BucketType, CurrencyCode, Transaction, TransactionType } from "@/lib/types";

interface TransactionModalProps {
  open: boolean;
  onClose: () => void;
  onSaved: () => void;
  currency: CurrencyCode;
  initialTx?: Transaction | null;
}

export default function TransactionModal({
  open,
  onClose,
  onSaved,
  currency,
  initialTx,
}: TransactionModalProps) {
  const isEditing = Boolean(initialTx);

  const [type, setType] = useState<TransactionType>("expense");
  const [category, setCategory] = useState("Groceries");
  const [bucket, setBucket] = useState<BucketType>("need");
  const [title, setTitle] = useState("");
  const [amount, setAmount] = useState("");
  const [paymentMode, setPaymentMode] = useState("UPI");
  const [txDate, setTxDate] = useState(getTodayISO());
  const [notes, setNotes] = useState("");
  const [isRecurring, setIsRecurring] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!open) return;
    setError("");
    if (initialTx) {
      setType(initialTx.type);
      setCategory(initialTx.category);
      setBucket(initialTx.bucket);
      setTitle(initialTx.title);
      setAmount(String(initialTx.amount));
      setPaymentMode(initialTx.paymentMode);
      setTxDate(initialTx.txDate);
      setNotes(initialTx.notes);
      setIsRecurring(initialTx.isRecurring);
    } else {
      setType("expense");
      setCategory("Groceries");
      setBucket("need");
      setTitle("");
      setAmount("");
      setPaymentMode("UPI");
      setTxDate(getTodayISO());
      setNotes("");
      setIsRecurring(false);
    }
  }, [open, initialTx]);

  if (!open) return null;

  const categoryList = type === "income" ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;

  function handleTypeSwitch(nextType: TransactionType) {
    setType(nextType);
    const list = nextType === "income" ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;
    const first = list[0];
    if (first) {
      setCategory(first.name);
      setBucket(first.defaultBucket);
    }
  }

  function handleCategoryChange(nextCategory: string) {
    setCategory(nextCategory);
    setBucket(CATEGORY_BUCKET_MAP[nextCategory] ?? (type === "income" ? "income" : "want"));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setSaving(true);
    try {
      const payload = {
        type,
        bucket: type === "income" ? "income" : bucket,
        category,
        title: title.trim() || category,
        amount: Number(amount),
        paymentMode,
        txDate,
        notes,
        isRecurring,
      };
      const url = isEditing ? `/api/transactions/${initialTx?.id}` : "/api/transactions";
      const method = isEditing ? "PATCH" : "POST";
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Could not save transaction.");
        return;
      }
      onSaved();
      onClose();
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/40 backdrop-blur-sm p-0 sm:p-4">
      <div className="w-full sm:max-w-lg bg-white rounded-t-3xl sm:rounded-3xl shadow-2xl border border-slate-200 max-h-[92vh] overflow-y-auto">
        <div className="sticky top-0 bg-white flex items-center justify-between px-5 py-4 border-b border-slate-100 rounded-t-3xl">
          <h3 className="text-base font-bold text-slate-900">
            {isEditing ? "Edit transaction" : "Add transaction"}
          </h3>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-600"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          {error && (
            <div className="rounded-xl bg-rose-50 border border-rose-200 px-3 py-2 text-xs font-medium text-rose-700">
              {error}
            </div>
          )}

          {/* Type Toggle */}
          <div className="grid grid-cols-2 bg-slate-100 rounded-xl p-1 gap-1">
            {(["expense", "income"] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => handleTypeSwitch(t)}
                className={`py-2 rounded-lg text-xs font-semibold capitalize transition ${
                  type === t
                    ? t === "expense"
                      ? "bg-white text-rose-600 shadow-sm"
                      : "bg-white text-emerald-600 shadow-sm"
                    : "text-slate-500 hover:text-slate-800"
                }`}
              >
                {t}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Amount ({currency})
              </label>
              <input
                type="number"
                required
                min="0.01"
                step="any"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="0"
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm font-semibold outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Date</label>
              <input
                type="date"
                required
                value={txDate}
                onChange={(e) => setTxDate(e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Title / description
            </label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={type === "expense" ? "e.g. Swiggy dinner, Metro pass" : "e.g. Monthly salary"}
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Category</label>
              <select
                value={category}
                onChange={(e) => handleCategoryChange(e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm bg-white outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100"
              >
                {categoryList.map((c) => (
                  <option key={c.name} value={c.name}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Payment mode</label>
              <select
                value={paymentMode}
                onChange={(e) => setPaymentMode(e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm bg-white outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100"
              >
                {PAYMENT_MODES.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {type === "expense" && (
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                50/30/20 Bucket
              </label>
              <div className="grid grid-cols-3 gap-2">
                {[
                  { id: "need", label: "Need", hint: "Essential" },
                  { id: "want", label: "Want", hint: "Lifestyle" },
                  { id: "savings", label: "Savings", hint: "Goal / SIP" },
                ].map((b) => (
                  <button
                    key={b.id}
                    type="button"
                    onClick={() => setBucket(b.id as BucketType)}
                    className={`rounded-xl border py-2 px-2 text-center transition ${
                      bucket === b.id
                        ? "border-emerald-500 bg-emerald-50 text-emerald-700"
                        : "border-slate-200 text-slate-600 hover:bg-slate-50"
                    }`}
                  >
                    <div className="text-xs font-semibold">{b.label}</div>
                    <div className="text-[10px] opacity-75">{b.hint}</div>
                  </button>
                ))}
              </div>
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Notes (optional)
            </label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Add any extra note"
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100"
            />
          </div>

          <label className="flex items-center gap-2 text-xs text-slate-600 cursor-pointer">
            <input
              type="checkbox"
              checked={isRecurring}
              onChange={(e) => setIsRecurring(e.target.checked)}
              className="rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
            />
            Recurring monthly expense / income (rent, SIP, salary, OTT)
          </label>

          <button
            type="submit"
            disabled={saving}
            className="w-full flex items-center justify-center gap-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white font-semibold py-2.5 text-sm transition"
          >
            {saving && <Loader2 className="w-4 h-4 animate-spin" />}
            {isEditing ? "Update transaction" : "Save transaction"}
          </button>
        </form>
      </div>
    </div>
  );
}
