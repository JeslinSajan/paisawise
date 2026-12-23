"use client";

import { useState } from "react";
import {
  AlertTriangle,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  Lightbulb,
  ShieldCheck,
  Sliders,
  Sparkles,
  TrendingUp,
  Trophy,
} from "lucide-react";
import { formatCompactMoney, formatMoney, formatMonthLabel } from "@/lib/format";
import type { ChallengeData, CoachData } from "@/lib/types";
import ChallengeCard from "./ChallengeCard";

type CoachTab = "overview" | "challenge" | "simulator" | "methods";

export default function CoachClient({
  initialData,
  initialChallenge,
}: {
  initialData: CoachData;
  initialChallenge: ChallengeData;
}) {
  const [data] = useState<CoachData>(initialData);
  const [challenge, setChallenge] = useState<ChallengeData>(initialChallenge);
  const [activeTab, setActiveTab] = useState<CoachTab>("overview");
  const [openInsightId, setOpenInsightId] = useState<string | null>(
    initialData.insights[0]?.id ?? null
  );
  const [openMethodId, setOpenMethodId] = useState<string | null>(null);

  const [cutPercent, setCutPercent] = useState(20);
  const [annualReturn, setAnnualReturn] = useState(7);
  const [years, setYears] = useState(5);

  const currency = data.user.currency;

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
  const totalContributed = monthlySavedExtra * years * 12;
  const r = annualReturn / 100 / 12;
  const n = years * 12;
  const futureValue =
    r > 0
      ? Math.round(monthlySavedExtra * (((Math.pow(1 + r, n) - 1) / r) * (1 + r)))
      : totalContributed;
  const growthEarned = Math.max(0, futureValue - totalContributed);
  const contributedPct = futureValue > 0 ? Math.round((totalContributed / futureValue) * 100) : 100;

  const challengePct = Math.min(
    100,
    Math.round((challenge.totalSaved / challenge.profile.targetAmount) * 100)
  );

  // SVG score ring geometry
  const radius = 44;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference * (1 - Math.min(100, Math.max(0, data.healthScore)) / 100);

  return (
    <div className="space-y-5">
      {/* Compact Header */}
      <div className="flex items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900 flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-emerald-600" />
            Coach
          </h1>
          <p className="text-xs text-slate-500">{formatMonthLabel(data.month)}</p>
        </div>
        <span className="text-[11px] font-semibold px-3 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-100">
          {data.healthLabel}
        </span>
      </div>

      {/* Sleek Hero: Score Ring + 4 Ultra-Crisp Metrics */}
      <div className="bg-gradient-to-br from-slate-900 via-emerald-950 to-teal-950 text-white rounded-3xl p-5 sm:p-6 shadow-card space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center gap-5">
          {/* Score Ring */}
          <div className="flex items-center gap-4 shrink-0">
            <div className="relative w-28 h-28 flex items-center justify-center">
              <svg className="w-28 h-28 -rotate-90" viewBox="0 0 112 112">
                <circle
                  cx="56"
                  cy="56"
                  r={radius}
                  stroke="rgba(255,255,255,0.14)"
                  strokeWidth="10"
                  fill="none"
                />
                <circle
                  cx="56"
                  cy="56"
                  r={radius}
                  stroke="#34d399"
                  strokeWidth="10"
                  strokeLinecap="round"
                  fill="none"
                  strokeDasharray={circumference}
                  strokeDashoffset={dashOffset}
                />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <span className="text-3xl font-bold leading-none">{data.healthScore}</span>
                <span className="text-[10px] text-emerald-200/80 mt-0.5">/ 100</span>
              </div>
            </div>
            <div className="sm:hidden">
              <p className="text-xs uppercase tracking-wider text-emerald-300 font-semibold">
                Money Score
              </p>
              <p className="text-lg font-bold mt-0.5">{data.healthLabel}</p>
            </div>
          </div>

          {/* 4 Minimal Stat Tiles */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 flex-1">
            <HeroStat
              icon={ShieldCheck}
              label="Auto-Save Target"
              value={formatCompactMoney(data.payYourselfFirstAmount, currency)}
            />
            <HeroStat
              icon={TrendingUp}
              label="Est. Month-End"
              value={formatCompactMoney(data.projectedMonthEndSpend, currency)}
            />
            <HeroStat
              icon={Lightbulb}
              label="Emergency Fund"
              value={`${data.emergencyFundMonths}/6 mo`}
            />
            <HeroStat
              icon={AlertTriangle}
              label={`Leaks (${data.smallLeakCount})`}
              value={formatCompactMoney(data.smallLeakTotal, currency)}
            />
          </div>
        </div>

        {/* Compact Score Breakdown Pills */}
        <div className="flex flex-wrap gap-2 pt-3 border-t border-white/10">
          {data.scoreBreakdown.map((item) => (
            <span
              key={item.label}
              className="text-[11px] px-2.5 py-1 rounded-full bg-white/10 text-emerald-50 font-medium"
            >
              {item.label} <strong className="text-emerald-300">{item.score}</strong>
              <span className="opacity-60">/{item.max}</span>
            </span>
          ))}
        </div>
      </div>

      {/* Segmented Navigation Tabs */}
      <div className="grid grid-cols-4 bg-white border border-slate-200 rounded-2xl p-1 shadow-sm">
        {[
          { id: "overview", label: "Overview", icon: Sparkles },
          { id: "challenge", label: "₹1L Plan", icon: Trophy },
          { id: "simulator", label: "Simulate", icon: Sliders },
          { id: "methods", label: "Methods", icon: BookOpen },
        ].map(({ id, label, icon: Icon }) => {
          const active = activeTab === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => setActiveTab(id as CoachTab)}
              className={`flex items-center justify-center gap-1.5 py-2.5 px-2 rounded-xl text-xs font-semibold transition ${
                active
                  ? "bg-emerald-600 text-white shadow-sm"
                  : "text-slate-600 hover:bg-slate-50"
              }`}
            >
              <Icon className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">{label}</span>
            </button>
          );
        })}
      </div>

      {/* TAB 1: OVERVIEW */}
      {activeTab === "overview" && (
        <div className="space-y-4">
          {/* Actionable Insights Accordion */}
          <div className="bg-white border border-slate-200 rounded-3xl p-5 shadow-card">
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-sm font-bold text-slate-900">Action Plan</h2>
              <span className="text-[11px] font-medium text-slate-400">
                Tap any item for details
              </span>
            </div>
            <div className="divide-y divide-slate-100">
              {data.insights.slice(0, 6).map((ins) => {
                const open = openInsightId === ins.id;
                return (
                  <button
                    key={ins.id}
                    type="button"
                    onClick={() => setOpenInsightId(open ? null : ins.id)}
                    className="w-full py-3.5 text-left transition"
                  >
                    <div className="flex items-center gap-3">
                      <span
                        className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${
                          ins.severity === "critical"
                            ? "bg-rose-50 text-rose-600"
                            : ins.severity === "warning"
                              ? "bg-amber-50 text-amber-600"
                              : ins.severity === "positive"
                                ? "bg-emerald-50 text-emerald-600"
                                : "bg-sky-50 text-sky-600"
                        }`}
                      >
                        {ins.severity === "critical" || ins.severity === "warning" ? (
                          <AlertTriangle className="w-4 h-4" />
                        ) : ins.severity === "positive" ? (
                          <CheckCircle2 className="w-4 h-4" />
                        ) : (
                          <Lightbulb className="w-4 h-4" />
                        )}
                      </span>
                      <div className="flex-1 min-w-0">
                        <p className="text-xs sm:text-sm font-bold text-slate-900 truncate">
                          {ins.title}
                        </p>
                        {!open && (
                          <p className="text-[11px] text-slate-500 truncate mt-0.5">{ins.action}</p>
                        )}
                      </div>
                      {ins.impactMonthly > 0 && (
                        <span className="hidden sm:inline-flex text-[11px] font-bold px-2.5 py-1 rounded-full bg-slate-100 text-slate-700 shrink-0">
                          {formatCompactMoney(ins.impactMonthly, currency)}/mo
                        </span>
                      )}
                      <ChevronDown
                        className={`w-4 h-4 text-slate-400 shrink-0 transition-transform ${
                          open ? "rotate-180" : ""
                        }`}
                      />
                    </div>
                    {open && (
                      <div className="pl-11 pr-2 pt-2.5 space-y-1.5">
                        <p className="text-xs text-slate-600 leading-relaxed">{ins.description}</p>
                        <p className="text-xs font-semibold text-emerald-700">→ {ins.action}</p>
                      </div>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* 2 Clean Quick-Launch Teaser Cards */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <button
              type="button"
              onClick={() => setActiveTab("challenge")}
              className="bg-white border border-emerald-200 hover:border-emerald-400 rounded-3xl p-5 shadow-card text-left transition group space-y-3"
            >
              <div className="flex items-center justify-between">
                <div className="w-10 h-10 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
                  <Trophy className="w-5 h-5" />
                </div>
                <ArrowRight className="w-4 h-4 text-slate-400 group-hover:text-emerald-600 group-hover:translate-x-0.5 transition" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-slate-900">100-Day ₹1L Challenge</h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  {challenge.slotsDone}/100 slots • {formatMoney(challenge.totalSaved, currency)} saved
                </p>
              </div>
              <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                <div
                  className="h-full rounded-full bg-emerald-500"
                  style={{ width: `${challengePct}%` }}
                />
              </div>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab("simulator")}
              className="bg-white border border-slate-200 hover:border-emerald-400 rounded-3xl p-5 shadow-card text-left transition group space-y-3"
            >
              <div className="flex items-center justify-between">
                <div className="w-10 h-10 rounded-2xl bg-sky-50 text-sky-600 flex items-center justify-center">
                  <Sliders className="w-5 h-5" />
                </div>
                <ArrowRight className="w-4 h-4 text-slate-400 group-hover:text-emerald-600 group-hover:translate-x-0.5 transition" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-slate-900">What-If Savings Simulator</h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Cut 20% wants →{" "}
                  <strong className="text-emerald-700">
                    {formatCompactMoney(futureValue, currency)}
                  </strong>{" "}
                  in {years} yrs
                </p>
              </div>
              <div className="flex gap-1 h-2 rounded-full overflow-hidden">
                <div className="bg-emerald-500" style={{ width: `${contributedPct}%` }} />
                <div className="bg-sky-400 flex-1" />
              </div>
            </button>
          </div>
        </div>
      )}

      {/* TAB 2: 100-DAY ₹1L CHALLENGE */}
      {activeTab === "challenge" && (
        <ChallengeCard
          initialData={challenge}
          currency={currency}
          onDataChange={setChallenge}
        />
      )}

      {/* TAB 3: SIMULATOR */}
      {activeTab === "simulator" && (
        <div className="bg-white border border-slate-200 rounded-3xl p-5 sm:p-6 shadow-card space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-bold text-slate-900">Savings Simulator</h2>
              <p className="text-xs text-slate-500">
                Base flexible spend: {formatMoney(baseCuttable, currency)}/mo
              </p>
            </div>
            <div className="text-right">
              <p className="text-[10px] uppercase font-semibold text-emerald-700">
                In {years} Years
              </p>
              <p className="text-2xl sm:text-3xl font-bold text-emerald-700">
                {formatMoney(futureValue, currency)}
              </p>
            </div>
          </div>

          {/* Visual Stacked Bar */}
          <div className="space-y-2">
            <div className="h-4 rounded-full bg-slate-100 overflow-hidden flex">
              <div
                className="bg-emerald-500 transition-all"
                style={{ width: `${contributedPct}%` }}
              />
              <div className="bg-sky-400 flex-1 transition-all" />
            </div>
            <div className="flex flex-wrap justify-between gap-2 text-xs">
              <span className="inline-flex items-center gap-1.5 text-slate-600">
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
                Saved: <strong>{formatMoney(totalContributed, currency)}</strong>
              </span>
              <span className="inline-flex items-center gap-1.5 text-slate-600">
                <span className="w-2.5 h-2.5 rounded-full bg-sky-400" />
                Growth: <strong>{formatMoney(growthEarned, currency)}</strong>
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-center">
            <div className="space-y-5">
              <div>
                <div className="flex justify-between text-xs font-semibold mb-1.5">
                  <span className="text-slate-700">Cut Wants by</span>
                  <span className="text-emerald-700">{cutPercent}%</span>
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
                <div className="flex justify-between text-xs font-semibold mb-1.5">
                  <span className="text-slate-700">Annual Return</span>
                  <span className="text-emerald-700">{annualReturn}% p.a.</span>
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
                <div className="flex justify-between text-xs font-semibold mb-1.5">
                  <span className="text-slate-700">Duration</span>
                  <span className="text-emerald-700">{years} years</span>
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

            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-2xl bg-slate-50 border border-slate-100 p-4">
                <p className="text-[10px] uppercase font-semibold text-slate-400">Per Month</p>
                <p className="text-xl font-bold text-slate-900 mt-1">
                  {formatMoney(monthlySavedExtra, currency)}
                </p>
              </div>
              <div className="rounded-2xl bg-slate-50 border border-slate-100 p-4">
                <p className="text-[10px] uppercase font-semibold text-slate-400">Per Year</p>
                <p className="text-xl font-bold text-emerald-700 mt-1">
                  {formatMoney(yearlySaved, currency)}
                </p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: PROVEN METHODS (Compact Accordions) */}
      {activeTab === "methods" && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {data.methods.map((m) => {
            const open = openMethodId === m.id;
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => setOpenMethodId(open ? null : m.id)}
                className="bg-white border border-slate-200 hover:border-emerald-300 rounded-2xl p-4 shadow-card text-left transition space-y-2"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="text-[10px] font-bold uppercase tracking-wide px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700">
                      {m.badge}
                    </span>
                    <h3 className="text-sm font-bold text-slate-900 mt-2">{m.name}</h3>
                    <p className="text-[11px] font-semibold text-slate-500 mt-0.5">
                      {m.rulePreview}
                    </p>
                  </div>
                  <ChevronDown
                    className={`w-4 h-4 text-slate-400 shrink-0 mt-1 transition-transform ${
                      open ? "rotate-180" : ""
                    }`}
                  />
                </div>
                {open && (
                  <div className="pt-2.5 border-t border-slate-100 space-y-1.5">
                    <p className="text-xs text-slate-600 leading-relaxed">{m.howItWorks}</p>
                    <p className="text-[11px] font-medium text-emerald-700">Best for: {m.bestFor}</p>
                  </div>
                )}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

function HeroStat({
  icon: Icon,
  label,
  value,
}: {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  value: string;
}) {
  return (
    <div className="rounded-2xl bg-white/10 backdrop-blur-sm border border-white/10 px-3.5 py-3">
      <div className="flex items-center gap-1.5 text-emerald-200/80 mb-1">
        <Icon className="w-3.5 h-3.5" />
        <span className="text-[10px] font-semibold uppercase tracking-wide truncate">{label}</span>
      </div>
      <p className="text-base sm:text-lg font-bold text-white truncate">{value}</p>
    </div>
  );
}
