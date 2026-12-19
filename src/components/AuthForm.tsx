"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ArrowRight, CheckCircle2, Loader2, ShieldCheck, Sparkles, Wallet } from "lucide-react";
import { CURRENCIES } from "@/lib/constants";
import type { CurrencyCode } from "@/lib/types";

export default function AuthForm({ mode }: { mode: "login" | "register" }) {
  const router = useRouter();
  const isRegister = mode === "register";

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [currency, setCurrency] = useState<CurrencyCode>("INR");
  const [monthlyIncome, setMonthlyIncome] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const endpoint = isRegister ? "/api/auth/register" : "/api/auth/login";
      const payload = isRegister
        ? {
            name,
            email,
            password,
            currency,
            monthlyIncome: monthlyIncome ? Number(monthlyIncome) : 0,
          }
        : { email, password };

      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Something went wrong. Please try again.");
        return;
      }
      router.push("/");
      router.refresh();
    } catch {
      setError("Network error. Please check your connection and try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-slate-50 flex">
      {/* Left Feature Panel (Windows / Desktop) */}
      <div className="hidden lg:flex lg:w-[46%] bg-gradient-to-br from-emerald-900 via-emerald-800 to-teal-900 text-white p-12 flex-col justify-between">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-white/15 backdrop-blur flex items-center justify-center">
            <Wallet className="w-5 h-5 text-emerald-200" />
          </div>
          <div>
            <p className="text-lg font-bold leading-tight">PaisaWise</p>
            <p className="text-xs text-emerald-200">Mobile &amp; Windows Money Coach</p>
          </div>
        </div>

        <div className="space-y-6">
          <h1 className="text-4xl font-bold leading-tight tracking-tight">
            Control every rupee. Grow real savings effortlessly.
          </h1>
          <p className="text-emerald-100/90 text-sm leading-relaxed max-w-md">
            Track expenses across phone and Windows in real time, monitor your 50/30/20 split, spot
            small spending leaks, and follow proven savings methods — completely free.
          </p>
          <div className="space-y-3 pt-2">
            {[
              { icon: Sparkles, text: "Smart rule-based Savings Coach (no paid AI key needed)" },
              { icon: CheckCircle2, text: "50/30/20 rule, Pay-Yourself-First & 24-Hour Cooling Rule" },
              { icon: ShieldCheck, text: "Encrypted cloud sync on Neon Postgres across all devices" },
            ].map(({ icon: Icon, text }) => (
              <div key={text} className="flex items-center gap-3 text-sm text-emerald-50">
                <span className="w-7 h-7 rounded-lg bg-white/10 flex items-center justify-center shrink-0">
                  <Icon className="w-4 h-4 text-emerald-300" />
                </span>
                <span>{text}</span>
              </div>
            ))}
          </div>
        </div>

        <p className="text-xs text-emerald-200/70">
          Installable PWA — add to your Android home screen, iPhone, or Windows desktop in one tap.
        </p>
      </div>

      {/* Right Auth Card */}
      <div className="flex-1 flex items-center justify-center px-4 py-10">
        <div className="w-full max-w-md">
          <div className="lg:hidden flex items-center justify-center gap-2.5 mb-6">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-emerald-500 to-emerald-700 text-white flex items-center justify-center shadow-sm">
              <Wallet className="w-5 h-5" />
            </div>
            <div>
              <p className="text-lg font-bold text-slate-900 leading-tight">PaisaWise</p>
              <p className="text-[11px] font-medium text-emerald-600">Expense &amp; Savings Coach</p>
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-3xl p-6 sm:p-8 shadow-card">
            <h2 className="text-2xl font-bold text-slate-900">
              {isRegister ? "Create your free account" : "Welcome back"}
            </h2>
            <p className="text-sm text-slate-500 mt-1">
              {isRegister
                ? "Sync your expenses and savings goals on phone and Windows."
                : "Sign in to view your expenses, budgets, and savings coach."}
            </p>

            {error && (
              <div className="mt-4 rounded-xl bg-rose-50 border border-rose-200 px-3.5 py-2.5 text-xs font-medium text-rose-700">
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit} className="mt-5 space-y-4">
              {isRegister && (
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Full name
                  </label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g. Aarav Sharma"
                    className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100"
                  />
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Email address
                </label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Password
                </label>
                <input
                  type="password"
                  required
                  minLength={isRegister ? 6 : 1}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={isRegister ? "At least 6 characters" : "Enter your password"}
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100"
                />
              </div>

              {isRegister && (
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                      Currency
                    </label>
                    <select
                      value={currency}
                      onChange={(e) => setCurrency(e.target.value as CurrencyCode)}
                      className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm bg-white outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100"
                    >
                      {CURRENCIES.map((c) => (
                        <option key={c.code} value={c.code}>
                          {c.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                      Monthly income
                    </label>
                    <input
                      type="number"
                      min="0"
                      step="any"
                      value={monthlyIncome}
                      onChange={(e) => setMonthlyIncome(e.target.value)}
                      placeholder="Optional"
                      className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100"
                    />
                  </div>
                </div>
              )}

              <button
                type="submit"
                disabled={loading}
                className="w-full flex items-center justify-center gap-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white font-semibold py-2.5 text-sm transition shadow-sm"
              >
                {loading ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <>
                    {isRegister ? "Create account" : "Sign in"}
                    <ArrowRight className="w-4 h-4" />
                  </>
                )}
              </button>
            </form>

            <p className="text-center text-xs text-slate-500 mt-5">
              {isRegister ? "Already have an account?" : "New to PaisaWise?"}{" "}
              <Link
                href={isRegister ? "/login" : "/register"}
                className="font-semibold text-emerald-600 hover:text-emerald-700"
              >
                {isRegister ? "Sign in" : "Create free account"}
              </Link>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
