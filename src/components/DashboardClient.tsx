"use client";

import Link from "next/link";
import { useState } from "react";
import {
  AlertTriangle,
  ArrowDownLeft,
  ArrowRight,
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  PiggyBank,
  Plus,
  Sparkles,
  TrendingUp,
  Wallet,
} from "lucide-react";
import { formatMoney, formatMonthLabel, formatShortDate, shiftMonth } from "@/lib/format";
import type { DashboardData, Transaction } from "@/lib/types";
import { CashflowTrendChart, CategoryDonutChart } from "./Charts";
import TransactionModal from "./TransactionModal";

export default function DashboardClient({ initialData }: { initialData: DashboardData }) {
  const [data, setData] = useState<DashboardData>(initialData);
  const [loading, setLoading] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingTx, setEditingTx] = useState<Transaction | null>(null);

  async function refresh(targetMonth = data.month) {
    setLoading(true);
    try {
      const res = await fetch(`/api/dashboard?month=${encodeURIComponent(targetMonth)}`, {
        cache: "no-store",
      });
      if (res.ok) {
        const next: DashboardData = await res.json();
        setData(next);
      }
    } finally {
      setLoading(false);
    }
  }

  const currency = data.user.currency;
  const needPct = data.income > 0 ? Math.min(100, Math.round((data.needSpend / data.income) * 100)) : 0;
  const wantPct = data.income > 0 ? Math.min(100, Math.round((data.wantSpend / data.income) * 100)) : 0;
  const savePct = data.income > 0 ? Math.min(100, Math.round((data.netSaved / data.income) * 100)) : 0;

  return (
    <div className="space-y-5">
      {/* Header Row */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900">
            Hi, {data.user.name.split(" ")[0]}
          </h1>
          <p className="text-xs sm:text-sm text-slate-500">
            Your monthly money snapshot and savings progress
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div className="flex items-center bg-white border border-slate-200 rounded-xl px-1 py-1 shadow-sm">
            <button
              onClick={() => refresh(shiftMonth(data.month, -1))}
              disabled={loading}
              className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100"
              aria-label="Previous month"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span className="px-2.5 text-xs font-semibold text-slate-700 min-w-[116px] text-center">
              {formatMonthLabel(data.month)}
            </span>
            <button
              onClick={() => refresh(shiftMonth(data.month, 1))}
              disabled={loading}
              className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100"
              aria-label="Next month"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          <button
            onClick={() => {
              setEditingTx(null);
              setModalOpen(true);
            }}
            className="hidden sm:inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold px-4 py-2.5 shadow-sm transition"
          >
            <Plus className="w-4 h-4" />
            Add Expense
          </button>
        </div>
      </div>

      {/* Pending SMS Review Banner */}
      {data.pendingCount > 0 && (
        <Link
          href="/transactions"
          className="flex items-center justify-between gap-3 p-3.5 rounded-2xl border bg-amber-50 border-amber-200 hover:bg-amber-100/70 transition"
        >
          <div className="flex items-center gap-2.5">
            <span className="inline-flex items-center justify-center min-w-[24px] h-6 px-1.5 rounded-full bg-amber-500 text-white text-xs font-bold">
              {data.pendingCount}
            </span>
            <p className="text-xs sm:text-sm font-semibold text-amber-900">
              {data.pendingCount === 1
                ? "1 bank SMS transaction is pending your confirmation"
                : `${data.pendingCount} bank SMS transactions are pending your confirmation`}
            </p>
          </div>
          <span className="inline-flex items-center gap-1 text-xs font-bold text-amber-800 shrink-0">
            Review
            <ArrowRight className="w-3.5 h-3.5" />
          </span>
        </Link>
      )}

      {/* Top Coach Insight Banner */}
      {data.topInsight && (
        <Link
          href="/coach"
          className={`flex items-start sm:items-center justify-between gap-3 p-4 rounded-2xl border transition hover:shadow-sm ${
            data.topInsight.severity === "critical"
              ? "bg-rose-50/80 border-rose-200"
              : data.topInsight.severity === "warning"
                ? "bg-amber-50/80 border-amber-200"
                : data.topInsight.severity === "positive"
                  ? "bg-emerald-50/80 border-emerald-200"
                  : "bg-sky-50/80 border-sky-200"
          }`}
        >
          <div className="flex items-start gap-3">
            <div
              className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                data.topInsight.severity === "critical"
                  ? "bg-rose-100 text-rose-600"
                  : data.topInsight.severity === "warning"
                    ? "bg-amber-100 text-amber-600"
                    : data.topInsight.severity === "positive"
                      ? "bg-emerald-100 text-emerald-600"
                      : "bg-sky-100 text-sky-600"
              }`}
            >
              {data.topInsight.severity === "critical" || data.topInsight.severity === "warning" ? (
                <AlertTriangle className="w-4 h-4" />
              ) : (
                <Sparkles className="w-4 h-4" />
              )}
            </div>
            <div>
              <p className="text-xs font-bold text-slate-900">{data.topInsight.title}</p>
              <p className="text-xs text-slate-600 mt-0.5 line-clamp-2">
                {data.topInsight.action}
              </p>
            </div>
          </div>
          <span className="hidden sm:inline-flex items-center gap-1 text-xs font-semibold text-slate-700 shrink-0">
            Open Coach
            <ArrowRight className="w-3.5 h-3.5" />
          </span>
        </Link>
      )}

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <KpiCard
          label="Monthly Income"
          value={formatMoney(data.income, currency)}
          sub="Actual or target"
          icon={ArrowDownLeft}
          tone="emerald"
        />
        <KpiCard
          label="Living Expenses"
          value={formatMoney(data.expense, currency)}
          sub={`${data.income > 0 ? Math.round((data.expense / data.income) * 100) : 0}% of income`}
          icon={ArrowUpRight}
          tone="orange"
        />
        <KpiCard
          label="Net Saved"
          value={formatMoney(data.netSaved, currency)}
          sub={`Savings rate: ${data.savingsRate}%`}
          icon={PiggyBank}
          tone="sky"
        />
        <KpiCard
          label="Safe Daily Spend"
          value={formatMoney(data.dailySafeToSpend, currency)}
          sub={`${data.daysLeftInMonth} days left`}
          icon={Wallet}
          tone="slate"
        />
      </div>

      {/* 50/30/20 Rule Meter */}
      <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-card">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
          <div>
            <h2 className="text-sm font-bold text-slate-900">Your Money Split vs Ideal Target</h2>
            <p className="text-xs text-slate-500">
              Target ratio: {data.user.needsPct}% Needs / {data.user.wantsPct}% Wants /{" "}
              {data.user.savingsPct}% Savings
            </p>
          </div>
          <Link href="/coach" className="text-xs font-semibold text-emerald-600 hover:underline">
            See savings methods →
          </Link>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <SplitBar
            label="Needs (Essentials)"
            amount={formatMoney(data.needSpend, currency)}
            actualPct={needPct}
            targetPct={data.user.needsPct}
            color="bg-teal-500"
          />
          <SplitBar
            label="Wants (Lifestyle)"
            amount={formatMoney(data.wantSpend, currency)}
            actualPct={wantPct}
            targetPct={data.user.wantsPct}
            color="bg-orange-500"
          />
          <SplitBar
            label="Savings & Goals"
            amount={formatMoney(data.netSaved, currency)}
            actualPct={savePct}
            targetPct={data.user.savingsPct}
            color="bg-emerald-500"
            invertWarning
          />
        </div>
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-card">
          <h2 className="text-sm font-bold text-slate-900 mb-3">Spending by Category</h2>
          <CategoryDonutChart data={data.categoryBreakdown} currency={currency} />
        </div>
        <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-card">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-sm font-bold text-slate-900">6-Month Cashflow Trend</h2>
            <TrendingUp className="w-4 h-4 text-emerald-600" />
          </div>
          <CashflowTrendChart data={data.monthlyTrend} currency={currency} />
        </div>
      </div>

      {/* Recent Transactions + Budget Health */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="lg:col-span-2 bg-white border border-slate-200 rounded-2xl p-5 shadow-card">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-sm font-bold text-slate-900">Recent Transactions</h2>
            <Link href="/transactions" className="text-xs font-semibold text-emerald-600 hover:underline">
              View all →
            </Link>
          </div>
          {data.recentTransactions.length === 0 ? (
            <div className="py-10 text-center">
              <p className="text-sm text-slate-500">No entries for this month yet.</p>
              <button
                onClick={() => {
                  setEditingTx(null);
                  setModalOpen(true);
                }}
                className="mt-3 inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 text-white text-xs font-semibold px-4 py-2"
              >
                <Plus className="w-3.5 h-3.5" />
                Log your first expense
              </button>
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {data.recentTransactions.map((tx) => (
                <button
                  key={tx.id}
                  onClick={() => {
                    setEditingTx(tx);
                    setModalOpen(true);
                  }}
                  className="w-full py-3 flex items-center justify-between gap-3 text-left hover:bg-slate-50 rounded-xl px-2 -mx-2 transition"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-slate-900 truncate">{tx.title}</p>
                    <p className="text-xs text-slate-500">
                      {tx.category} • {tx.paymentMode} • {formatShortDate(tx.txDate)}
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <p
                      className={`text-sm font-bold ${
                        tx.type === "income"
                          ? "text-emerald-600"
                          : tx.bucket === "savings"
                            ? "text-sky-600"
                            : "text-slate-900"
                      }`}
                    >
                      {tx.type === "income" ? "+" : "-"}
                      {formatMoney(tx.amount, currency)}
                    </p>
                    <span className="text-[10px] uppercase tracking-wide font-semibold text-slate-400">
                      {tx.bucket}
                    </span>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-card flex flex-col justify-between gap-4">
          <div>
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-sm font-bold text-slate-900">Top Budget Caps</h2>
              <Link href="/budgets" className="text-xs font-semibold text-emerald-600 hover:underline">
                Manage →
              </Link>
            </div>
            {data.budgetAlerts.length === 0 ? (
              <p className="text-xs text-slate-500 py-4">
                Set monthly category caps in Budgets to get automatic overspend alerts.
              </p>
            ) : (
              <div className="space-y-3">
                {data.budgetAlerts.map((b) => (
                  <div key={b.id}>
                    <div className="flex items-center justify-between text-xs mb-1">
                      <span className="font-medium text-slate-700 truncate">{b.category}</span>
                      <span
                        className={`font-semibold ${
                          b.pct > 100
                            ? "text-rose-600"
                            : b.pct >= 80
                              ? "text-amber-600"
                              : "text-slate-600"
                        }`}
                      >
                        {b.pct}%
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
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
                    <p className="text-[11px] text-slate-400 mt-0.5">
                      {formatMoney(b.spent, currency)} of {formatMoney(b.monthlyLimit, currency)}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="rounded-xl bg-emerald-50 border border-emerald-100 p-3.5">
            <p className="text-[11px] font-semibold text-emerald-700 uppercase tracking-wide">
              Savings Goals ({data.goalCount})
            </p>
            <p className="text-base font-bold text-slate-900 mt-0.5">
              {formatMoney(data.totalGoalSaved, currency)}
              <span className="text-xs font-normal text-slate-500">
                {" "}
                / {formatMoney(data.totalGoalTarget, currency)}
              </span>
            </p>
          </div>
        </div>
      </div>

      {/* Mobile Floating Quick-Add Button */}
      <button
        onClick={() => {
          setEditingTx(null);
          setModalOpen(true);
        }}
        aria-label="Add expense"
        className="sm:hidden fixed right-4 bottom-20 z-30 w-14 h-14 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white shadow-lg flex items-center justify-center active:scale-95 transition"
      >
        <Plus className="w-6 h-6" />
      </button>

      <TransactionModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        onSaved={() => refresh(data.month)}
        currency={currency}
        initialTx={editingTx}
      />
    </div>
  );
}

function KpiCard({
  label,
  value,
  sub,
  icon: Icon,
  tone,
}: {
  label: string;
  value: string;
  sub: string;
  icon: React.ComponentType<{ className?: string }>;
  tone: "emerald" | "orange" | "sky" | "slate";
}) {
  const colors = {
    emerald: "bg-emerald-50 text-emerald-600",
    orange: "bg-orange-50 text-orange-600",
    sky: "bg-sky-50 text-sky-600",
    slate: "bg-slate-100 text-slate-700",
  };
  return (
    <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-card">
      <div className="flex items-center justify-between">
        <span className="text-[11px] sm:text-xs font-medium text-slate-500">{label}</span>
        <span className={`w-7 h-7 rounded-lg flex items-center justify-center ${colors[tone]}`}>
          <Icon className="w-3.5 h-3.5" />
        </span>
      </div>
      <p className="text-lg sm:text-2xl font-bold text-slate-900 mt-2 truncate">{value}</p>
      <p className="text-[11px] text-slate-400 mt-0.5 truncate">{sub}</p>
    </div>
  );
}

function SplitBar({
  label,
  amount,
  actualPct,
  targetPct,
  color,
  invertWarning,
}: {
  label: string;
  amount: string;
  actualPct: number;
  targetPct: number;
  color: string;
  invertWarning?: boolean;
}) {
  const offTrack = invertWarning ? actualPct < targetPct : actualPct > targetPct;
  return (
    <div>
      <div className="flex items-center justify-between text-xs mb-1">
        <span className="font-semibold text-slate-700">{label}</span>
        <span className="font-bold text-slate-900">{amount}</span>
      </div>
      <div className="h-2.5 rounded-full bg-slate-100 overflow-hidden relative">
        <div
          className={`h-full rounded-full transition-all ${offTrack ? "bg-rose-500" : color}`}
          style={{ width: `${Math.min(100, actualPct)}%` }}
        />
      </div>
      <p className={`text-[11px] mt-1 ${offTrack ? "text-rose-600 font-medium" : "text-slate-500"}`}>
        {actualPct}% actual vs {targetPct}% target
      </p>
    </div>
  );
}
