"use client";

import { useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Lightbulb,
  ShieldCheck,
  Sliders,
  Sparkles,
  TrendingUp,
} from "lucide-react";
import { formatMoney, formatMonthLabel } from "@/lib/format";
import type { ChallengeData, CoachData } from "@/lib/types";
import ChallengeCard from "./ChallengeCard";

export default function CoachClient({
  initialData,
  initialChallenge,
}: {
  initialData: CoachData;
  initialChallenge: ChallengeData;
}) {
  const [data] = useState<CoachData>(initialData);
  const [cutPercent, setCutPercent] = useState(20);
  const [annualReturn, setAnnualReturn] = useState(7);
  const [years, setYears] = useState(5);

  const currency = data.user.currency;

  // Interactive "What if I cut Wants?" simulator
  const baseCuttable =
    data.wantSpend > 0
      ? data.wantSpend
      : data.effectiveIncome > 0
        ? data.effectiveIncome * 0.25
        : currency === "INR"
          ? 8000
          : 300;
  const monthlySavedExtra = Math.round((baseCuttable * cutPercent) / 100);
  const yearlySaved = monthlySavedExtra * 12;

  // Future value of monthly SIP annuity
  const r = annualReturn / 100 / 12;
  const n = years * 12;
  const futureValue =
    r > 0
      ? Math.round(monthlySavedExtra * (((Math.pow(1 + r, n) - 1) / r) * (1 + r)))
      : monthlySavedExtra * n;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900 flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-emerald-600" />
            Smart Savings Coach
          </h1>
          <p className="text-xs sm:text-sm text-slate-500">
            Rule-based money analysis for {formatMonthLabel(data.month)} — 100% free, zero API keys
          </p>
        </div>
      </div>

      {/* Health Score + Quick Coach Metrics */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="bg-gradient-to-br from-emerald-900 via-emerald-800 to-teal-900 text-white rounded-3xl p-6 shadow-card">
          <p className="text-xs font-semibold uppercase tracking-wider text-emerald-200">
            Money Control Score
          </p>
          <div className="flex items-end gap-3 mt-3">
            <span className="text-5xl font-bold">{data.healthScore}</span>
            <span className="text-lg text-emerald-200 mb-1">/ 100</span>
          </div>
          <p className="inline-block mt-3 text-xs font-semibold bg-white/15 px-3 py-1 rounded-full">
            {data.healthLabel}
          </p>
          <div className="mt-5 space-y-2">
            {data.scoreBreakdown.map((item) => (
              <div key={item.label}>
                <div className="flex justify-between text-[11px] text-emerald-100 mb-0.5">
                  <span>{item.label}</span>
                  <span>
                    {item.score}/{item.max}
                  </span>
                </div>
                <div className="h-1.5 rounded-full bg-white/15 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-emerald-300"
                    style={{ width: `${Math.round((item.score / item.max) * 100)}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="lg:col-span-2 grid grid-cols-1 sm:grid-cols-2 gap-4">
          <CoachMetricCard
            icon={ShieldCheck}
            title="Pay-Yourself-First Transfer"
            value={formatMoney(data.payYourselfFirstAmount, currency)}
            desc={`Auto-move this on payday to hit your ${data.user.savingsPct}% savings goal effortlessly.`}
          />
          <CoachMetricCard
            icon={TrendingUp}
            title="Projected Month-End Spend"
            value={formatMoney(data.projectedMonthEndSpend, currency)}
            desc={
              data.effectiveIncome > 0
                ? `Against ${formatMoney(data.effectiveIncome, currency)} monthly income.`
                : "Add monthly income in Settings for accurate forecasting."
            }
          />
          <CoachMetricCard
            icon={Lightbulb}
            title="Emergency Fund Buffer"
            value={`${data.emergencyFundMonths} / 6 months`}
            desc={`Target: ${formatMoney(data.emergencyFundTarget, currency)} kept in liquid savings / FD / liquid fund.`}
          />
          <CoachMetricCard
            icon={AlertTriangle}
            title="Small Spending Leaks"
            value={formatMoney(data.smallLeakTotal, currency)}
            desc={`${data.smallLeakCount} small 'Want' purchases this month — easy wins to trim.`}
          />
        </div>
      </div>

      {/* 100-Day ₹1,01,000 Any-Order Challenge */}
      <ChallengeCard initialData={initialChallenge} currency={currency} />

      {/* Personalized Action Plan */}
      <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-card">
        <h2 className="text-sm font-bold text-slate-900 mb-4">
          Personalized Money-Control Insights ({data.insights.length})
        </h2>
        <div className="space-y-3">
          {data.insights.map((ins) => (
            <div
              key={ins.id}
              className={`rounded-2xl border p-4 flex items-start gap-3 ${
                ins.severity === "critical"
                  ? "bg-rose-50/70 border-rose-200"
                  : ins.severity === "warning"
                    ? "bg-amber-50/70 border-amber-200"
                    : ins.severity === "positive"
                      ? "bg-emerald-50/70 border-emerald-200"
                      : "bg-sky-50/60 border-sky-200"
              }`}
            >
              <div className="mt-0.5 shrink-0">
                {ins.severity === "critical" || ins.severity === "warning" ? (
                  <AlertTriangle
                    className={`w-4 h-4 ${
                      ins.severity === "critical" ? "text-rose-600" : "text-amber-600"
                    }`}
                  />
                ) : ins.severity === "positive" ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                ) : (
                  <Lightbulb className="w-4 h-4 text-sky-600" />
                )}
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-sm font-bold text-slate-900">{ins.title}</p>
                  {ins.impactMonthly > 0 && (
                    <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-white/80 text-slate-700 border border-slate-200">
                      Impact: {formatMoney(ins.impactMonthly, currency)}/mo
                    </span>
                  )}
                </div>
                <p className="text-xs text-slate-600 mt-1 leading-relaxed">{ins.description}</p>
                <p className="text-xs font-semibold text-slate-800 mt-2">
                  Next step: <span className="font-medium text-slate-700">{ins.action}</span>
                </p>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Interactive Savings Simulator */}
      <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-card">
        <div className="flex items-center gap-2 mb-1">
          <Sliders className="w-4 h-4 text-emerald-600" />
          <h2 className="text-sm font-bold text-slate-900">
            &ldquo;What If I Cut Wants?&rdquo; Savings Simulator
          </h2>
        </div>
        <p className="text-xs text-slate-500 mb-5">
          Based on {formatMoney(baseCuttable, currency)}/month in flexible lifestyle spending
        </p>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-center">
          <div className="space-y-4">
            <div>
              <div className="flex justify-between text-xs font-semibold text-slate-700 mb-1">
                <span>Reduce Wants spending by</span>
                <span className="text-emerald-600">{cutPercent}%</span>
              </div>
              <input
                type="range"
                min="5"
                max="60"
                step="5"
                value={cutPercent}
                onChange={(e) => setCutPercent(Number(e.target.value))}
                className="w-full accent-emerald-600"
              />
            </div>

            <div>
              <div className="flex justify-between text-xs font-semibold text-slate-700 mb-1">
                <span>Expected yearly return (RD / MF / Index)</span>
                <span className="text-emerald-600">{annualReturn}% p.a.</span>
              </div>
              <input
                type="range"
                min="0"
                max="14"
                step="1"
                value={annualReturn}
                onChange={(e) => setAnnualReturn(Number(e.target.value))}
                className="w-full accent-emerald-600"
              />
            </div>

            <div>
              <div className="flex justify-between text-xs font-semibold text-slate-700 mb-1">
                <span>Time horizon</span>
                <span className="text-emerald-600">{years} years</span>
              </div>
              <input
                type="range"
                min="1"
                max="20"
                step="1"
                value={years}
                onChange={(e) => setYears(Number(e.target.value))}
                className="w-full accent-emerald-600"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-1 gap-3">
            <div className="rounded-2xl bg-slate-50 border border-slate-200 p-4">
              <p className="text-[11px] font-medium text-slate-500">Extra Saved / Month</p>
              <p className="text-xl font-bold text-slate-900 mt-0.5">
                {formatMoney(monthlySavedExtra, currency)}
              </p>
            </div>
            <div className="rounded-2xl bg-slate-50 border border-slate-200 p-4">
              <p className="text-[11px] font-medium text-slate-500">Saved in 1 Year</p>
              <p className="text-xl font-bold text-emerald-700 mt-0.5">
                {formatMoney(yearlySaved, currency)}
              </p>
            </div>
            <div className="rounded-2xl bg-emerald-50 border border-emerald-200 p-4">
              <p className="text-[11px] font-medium text-emerald-700">
                Projected Value in {years} Years ({annualReturn}% p.a.)
              </p>
              <p className="text-2xl font-bold text-emerald-800 mt-0.5">
                {formatMoney(futureValue, currency)}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Proven Savings Methods Library */}
      <div>
        <h2 className="text-base font-bold text-slate-900 mb-3">
          Proven Savings &amp; Money-Control Methods
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {data.methods.map((m) => (
            <div
              key={m.id}
              className="bg-white border border-slate-200 rounded-2xl p-5 shadow-card flex flex-col justify-between gap-3"
            >
              <div>
                <div className="flex items-center justify-between gap-2 mb-2">
                  <span className="text-[10px] font-bold uppercase tracking-wide px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700">
                    {m.badge}
                  </span>
                </div>
                <h3 className="text-sm font-bold text-slate-900">{m.name}</h3>
                <p className="text-xs font-medium text-emerald-700 mt-0.5">{m.tagline}</p>
                <p className="text-xs text-slate-600 mt-2.5 leading-relaxed">{m.howItWorks}</p>
              </div>
              <div className="pt-3 border-t border-slate-100 space-y-1">
                <p className="text-[11px] font-semibold text-slate-800">{m.rulePreview}</p>
                <p className="text-[11px] text-slate-400">Best for: {m.bestFor}</p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function CoachMetricCard({
  icon: Icon,
  title,
  value,
  desc,
}: {
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  value: string;
  desc: string;
}) {
  return (
    <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-card">
      <div className="w-8 h-8 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center mb-3">
        <Icon className="w-4 h-4" />
      </div>
      <p className="text-xs font-medium text-slate-500">{title}</p>
      <p className="text-xl font-bold text-slate-900 mt-1">{value}</p>
      <p className="text-[11px] text-slate-500 mt-1.5 leading-relaxed">{desc}</p>
    </div>
  );
}
