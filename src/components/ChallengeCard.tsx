"use client";

import { useMemo, useState } from "react";
import {
  Building2,
  CalendarClock,
  Check,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  Loader2,
  ShieldCheck,
  Sparkles,
  Trophy,
  Wand2,
} from "lucide-react";
import { formatMoney } from "@/lib/format";
import type { AutoPayFrequency, ChallengeData, CurrencyCode } from "@/lib/types";

type SlotFilter = "all" | "remaining" | "paid" | "hardest";

function pickBestSlotsGreedy(cash: number, unpaidSlots: number[], step: number): number[] {
  let left = Math.floor(cash);
  const picked: number[] = [];
  // Largest-first so big end-of-challenge slots get cleared early
  const desc = [...unpaidSlots].sort((a, b) => b - a);
  for (const s of desc) {
    const cost = s * step;
    if (cost <= left) {
      picked.push(s);
      left -= cost;
    }
    if (left < step) break;
  }
  return picked.sort((a, b) => a - b);
}

export default function ChallengeCard({
  initialData,
  currency,
}: {
  initialData: ChallengeData;
  currency: CurrencyCode;
}) {
  const [data, setData] = useState<ChallengeData>(initialData);
  const [filter, setFilter] = useState<SlotFilter>("all");
  const [selected, setSelected] = useState<number[]>([]);
  const [cashInput, setCashInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [showSettings, setShowSettings] = useState(
    !initialData.profile.bankName && !initialData.profile.upiId
  );

  // Account & auto-pay form state
  const [bankName, setBankName] = useState(initialData.profile.bankName);
  const [accountLabel, setAccountLabel] = useState(initialData.profile.accountLabel);
  const [accountLast4, setAccountLast4] = useState(initialData.profile.accountLast4);
  const [upiId, setUpiId] = useState(initialData.profile.upiId);
  const [autoPayEnabled, setAutoPayEnabled] = useState(initialData.profile.autoPayEnabled);
  const [autoPayFrequency, setAutoPayFrequency] = useState<AutoPayFrequency>(
    initialData.profile.autoPayFrequency
  );
  const [autoPayAmount, setAutoPayAmount] = useState(String(initialData.profile.autoPayAmount || 1010));
  const [autoPayDay, setAutoPayDay] = useState(String(initialData.profile.autoPayDay || 1));
  const [logToTransactions, setLogToTransactions] = useState(initialData.profile.logToTransactions);
  const [savingSettings, setSavingSettings] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  const step = data.profile.stepAmount || 20;
  const totalSlots = data.profile.totalSlots || 100;
  const paidSet = useMemo(() => new Set(data.paidSlots.map((s) => s.slotNumber)), [data.paidSlots]);

  const allSlots = useMemo(
    () => Array.from({ length: totalSlots }, (_, idx) => idx + 1),
    [totalSlots]
  );

  const unpaidSlots = useMemo(
    () => allSlots.filter((n) => !paidSet.has(n)),
    [allSlots, paidSet]
  );

  const visibleSlots = useMemo(() => {
    if (filter === "remaining") return unpaidSlots;
    if (filter === "paid") return allSlots.filter((n) => paidSet.has(n));
    if (filter === "hardest") return allSlots.filter((n) => n >= 91);
    return allSlots;
  }, [filter, allSlots, unpaidSlots, paidSet]);

  const selectedTotal = selected.reduce((sum, n) => sum + n * step, 0);
  const progressPct = Math.min(100, Math.round((data.totalSaved / data.profile.targetAmount) * 100));

  const upiHref =
    data.profile.upiId && selectedTotal > 0
      ? `upi://pay?pa=${encodeURIComponent(data.profile.upiId)}&pn=${encodeURIComponent(
          data.profile.accountLabel || data.profile.bankName || "PaisaWise Savings"
        )}&am=${selectedTotal}&cu=INR&tn=${encodeURIComponent(
          `PaisaWise 100-Day Challenge (${selected.length} slots)`
        )}`
      : null;

  const autoPayUpiHref =
    data.profile.upiId && data.profile.autoPayAmount > 0
      ? `upi://pay?pa=${encodeURIComponent(data.profile.upiId)}&pn=${encodeURIComponent(
          data.profile.accountLabel || data.profile.bankName || "PaisaWise Savings"
        )}&am=${data.profile.autoPayAmount}&cu=INR&tn=${encodeURIComponent(
          "PaisaWise Auto-Save Transfer"
        )}`
      : null;

  function toggleSlot(slotNum: number) {
    setError("");
    setNotice("");
    if (paidSet.has(slotNum)) {
      if (
        window.confirm(
          `Unmark Day #${slotNum} (${formatMoney(slotNum * step, currency)}) as unpaid?`
        )
      ) {
        void updateSlots("unmark", [slotNum]);
      }
      return;
    }
    setSelected((prev) =>
      prev.includes(slotNum)
        ? prev.filter((n) => n !== slotNum)
        : [...prev, slotNum].sort((a, b) => a - b)
    );
  }

  function handleMatchCash() {
    setError("");
    setNotice("");
    const cash = Number(cashInput);
    if (!Number.isFinite(cash) || cash < step) {
      setError(`Enter at least ${formatMoney(step, currency)} to match an unpaid slot.`);
      return;
    }
    const picked = pickBestSlotsGreedy(cash, unpaidSlots, step);
    if (picked.length === 0) {
      setNotice("No single unpaid slot fits inside that amount yet — try a slightly higher amount.");
      setSelected([]);
      return;
    }
    setSelected(picked);
    const sum = picked.reduce((s, n) => s + n * step, 0);
    setNotice(
      `Picked ${picked.length} largest slot${picked.length > 1 ? "s" : ""} totaling ${formatMoney(sum, currency)} (clears harder days first!).`
    );
  }

  function handlePickHighest() {
    const highest = unpaidSlots[unpaidSlots.length - 1];
    if (!highest) return;
    setSelected([highest]);
    setNotice(
      `Selected highest remaining slot: #${highest} (${formatMoney(highest * step, currency)}).`
    );
  }

  function handlePickLowest() {
    const lowest = unpaidSlots[0];
    if (!lowest) return;
    setSelected([lowest]);
    setNotice(
      `Selected lowest remaining slot: #${lowest} (${formatMoney(lowest * step, currency)}).`
    );
  }

  async function updateSlots(action: "mark_paid" | "unmark", slots: number[]) {
    if (slots.length === 0) return;
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/challenge/slots", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, slots }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || "Could not update slots.");
        return;
      }
      setData(json);
      if (action === "mark_paid") {
        const amt = slots.reduce((s, n) => s + n * step, 0);
        setSelected([]);
        setCashInput("");
        setNotice(
          `Saved ${formatMoney(amt, currency)} across ${slots.length} slot${slots.length > 1 ? "s" : ""}${
            data.profile.logToTransactions ? " and logged to your Savings transactions!" : "!"
          }`
        );
      } else {
        setNotice(`Slot unmarked.`);
      }
    } finally {
      setBusy(false);
    }
  }

  async function handleSaveSettings(e: React.FormEvent) {
    e.preventDefault();
    setSavingSettings(true);
    setError("");
    setNotice("");
    try {
      const res = await fetch("/api/challenge", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          bankName,
          accountLabel,
          accountLast4,
          upiId,
          autoPayEnabled,
          autoPayFrequency,
          autoPayAmount: Number(autoPayAmount) || 1010,
          autoPayDay: Number(autoPayDay) || 1,
          logToTransactions,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || "Could not save account & auto-pay settings.");
        return;
      }
      setData(json);
      setNotice("Savings bank account & auto-pay plan saved!");
    } finally {
      setSavingSettings(false);
    }
  }

  function handleAutoPayQuickMatch() {
    const amt = data.profile.autoPayAmount || 1010;
    const picked = pickBestSlotsGreedy(amt, unpaidSlots, step);
    if (picked.length === 0) {
      setNotice("All matching slots are already paid or remaining slots exceed your auto-pay amount.");
      return;
    }
    setSelected(picked);
    const sum = picked.reduce((s, n) => s + n * step, 0);
    setNotice(
      `Ready to log your ${data.profile.autoPayFrequency} auto-save (${formatMoney(sum, currency)} across ${picked.length} slots). Tap "Mark Paid & Save" below!`
    );
  }

  return (
    <div className="bg-white border border-emerald-200 rounded-3xl p-5 sm:p-6 shadow-card space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
        <div>
          <div className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 mb-2">
            <Trophy className="w-3 h-3" />
            New Idea • Any-Order Challenge
          </div>
          <h2 className="text-lg sm:text-xl font-bold text-slate-900">
            100-Day ₹20 Step-Up Challenge ({formatMoney(data.profile.targetAmount, currency)})
          </h2>
          <p className="text-xs text-slate-500 mt-1 max-w-2xl leading-relaxed">
            100 slots growing by ₹20 each day (₹20, ₹40, ₹60 … ₹2,000 ={" "}
            <strong className="text-slate-700">₹1,01,000</strong> total). The last 10 days alone
            need <strong className="text-slate-700">₹19,100</strong> — so pick{" "}
            <strong>any slot in any order</strong> based on how much cash you have today!
          </p>
        </div>
        <div className="text-left sm:text-right shrink-0">
          <p className="text-2xl font-bold text-emerald-700">
            {formatMoney(data.totalSaved, currency)}
          </p>
          <p className="text-xs text-slate-500">
            {data.slotsDone} / {totalSlots} slots ({progressPct}%)
          </p>
        </div>
      </div>

      {/* Progress Bar + Stats */}
      <div className="space-y-2.5">
        <div className="h-3 rounded-full bg-slate-100 overflow-hidden">
          <div
            className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-teal-500 transition-all duration-300"
            style={{ width: `${progressPct}%` }}
          />
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
          <div className="rounded-xl bg-slate-50 border border-slate-100 p-3">
            <p className="text-[10px] uppercase font-semibold text-slate-400">Remaining Total</p>
            <p className="text-sm font-bold text-slate-900 mt-0.5">
              {formatMoney(data.remainingAmount, currency)}
            </p>
          </div>
          <div className="rounded-xl bg-amber-50/70 border border-amber-100 p-3">
            <p className="text-[10px] uppercase font-semibold text-amber-700">
              Last 10 Days Left
            </p>
            <p className="text-sm font-bold text-amber-900 mt-0.5">
              {formatMoney(data.last10Remaining, currency)}
            </p>
          </div>
          <div className="rounded-xl bg-slate-50 border border-slate-100 p-3">
            <p className="text-[10px] uppercase font-semibold text-slate-400">Savings Account</p>
            <p className="text-sm font-bold text-slate-900 mt-0.5 truncate">
              {data.profile.bankName
                ? `${data.profile.bankName}${data.profile.accountLast4 ? ` ••${data.profile.accountLast4}` : ""}`
                : data.profile.upiId || "Not linked yet"}
            </p>
          </div>
          <div className="rounded-xl bg-slate-50 border border-slate-100 p-3">
            <p className="text-[10px] uppercase font-semibold text-slate-400">Auto-Save Plan</p>
            <p className="text-sm font-bold text-slate-900 mt-0.5 capitalize">
              {data.profile.autoPayEnabled
                ? `${formatMoney(data.profile.autoPayAmount, currency)} / ${data.profile.autoPayFrequency}`
                : "Off"}
            </p>
          </div>
        </div>
      </div>

      {/* Notices */}
      {error && (
        <div className="rounded-xl bg-rose-50 border border-rose-200 px-3.5 py-2.5 text-xs font-medium text-rose-700">
          {error}
        </div>
      )}
      {notice && (
        <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-3.5 py-2.5 text-xs font-medium text-emerald-800 flex items-center gap-2">
          <Sparkles className="w-3.5 h-3.5 shrink-0" />
          {notice}
        </div>
      )}

      {/* Smart "Cash in Hand Today" Matcher */}
      <div className="rounded-2xl bg-slate-50 border border-slate-200 p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
            <Wand2 className="w-3.5 h-3.5 text-emerald-600" />
            Match Cash in Hand Today (Any Order)
          </p>
          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={handlePickHighest}
              className="text-[11px] font-semibold px-2.5 py-1 rounded-lg bg-white border border-slate-200 hover:border-emerald-400 text-slate-700"
            >
              Pick Highest
            </button>
            <button
              type="button"
              onClick={handlePickLowest}
              className="text-[11px] font-semibold px-2.5 py-1 rounded-lg bg-white border border-slate-200 hover:border-emerald-400 text-slate-700"
            >
              Pick Lowest
            </button>
            {data.profile.autoPayEnabled && (
              <button
                type="button"
                onClick={handleAutoPayQuickMatch}
                className="text-[11px] font-semibold px-2.5 py-1 rounded-lg bg-emerald-100 hover:bg-emerald-200 text-emerald-800"
              >
                Use Auto-Pay ({formatMoney(data.profile.autoPayAmount, currency)})
              </button>
            )}
          </div>
        </div>
        <div className="flex flex-col sm:flex-row gap-2">
          <input
            type="number"
            min={step}
            step="20"
            value={cashInput}
            onChange={(e) => setCashInput(e.target.value)}
            placeholder="How much money can you put in today? (e.g. 2500)"
            className="flex-1 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs outline-none focus:border-emerald-500"
          />
          <button
            type="button"
            onClick={handleMatchCash}
            disabled={unpaidSlots.length === 0}
            className="rounded-xl bg-slate-900 hover:bg-slate-800 disabled:opacity-50 text-white text-xs font-semibold px-4 py-2.5 shrink-0"
          >
            Pick Best Slots
          </button>
        </div>

        {/* Selected Action Bar */}
        {selected.length > 0 && (
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pt-2 border-t border-slate-200">
            <div className="text-xs">
              <span className="font-bold text-slate-900">
                {selected.length} slot{selected.length > 1 ? "s" : ""} selected ={" "}
                <span className="text-emerald-700">{formatMoney(selectedTotal, currency)}</span>
              </span>
              <span className="text-slate-500 ml-1.5">
                ({selected.slice(0, 5).map((n) => `₹${n * step}`).join(", ")}
                {selected.length > 5 ? ` +${selected.length - 5} more` : ""})
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {upiHref && (
                <a
                  href={upiHref}
                  className="inline-flex items-center gap-1 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-semibold px-3 py-2"
                >
                  Pay via UPI App
                  <ExternalLink className="w-3 h-3" />
                </a>
              )}
              <button
                type="button"
                onClick={() => updateSlots("mark_paid", selected)}
                disabled={busy}
                className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-xs font-semibold px-3.5 py-2"
              >
                {busy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Check className="w-3.5 h-3.5" />}
                Mark Paid &amp; Save
              </button>
              <button
                type="button"
                onClick={() => setSelected([])}
                className="text-xs font-medium text-slate-500 hover:text-slate-800 px-2 py-1"
              >
                Clear
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Filter Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-1.5">
          {[
            { id: "all", label: `All (${totalSlots})` },
            { id: "remaining", label: `Remaining (${data.slotsRemaining})` },
            { id: "paid", label: `Paid (${data.slotsDone})` },
            { id: "hardest", label: `Last 10 Days (₹19,100)` },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id as SlotFilter)}
              className={`text-[11px] font-semibold px-3 py-1.5 rounded-full transition ${
                filter === tab.id
                  ? "bg-emerald-600 text-white"
                  : "bg-slate-100 text-slate-600 hover:bg-slate-200"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
        <span className="text-[11px] text-slate-400">
          Tap any box to select • Tap green box to undo
        </span>
      </div>

      {/* 100-Slot Any-Order Grid */}
      <div className="grid grid-cols-5 sm:grid-cols-10 gap-1.5 max-h-80 overflow-y-auto pr-1">
        {visibleSlots.map((slotNum) => {
          const amount = slotNum * step;
          const isPaid = paidSet.has(slotNum);
          const isSelected = selected.includes(slotNum);
          const isHard = slotNum >= 91;
          return (
            <button
              key={slotNum}
              type="button"
              disabled={busy}
              onClick={() => toggleSlot(slotNum)}
              title={`Slot #${slotNum}: ${formatMoney(amount, currency)}${isPaid ? " (Paid — click to undo)" : ""}`}
              className={`rounded-xl py-2 px-1 text-center border text-[11px] font-bold transition active:scale-95 ${
                isPaid
                  ? "bg-emerald-600 border-emerald-600 text-white"
                  : isSelected
                    ? "bg-emerald-50 border-emerald-500 text-emerald-800 ring-2 ring-emerald-200"
                    : isHard
                      ? "bg-amber-50/70 border-amber-200 text-amber-900 hover:border-emerald-400"
                      : "bg-white border-slate-200 text-slate-700 hover:border-emerald-400 hover:bg-emerald-50/40"
              }`}
            >
              <span className="block text-[9px] font-medium opacity-70">#{slotNum}</span>
              <span className="block leading-tight">
                {isPaid ? "✓ " : ""}₹{amount.toLocaleString("en-IN")}
              </span>
            </button>
          );
        })}
      </div>

      {/* Collapsible Linked Bank Account & Auto-Pay Settings */}
      <div className="border-t border-slate-100 pt-4">
        <button
          type="button"
          onClick={() => setShowSettings((s) => !s)}
          className="w-full flex items-center justify-between text-left"
        >
          <span className="text-xs font-bold text-slate-800 flex items-center gap-2">
            <Building2 className="w-4 h-4 text-emerald-600" />
            Linked Savings Bank Account &amp; Auto-Payment Plan
          </span>
          {showSettings ? (
            <ChevronUp className="w-4 h-4 text-slate-400" />
          ) : (
            <ChevronDown className="w-4 h-4 text-slate-400" />
          )}
        </button>

        {showSettings && (
          <form onSubmit={handleSaveSettings} className="mt-4 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <div>
                <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                  Bank Name
                </label>
                <input
                  type="text"
                  value={bankName}
                  onChange={(e) => setBankName(e.target.value)}
                  placeholder="e.g. HDFC, SBI, ICICI"
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs outline-none focus:border-emerald-500"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                  Account Nickname
                </label>
                <input
                  type="text"
                  value={accountLabel}
                  onChange={(e) => setAccountLabel(e.target.value)}
                  placeholder="e.g. ₹1L Savings Account"
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs outline-none focus:border-emerald-500"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                  Last 4 Digits Only
                </label>
                <input
                  type="text"
                  maxLength={4}
                  value={accountLast4}
                  onChange={(e) => setAccountLast4(e.target.value.replace(/\D/g, ""))}
                  placeholder="1234"
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs outline-none focus:border-emerald-500"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                  UPI ID (for 1-tap pay)
                </label>
                <input
                  type="text"
                  value={upiId}
                  onChange={(e) => setUpiId(e.target.value)}
                  placeholder="yourname@okaxis"
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs outline-none focus:border-emerald-500"
                />
              </div>
            </div>

            <div className="rounded-2xl bg-slate-50 border border-slate-200 p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="inline-flex items-center gap-2 text-xs font-bold text-slate-800 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={autoPayEnabled}
                    onChange={(e) => setAutoPayEnabled(e.target.checked)}
                    className="rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
                  />
                  <CalendarClock className="w-4 h-4 text-emerald-600" />
                  Enable Auto-Save Payment Plan
                </label>
                {autoPayUpiHref && autoPayEnabled && (
                  <a
                    href={autoPayUpiHref}
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-sky-700 hover:underline"
                  >
                    Open UPI Auto-Save Transfer
                    <ExternalLink className="w-3 h-3" />
                  </a>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-[11px] font-medium text-slate-600 mb-1">
                    Frequency
                  </label>
                  <select
                    value={autoPayFrequency}
                    onChange={(e) => setAutoPayFrequency(e.target.value as AutoPayFrequency)}
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs outline-none"
                  >
                    <option value="daily">Daily (₹1,010 finishes in 100 days)</option>
                    <option value="weekly">Weekly (₹7,070 finishes in ~14 weeks)</option>
                    <option value="monthly">Monthly (₹10,100 finishes in 10 months)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-600 mb-1">
                    Auto-Save Amount ({currency})
                  </label>
                  <input
                    type="number"
                    min="20"
                    max="101000"
                    step="20"
                    value={autoPayAmount}
                    onChange={(e) => setAutoPayAmount(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs outline-none focus:border-emerald-500"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-600 mb-1">
                    Preferred Day (1–31)
                  </label>
                  <input
                    type="number"
                    min="1"
                    max="31"
                    value={autoPayDay}
                    onChange={(e) => setAutoPayDay(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs outline-none focus:border-emerald-500"
                  />
                </div>
              </div>

              <label className="inline-flex items-center gap-2 text-[11px] text-slate-600 cursor-pointer">
                <input
                  type="checkbox"
                  checked={logToTransactions}
                  onChange={(e) => setLogToTransactions(e.target.checked)}
                  className="rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
                />
                Also log each saved deposit into Expenses as a <strong>Savings / Goal Transfer</strong>
              </label>

              <p className="text-[11px] text-slate-500 leading-relaxed flex items-start gap-1.5 pt-1">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                <span>
                  <strong>Security &amp; Real Bank Auto-Pay:</strong> PaisaWise never stores full
                  account numbers or bank passwords and cannot pull money from your bank directly.
                  Set a free <strong>Standing Instruction / RD / UPI AutoPay</strong> in GPay,
                  PhonePe, or your bank app to your linked savings account above — then use the{" "}
                  <strong>1-tap UPI link</strong> or <strong>Use Auto-Pay</strong> button here to
                  tick off your matching slots automatically.
                </span>
              </p>
            </div>

            <button
              type="submit"
              disabled={savingSettings}
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-xs font-semibold px-4 py-2.5"
            >
              {savingSettings && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              Save Bank Account &amp; Auto-Pay Plan
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
