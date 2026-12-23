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
  Lock,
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
  onDataChange,
}: {
  initialData: ChallengeData;
  currency: CurrencyCode;
  onDataChange?: (next: ChallengeData) => void;
}) {
  const [data, setData] = useState<ChallengeData>(initialData);
  const [filter, setFilter] = useState<SlotFilter>("all");
  const [selected, setSelected] = useState<number[]>([]);
  const [cashInput, setCashInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [showSettings, setShowSettings] = useState(false);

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

  function commitData(next: ChallengeData) {
    setData(next);
    onDataChange?.(next);
  }

  const step = data.profile.stepAmount || 20;
  const totalSlots = data.profile.totalSlots || 100;
  const paidSet = useMemo(() => new Set(data.paidSlots.map((s) => s.slotNumber)), [data.paidSlots]);
  const allSlots = useMemo(() => Array.from({ length: totalSlots }, (_, idx) => idx + 1), [totalSlots]);
  const unpaidSlots = useMemo(() => allSlots.filter((n) => !paidSet.has(n)), [allSlots, paidSet]);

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
          `PaisaWise 100-Day (${selected.length} slots)`
        )}`
      : null;

  const autoPayUpiHref =
    data.profile.upiId && data.profile.autoPayAmount > 0
      ? `upi://pay?pa=${encodeURIComponent(data.profile.upiId)}&pn=${encodeURIComponent(
          data.profile.accountLabel || data.profile.bankName || "PaisaWise Savings"
        )}&am=${data.profile.autoPayAmount}&cu=INR&tn=${encodeURIComponent("PaisaWise Auto-Save")}`
      : null;

  function toggleSlot(slotNum: number) {
    setError("");
    setNotice("");
    if (paidSet.has(slotNum)) {
      if (window.confirm(`Unmark #${slotNum} (${formatMoney(slotNum * step, currency)})?`)) {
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
      setError(`Enter at least ${formatMoney(step, currency)}.`);
      return;
    }
    const picked = pickBestSlotsGreedy(cash, unpaidSlots, step);
    if (picked.length === 0) {
      setNotice("No unpaid slot fits that amount.");
      setSelected([]);
      return;
    }
    setSelected(picked);
    const sum = picked.reduce((s, n) => s + n * step, 0);
    setNotice(`Matched ${picked.length} slot${picked.length > 1 ? "s" : ""} • ${formatMoney(sum, currency)}`);
  }

  function handleQuickPick(mode: "highest" | "lowest" | "autopay") {
    setError("");
    if (mode === "highest") {
      const h = unpaidSlots[unpaidSlots.length - 1];
      if (!h) return;
      setSelected([h]);
      setNotice(`Picked highest: #${h} (${formatMoney(h * step, currency)})`);
    } else if (mode === "lowest") {
      const l = unpaidSlots[0];
      if (!l) return;
      setSelected([l]);
      setNotice(`Picked lowest: #${l} (${formatMoney(l * step, currency)})`);
    } else {
      const picked = pickBestSlotsGreedy(data.profile.autoPayAmount || 1010, unpaidSlots, step);
      if (picked.length === 0) {
        setNotice("No unpaid slots fit your auto-pay amount.");
        return;
      }
      setSelected(picked);
      const sum = picked.reduce((s, n) => s + n * step, 0);
      setNotice(`Auto-pay match: ${picked.length} slots • ${formatMoney(sum, currency)}`);
    }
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
        setError(json.error || "Update failed.");
        return;
      }
      commitData(json);
      if (action === "mark_paid") {
        const amt = slots.reduce((s, n) => s + n * step, 0);
        setSelected([]);
        setCashInput("");
        setNotice(`Saved ${formatMoney(amt, currency)} (${slots.length} slot${slots.length > 1 ? "s" : ""})`);
      } else {
        setNotice("Slot unmarked.");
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
        setError(json.error || "Could not save settings.");
        return;
      }
      commitData(json);
      setShowSettings(false);
      setNotice("Account & auto-pay saved.");
    } finally {
      setSavingSettings(false);
    }
  }

  return (
    <div className="bg-white border border-slate-200 rounded-3xl p-5 sm:p-6 shadow-card space-y-5">
      {/* Compact Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
            <Trophy className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-base sm:text-lg font-bold text-slate-900">
              100-Day ₹1L Challenge
            </h2>
            <p className="text-xs text-slate-500">
              ₹20 → ₹2,000 • Any order • {formatMoney(data.profile.targetAmount, currency)} goal
            </p>
          </div>
        </div>
        <div className="text-right">
          <p className="text-2xl font-bold text-emerald-700 leading-none">
            {formatMoney(data.totalSaved, currency)}
          </p>
          <p className="text-[11px] font-medium text-slate-400 mt-1">
            {data.slotsDone}/{totalSlots} done • {progressPct}%
          </p>
        </div>
      </div>

      {/* Slim Progress + 4 Crisp Pills */}
      <div className="space-y-3">
        <div className="h-2.5 rounded-full bg-slate-100 overflow-hidden">
          <div
            className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-teal-500 transition-all duration-300"
            style={{ width: `${progressPct}%` }}
          />
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          <StatChip label="Left" value={formatMoney(data.remainingAmount, currency)} />
          <StatChip
            label="Last 10 Days"
            value={formatMoney(data.last10Remaining, currency)}
            tone="amber"
          />
          <StatChip
            label="Account"
            value={
              data.profile.bankName
                ? `${data.profile.bankName}${data.profile.accountLast4 ? ` ••${data.profile.accountLast4}` : ""}`
                : data.profile.upiId || "Not set"
            }
          />
          <StatChip
            label="Auto-Save"
            value={
              data.profile.autoPayEnabled
                ? `${formatMoney(data.profile.autoPayAmount, currency)}/${data.profile.autoPayFrequency === "daily" ? "d" : data.profile.autoPayFrequency === "weekly" ? "wk" : "mo"}`
                : "Off"
            }
            tone={data.profile.autoPayEnabled ? "emerald" : "slate"}
          />
        </div>
      </div>

      {/* Compact Alerts */}
      {error && (
        <div className="rounded-xl bg-rose-50 border border-rose-200 px-3 py-2 text-xs font-medium text-rose-700">
          {error}
        </div>
      )}
      {notice && (
        <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-3 py-2 text-xs font-medium text-emerald-800 flex items-center gap-1.5">
          <Sparkles className="w-3.5 h-3.5 shrink-0" />
          {notice}
        </div>
      )}

      {/* Cash-in-Hand Matcher */}
      <div className="rounded-2xl bg-slate-50 border border-slate-200 p-3.5 space-y-2.5">
        <div className="flex flex-col sm:flex-row gap-2">
          <div className="relative flex-1">
            <Wand2 className="w-3.5 h-3.5 text-emerald-600 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="number"
              min={step}
              step="20"
              value={cashInput}
              onChange={(e) => setCashInput(e.target.value)}
              placeholder="Cash in hand today (e.g. 2500)"
              className="w-full rounded-xl border border-slate-200 bg-white pl-9 pr-3 py-2 text-xs font-medium outline-none focus:border-emerald-500"
            />
          </div>
          <div className="flex gap-1.5 shrink-0">
            <button
              type="button"
              onClick={handleMatchCash}
              disabled={unpaidSlots.length === 0}
              className="rounded-xl bg-slate-900 hover:bg-slate-800 disabled:opacity-50 text-white text-xs font-semibold px-3.5 py-2"
            >
              Auto-Pick
            </button>
            <button
              type="button"
              onClick={() => handleQuickPick("highest")}
              className="rounded-xl bg-white border border-slate-200 hover:border-emerald-400 text-slate-700 text-xs font-semibold px-2.5 py-2"
              title="Pick highest remaining slot"
            >
              Max
            </button>
            <button
              type="button"
              onClick={() => handleQuickPick("lowest")}
              className="rounded-xl bg-white border border-slate-200 hover:border-emerald-400 text-slate-700 text-xs font-semibold px-2.5 py-2"
              title="Pick lowest remaining slot"
            >
              Min
            </button>
            {data.profile.autoPayEnabled && (
              <button
                type="button"
                onClick={() => handleQuickPick("autopay")}
                className="rounded-xl bg-emerald-100 hover:bg-emerald-200 text-emerald-800 text-xs font-semibold px-2.5 py-2"
              >
                Auto
              </button>
            )}
          </div>
        </div>

        {selected.length > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-2 pt-2.5 border-t border-slate-200">
            <span className="text-xs font-bold text-slate-900">
              {selected.length} selected •{" "}
              <span className="text-emerald-700">{formatMoney(selectedTotal, currency)}</span>
            </span>
            <div className="flex flex-wrap items-center gap-2">
              {upiHref && (
                <a
                  href={upiHref}
                  className="inline-flex items-center gap-1 rounded-lg bg-sky-600 hover:bg-sky-700 text-white text-xs font-semibold px-2.5 py-1.5"
                >
                  UPI Pay
                  <ExternalLink className="w-3 h-3" />
                </a>
              )}
              <button
                type="button"
                onClick={() => updateSlots("mark_paid", selected)}
                disabled={busy}
                className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-xs font-semibold px-3 py-1.5"
              >
                {busy ? <Loader2 className="w-3 h-3 animate-spin" /> : <Check className="w-3 h-3" />}
                Mark Paid
              </button>
              <button
                type="button"
                onClick={() => setSelected([])}
                className="text-xs text-slate-400 hover:text-slate-700 px-1"
              >
                Clear
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Filter Pills */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-1.5">
          {[
            { id: "all", label: `All (${totalSlots})` },
            { id: "remaining", label: `Left (${data.slotsRemaining})` },
            { id: "paid", label: `Paid (${data.slotsDone})` },
            { id: "hardest", label: "Top 10" },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id as SlotFilter)}
              className={`text-[11px] font-semibold px-3 py-1 rounded-full transition ${
                filter === tab.id
                  ? "bg-slate-900 text-white"
                  : "bg-slate-100 text-slate-600 hover:bg-slate-200"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
        <button
          type="button"
          onClick={() => setShowSettings((s) => !s)}
          className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-emerald-700 hover:text-emerald-800 px-2.5 py-1 rounded-full bg-emerald-50"
        >
          <Building2 className="w-3.5 h-3.5" />
          Bank &amp; Auto-Pay
          {showSettings ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
        </button>
      </div>

      {/* Collapsible Bank & Auto-Pay Drawer */}
      {showSettings && (
        <form
          onSubmit={handleSaveSettings}
          className="rounded-2xl bg-slate-50 border border-slate-200 p-4 space-y-3"
        >
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
            <input
              type="text"
              value={bankName}
              onChange={(e) => setBankName(e.target.value)}
              placeholder="Bank (e.g. HDFC)"
              className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs outline-none focus:border-emerald-500"
            />
            <input
              type="text"
              value={accountLabel}
              onChange={(e) => setAccountLabel(e.target.value)}
              placeholder="Nickname"
              className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs outline-none focus:border-emerald-500"
            />
            <input
              type="text"
              maxLength={4}
              value={accountLast4}
              onChange={(e) => setAccountLast4(e.target.value.replace(/\D/g, ""))}
              placeholder="Last 4 digits"
              className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs outline-none focus:border-emerald-500"
            />
            <input
              type="text"
              value={upiId}
              onChange={(e) => setUpiId(e.target.value)}
              placeholder="UPI ID (optional)"
              className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs outline-none focus:border-emerald-500"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <select
              value={autoPayFrequency}
              onChange={(e) => setAutoPayFrequency(e.target.value as AutoPayFrequency)}
              className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs outline-none"
            >
              <option value="daily">Daily (₹1,010)</option>
              <option value="weekly">Weekly (₹7,070)</option>
              <option value="monthly">Monthly (₹10,100)</option>
            </select>
            <input
              type="number"
              min="20"
              max="101000"
              step="20"
              value={autoPayAmount}
              onChange={(e) => setAutoPayAmount(e.target.value)}
              placeholder="Amount"
              className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs outline-none focus:border-emerald-500"
            />
            <input
              type="number"
              min="1"
              max="31"
              value={autoPayDay}
              onChange={(e) => setAutoPayDay(e.target.value)}
              placeholder="Day (1-31)"
              className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs outline-none focus:border-emerald-500"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <div className="flex flex-wrap gap-4 text-xs text-slate-700">
              <label className="inline-flex items-center gap-1.5 font-medium cursor-pointer">
                <input
                  type="checkbox"
                  checked={autoPayEnabled}
                  onChange={(e) => setAutoPayEnabled(e.target.checked)}
                  className="rounded border-slate-300 text-emerald-600"
                />
                <CalendarClock className="w-3.5 h-3.5 text-emerald-600" />
                Auto-Save Plan
              </label>
              <label className="inline-flex items-center gap-1.5 font-medium cursor-pointer">
                <input
                  type="checkbox"
                  checked={logToTransactions}
                  onChange={(e) => setLogToTransactions(e.target.checked)}
                  className="rounded border-slate-300 text-emerald-600"
                />
                Log to Expenses
              </label>
            </div>
            <div className="flex items-center gap-2">
              {autoPayUpiHref && autoPayEnabled && (
                <a
                  href={autoPayUpiHref}
                  className="text-[11px] font-semibold text-sky-700 hover:underline inline-flex items-center gap-1"
                >
                  Open UPI
                  <ExternalLink className="w-3 h-3" />
                </a>
              )}
              <button
                type="submit"
                disabled={savingSettings}
                className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-xs font-semibold px-3.5 py-2"
              >
                {savingSettings && <Loader2 className="w-3 h-3 animate-spin" />}
                Save
              </button>
            </div>
          </div>

          <p className="text-[10px] text-slate-400 flex items-center gap-1">
            <Lock className="w-3 h-3 shrink-0" />
            Last 4 digits only • Use GPay/PhonePe/bank AutoPay or Standing Instruction for real
            auto-debit.
          </p>
        </form>
      )}

      {/* Clean 100-Slot Grid */}
      <div className="grid grid-cols-5 sm:grid-cols-10 gap-1.5 max-h-[340px] overflow-y-auto pr-0.5">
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
              title={`Day #${slotNum}: ${formatMoney(amount, currency)}`}
              className={`rounded-xl py-2 px-1 text-center border text-[11px] font-bold transition active:scale-95 ${
                isPaid
                  ? "bg-emerald-600 border-emerald-600 text-white"
                  : isSelected
                    ? "bg-emerald-50 border-emerald-500 text-emerald-800 ring-2 ring-emerald-200"
                    : isHard
                      ? "bg-amber-50/70 border-amber-200 text-amber-900 hover:border-emerald-400"
                      : "bg-white border-slate-200/90 text-slate-700 hover:border-emerald-400 hover:bg-emerald-50/40"
              }`}
            >
              <span className="block text-[9px] font-normal opacity-60">#{slotNum}</span>
              <span className="block leading-tight">
                {isPaid ? "✓" : ""}₹{amount.toLocaleString("en-IN")}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

function StatChip({
  label,
  value,
  tone = "slate",
}: {
  label: string;
  value: string;
  tone?: "slate" | "amber" | "emerald";
}) {
  const styles = {
    slate: "bg-slate-50 border-slate-100 text-slate-900",
    amber: "bg-amber-50/70 border-amber-100 text-amber-900",
    emerald: "bg-emerald-50 border-emerald-100 text-emerald-800",
  };
  return (
    <div className={`rounded-xl border px-3 py-2 ${styles[tone]}`}>
      <p className="text-[10px] font-semibold uppercase tracking-wide opacity-60">{label}</p>
      <p className="text-xs sm:text-sm font-bold mt-0.5 truncate">{value}</p>
    </div>
  );
}
