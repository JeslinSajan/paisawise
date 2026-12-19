"use client";

import { useState } from "react";
import { Loader2, Plus, Target, Trash2 } from "lucide-react";
import { EXPENSE_CATEGORIES } from "@/lib/constants";
import { formatMoney, formatShortDate } from "@/lib/format";
import type { BudgetWithUsage, Goal, GoalPriority, UserProfile } from "@/lib/types";

export default function BudgetsClient({
  user,
  month,
  initialBudgets,
  initialGoals,
}: {
  user: UserProfile;
  month: string;
  initialBudgets: BudgetWithUsage[];
  initialGoals: Goal[];
}) {
  const [budgets, setBudgets] = useState<BudgetWithUsage[]>(initialBudgets);
  const [goals, setGoals] = useState<Goal[]>(initialGoals);

  // Add/update budget form
  const [bCat, setBCat] = useState("Groceries");
  const [bLimit, setBLimit] = useState("");
  const [bSaving, setBSaving] = useState(false);

  // Add goal form
  const [gName, setGName] = useState("");
  const [gTarget, setGTarget] = useState("");
  const [gCurrent, setGCurrent] = useState("");
  const [gDate, setGDate] = useState("");
  const [gPriority, setGPriority] = useState<GoalPriority>("medium");
  const [gSaving, setGSaving] = useState(false);

  const [depositInputs, setDepositInputs] = useState<Record<string, string>>({});

  const livingCategories = EXPENSE_CATEGORIES.filter((c) => c.defaultBucket !== "savings");

  async function refreshBudgets() {
    const res = await fetch(`/api/budgets?month=${encodeURIComponent(month)}`, {
      cache: "no-store",
    });
    if (res.ok) {
      const data = await res.json();
      setBudgets(data.budgets);
    }
  }

  async function handleSaveBudget(e: React.FormEvent) {
    e.preventDefault();
    if (!bLimit) return;
    setBSaving(true);
    try {
      const res = await fetch("/api/budgets", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ category: bCat, monthlyLimit: Number(bLimit) }),
      });
      if (res.ok) {
        setBLimit("");
        await refreshBudgets();
      }
    } finally {
      setBSaving(false);
    }
  }

  async function handleCreateGoal(e: React.FormEvent) {
    e.preventDefault();
    if (!gName.trim() || !gTarget) return;
    setGSaving(true);
    try {
      const res = await fetch("/api/goals", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: gName.trim(),
          targetAmount: Number(gTarget),
          currentAmount: gCurrent ? Number(gCurrent) : 0,
          targetDate: gDate || null,
          priority: gPriority,
        }),
      });
      if (res.ok) {
        const data = await res.json();
        setGoals((prev) => [data.goal, ...prev]);
        setGName("");
        setGTarget("");
        setGCurrent("");
        setGDate("");
      }
    } finally {
      setGSaving(false);
    }
  }

  async function handleDepositGoal(id: string) {
    const amount = Number(depositInputs[id]);
    if (!amount || amount <= 0) return;
    const res = await fetch(`/api/goals/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ addAmount: amount }),
    });
    if (res.ok) {
      const data = await res.json();
      setGoals((prev) => prev.map((g) => (g.id === id ? data.goal : g)));
      setDepositInputs((prev) => ({ ...prev, [id]: "" }));
    }
  }

  async function handleDeleteGoal(id: string) {
    if (!window.confirm("Remove this savings goal?")) return;
    const res = await fetch(`/api/goals/${id}`, { method: "DELETE" });
    if (res.ok) {
      setGoals((prev) => prev.filter((g) => g.id !== id));
    }
  }

  function monthlyNeeded(goal: Goal): number | null {
    const remaining = Math.max(0, goal.targetAmount - goal.currentAmount);
    if (remaining <= 0 || !goal.targetDate) return null;
    const target = new Date(goal.targetDate);
    const now = new Date();
    const months = Math.max(
      1,
      (target.getFullYear() - now.getFullYear()) * 12 + (target.getMonth() - now.getMonth()) + 1
    );
    return Math.ceil(remaining / months);
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl sm:text-2xl font-bold text-slate-900">Budgets &amp; Savings Goals</h1>
        <p className="text-xs sm:text-sm text-slate-500">
          Set monthly limits to stop overspending and track every goal clearly
        </p>
      </div>

      {/* Category Budgets Section */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-card">
          <h2 className="text-sm font-bold text-slate-900 mb-3">Set / Update Category Cap</h2>
          <form onSubmit={handleSaveBudget} className="space-y-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Category</label>
              <select
                value={bCat}
                onChange={(e) => setBCat(e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm bg-white outline-none focus:border-emerald-500"
              >
                {livingCategories.map((c) => (
                  <option key={c.name} value={c.name}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Monthly limit ({user.currency})
              </label>
              <input
                type="number"
                required
                min="0"
                step="any"
                value={bLimit}
                onChange={(e) => setBLimit(e.target.value)}
                placeholder="e.g. 5000"
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-emerald-500"
              />
            </div>
            <button
              type="submit"
              disabled={bSaving}
              className="w-full flex items-center justify-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold py-2.5"
            >
              {bSaving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              Save Budget Cap
            </button>
          </form>
        </div>

        <div className="lg:col-span-2 bg-white border border-slate-200 rounded-2xl p-5 shadow-card">
          <h2 className="text-sm font-bold text-slate-900 mb-4">This Month&apos;s Budget Usage</h2>
          {budgets.length === 0 ? (
            <p className="text-xs text-slate-500 py-6 text-center">
              No category budgets yet. Add your first cap on the left.
            </p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {budgets.map((b) => (
                <div
                  key={b.id}
                  className="rounded-xl border border-slate-100 bg-slate-50/70 p-3.5"
                >
                  <div className="flex items-center justify-between text-xs mb-1.5">
                    <span className="font-semibold text-slate-800">{b.category}</span>
                    <span
                      className={`font-bold ${
                        b.pct > 100
                          ? "text-rose-600"
                          : b.pct >= 80
                            ? "text-amber-600"
                            : "text-emerald-600"
                      }`}
                    >
                      {b.pct}%
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-white border border-slate-200 overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all ${
                        b.pct > 100
                          ? "bg-rose-500"
                          : b.pct >= 80
                            ? "bg-amber-500"
                            : "bg-emerald-500"
                      }`}
                      style={{ width: `${Math.min(100, b.pct)}%` }}
                    />
                  </div>
                  <div className="flex items-center justify-between text-[11px] text-slate-500 mt-1.5">
                    <span>Spent: {formatMoney(b.spent, user.currency)}</span>
                    <span>Cap: {formatMoney(b.monthlyLimit, user.currency)}</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Savings Goals Section */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-card">
          <h2 className="text-sm font-bold text-slate-900 mb-3">Create Savings Goal</h2>
          <form onSubmit={handleCreateGoal} className="space-y-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Goal name</label>
              <input
                type="text"
                required
                value={gName}
                onChange={(e) => setGName(e.target.value)}
                placeholder="e.g. Emergency Fund, New Phone"
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm outline-none focus:border-emerald-500"
              />
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Target</label>
                <input
                  type="number"
                  required
                  min="1"
                  step="any"
                  value={gTarget}
                  onChange={(e) => setGTarget(e.target.value)}
                  placeholder="50000"
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-emerald-500"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Saved so far</label>
                <input
                  type="number"
                  min="0"
                  step="any"
                  value={gCurrent}
                  onChange={(e) => setGCurrent(e.target.value)}
                  placeholder="0"
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-emerald-500"
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Target date
                </label>
                <input
                  type="date"
                  value={gDate}
                  onChange={(e) => setGDate(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs outline-none focus:border-emerald-500"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Priority</label>
                <select
                  value={gPriority}
                  onChange={(e) => setGPriority(e.target.value as GoalPriority)}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs bg-white outline-none"
                >
                  <option value="high">High</option>
                  <option value="medium">Medium</option>
                  <option value="low">Low</option>
                </select>
              </div>
            </div>
            <button
              type="submit"
              disabled={gSaving}
              className="w-full flex items-center justify-center gap-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold py-2.5"
            >
              {gSaving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Plus className="w-3.5 h-3.5" />}
              Add Goal
            </button>
          </form>
        </div>

        <div className="lg:col-span-2 bg-white border border-slate-200 rounded-2xl p-5 shadow-card">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm font-bold text-slate-900">Your Savings Goals</h2>
            <Target className="w-4 h-4 text-emerald-600" />
          </div>
          {goals.length === 0 ? (
            <p className="text-xs text-slate-500 py-6 text-center">
              Create your first goal (like a 3-month Emergency Fund) to stay motivated.
            </p>
          ) : (
            <div className="space-y-4">
              {goals.map((g) => {
                const pct = Math.min(100, Math.round((g.currentAmount / g.targetAmount) * 100));
                const needMonthly = monthlyNeeded(g);
                return (
                  <div
                    key={g.id}
                    className="rounded-2xl border border-slate-200 p-4 space-y-3"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-2">
                          <h3 className="text-sm font-bold text-slate-900">{g.name}</h3>
                          <span
                            className={`text-[10px] font-semibold uppercase px-1.5 py-0.5 rounded-full ${
                              g.priority === "high"
                                ? "bg-rose-50 text-rose-700"
                                : g.priority === "medium"
                                  ? "bg-amber-50 text-amber-700"
                                  : "bg-slate-100 text-slate-600"
                            }`}
                          >
                            {g.priority}
                          </span>
                        </div>
                        <p className="text-xs text-slate-500 mt-0.5">
                          {formatMoney(g.currentAmount, user.currency)} saved of{" "}
                          {formatMoney(g.targetAmount, user.currency)}
                          {g.targetDate ? ` • Due ${formatShortDate(g.targetDate)}` : ""}
                        </p>
                      </div>
                      <button
                        onClick={() => handleDeleteGoal(g.id)}
                        className="p-1.5 rounded-lg text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                        title="Delete goal"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    <div className="h-2.5 rounded-full bg-slate-100 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-emerald-500 transition-all"
                        style={{ width: `${pct}%` }}
                      />
                    </div>

                    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                      <p className="text-[11px] font-medium text-emerald-700">
                        {pct}% complete
                        {needMonthly
                          ? ` • Save ${formatMoney(needMonthly, user.currency)}/mo to hit deadline`
                          : ""}
                      </p>
                      <div className="flex items-center gap-2">
                        <input
                          type="number"
                          min="1"
                          step="any"
                          value={depositInputs[g.id] ?? ""}
                          onChange={(e) =>
                            setDepositInputs((prev) => ({ ...prev, [g.id]: e.target.value }))
                          }
                          placeholder="Add amount"
                          className="w-28 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs outline-none focus:border-emerald-500"
                        />
                        <button
                          onClick={() => handleDepositGoal(g.id)}
                          className="rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold px-3 py-1.5"
                        >
                          + Add
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
