"use client";

import { useState } from "react";
import { CheckCircle2, Download, Loader2, MonitorSmartphone } from "lucide-react";
import { CURRENCIES } from "@/lib/constants";
import type { CurrencyCode, IngestTokenInfo, UserProfile } from "@/lib/types";
import SmsAutomationCard from "./SmsAutomationCard";

export default function SettingsClient({
  initialUser,
  initialTokenInfo,
}: {
  initialUser: UserProfile;
  initialTokenInfo: IngestTokenInfo;
}) {
  const [name, setName] = useState(initialUser.name);
  const [currency, setCurrency] = useState<CurrencyCode>(initialUser.currency);
  const [monthlyIncome, setMonthlyIncome] = useState(String(initialUser.monthlyIncome || ""));
  const [needsPct, setNeedsPct] = useState(initialUser.needsPct);
  const [wantsPct, setWantsPct] = useState(initialUser.wantsPct);
  const [savingsPct, setSavingsPct] = useState(initialUser.savingsPct);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const totalPct = Number(needsPct) + Number(wantsPct) + Number(savingsPct);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setMessage("");

    if (totalPct !== 100) {
      setError(`Your Needs + Wants + Savings ratio must equal 100% (currently ${totalPct}%).`);
      return;
    }

    setSaving(true);
    try {
      const res = await fetch("/api/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          currency,
          monthlyIncome: monthlyIncome ? Number(monthlyIncome) : 0,
          needsPct: Number(needsPct),
          wantsPct: Number(wantsPct),
          savingsPct: Number(savingsPct),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Could not update settings.");
        return;
      }
      setMessage("Settings saved! Your dashboard and savings coach are updated.");
    } catch {
      setError("Network error while saving settings.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6 max-w-3xl">
      <div>
        <h1 className="text-xl sm:text-2xl font-bold text-slate-900">Settings</h1>
        <p className="text-xs sm:text-sm text-slate-500">
          Customize your income target, 50/30/20 rule, currency, and app install
        </p>
      </div>

      <form
        onSubmit={handleSubmit}
        className="bg-white border border-slate-200 rounded-2xl p-6 shadow-card space-y-5"
      >
        <h2 className="text-sm font-bold text-slate-900">Profile &amp; Budget Rule</h2>

        {error && (
          <div className="rounded-xl bg-rose-50 border border-rose-200 px-3.5 py-2.5 text-xs font-medium text-rose-700">
            {error}
          </div>
        )}
        {message && (
          <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-3.5 py-2.5 text-xs font-medium text-emerald-700 flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4" />
            {message}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Display Name</label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-emerald-500"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Email</label>
            <input
              type="email"
              disabled
              value={initialUser.email}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-500"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Currency</label>
            <select
              value={currency}
              onChange={(e) => setCurrency(e.target.value as CurrencyCode)}
              className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm bg-white outline-none focus:border-emerald-500"
            >
              {CURRENCIES.map((c) => (
                <option key={c.code} value={c.code}>
                  {c.label}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Monthly Income Target ({currency})
            </label>
            <input
              type="number"
              min="0"
              step="any"
              value={monthlyIncome}
              onChange={(e) => setMonthlyIncome(e.target.value)}
              placeholder="e.g. 40000"
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-emerald-500"
            />
          </div>
        </div>

        <div className="pt-2 border-t border-slate-100">
          <div className="flex items-center justify-between mb-3">
            <label className="text-xs font-bold text-slate-800">Custom Money-Split Rule</label>
            <span
              className={`text-xs font-semibold ${
                totalPct === 100 ? "text-emerald-600" : "text-rose-600"
              }`}
            >
              Total: {totalPct}%
            </span>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block text-[11px] font-medium text-slate-500 mb-1">Needs %</label>
              <input
                type="number"
                min="10"
                max="80"
                value={needsPct}
                onChange={(e) => setNeedsPct(Number(e.target.value))}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-emerald-500"
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-slate-500 mb-1">Wants %</label>
              <input
                type="number"
                min="5"
                max="70"
                value={wantsPct}
                onChange={(e) => setWantsPct(Number(e.target.value))}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-emerald-500"
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-slate-500 mb-1">Savings %</label>
              <input
                type="number"
                min="5"
                max="75"
                value={savingsPct}
                onChange={(e) => setSavingsPct(Number(e.target.value))}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-emerald-500"
              />
            </div>
          </div>
          <div className="flex flex-wrap gap-2 mt-3">
            {[
              { label: "50 / 30 / 20 (Balanced)", n: 50, w: 30, s: 20 },
              { label: "60 / 20 / 20 (High Fixed)", n: 60, w: 20, s: 20 },
              { label: "40 / 20 / 40 (Fast Saver)", n: 40, w: 20, s: 40 },
            ].map((p) => (
              <button
                key={p.label}
                type="button"
                onClick={() => {
                  setNeedsPct(p.n);
                  setWantsPct(p.w);
                  setSavingsPct(p.s);
                }}
                className="text-[11px] font-semibold px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-emerald-50 hover:text-emerald-700 text-slate-600 transition"
              >
                {p.label}
              </button>
            ))}
          </div>
        </div>

        <button
          type="submit"
          disabled={saving}
          className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-xs font-semibold px-5 py-2.5"
        >
          {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
          Save Settings
        </button>
      </form>

      {/* Bank SMS Automation Card */}
      <SmsAutomationCard initialTokenInfo={initialTokenInfo} currency={currency} />

      {/* Install on Mobile & Windows Guide */}
      <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-card space-y-3">
        <div className="flex items-center gap-2">
          <MonitorSmartphone className="w-5 h-5 text-emerald-600" />
          <h2 className="text-sm font-bold text-slate-900">Install as an App (Mobile &amp; Windows)</h2>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs text-slate-600">
          <div className="rounded-xl bg-slate-50 p-3.5">
            <p className="font-bold text-slate-800 mb-1">Windows (Chrome / Edge)</p>
            <p>Click the install icon in the address bar (or menu → Apps → Install PaisaWise). Launches like a native desktop app.</p>
          </div>
          <div className="rounded-xl bg-slate-50 p-3.5">
            <p className="font-bold text-slate-800 mb-1">Android (Chrome)</p>
            <p>Tap menu (⋮) → &ldquo;Add to Home screen&rdquo; or &ldquo;Install app&rdquo; for full-screen mobile tracking.</p>
          </div>
          <div className="rounded-xl bg-slate-50 p-3.5">
            <p className="font-bold text-slate-800 mb-1">iPhone (Safari)</p>
            <p>Tap Share → &ldquo;Add to Home Screen&rdquo; to pin PaisaWise right next to your apps.</p>
          </div>
        </div>
      </div>

      {/* Data Export */}
      <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-card flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-sm font-bold text-slate-900">Export Your Data</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Download all your expenses and income as a clean CSV file for Excel or backup.
          </p>
        </div>
        <a
          href="/api/export"
          className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold px-4 py-2.5 shrink-0"
        >
          <Download className="w-3.5 h-3.5" />
          Download CSV
        </a>
      </div>
    </div>
  );
}
