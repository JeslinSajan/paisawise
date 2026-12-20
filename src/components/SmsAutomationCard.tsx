"use client";

import { useEffect, useState } from "react";
import {
  Check,
  Copy,
  FlaskConical,
  KeyRound,
  Loader2,
  MessageSquareText,
  RefreshCw,
  Send,
  Trash2,
} from "lucide-react";
import { formatMoney } from "@/lib/format";
import type { CurrencyCode, IngestTokenInfo } from "@/lib/types";

interface ParsedPreview {
  isBankTransaction: boolean;
  reason?: string;
  sender?: string;
  type?: "income" | "expense";
  bucket?: string;
  amount?: number;
  merchant?: string;
  category?: string;
  txDate?: string;
  accountLast4?: string;
  paymentMode?: string;
  confidence?: "high" | "medium" | "low";
}

const SAMPLE_SMS = [
  {
    label: "HDFC UPI",
    sender: "AD-HDFCBK-S",
    text: "Rs.450.00 debited from A/c XX1234 on 20-12-26 to VPA swiggy@icici. UPI Ref 412345678901. Avl Bal Rs.12,340.50.",
  },
  {
    label: "SBI Card",
    sender: "VM-SBIINB",
    text: "INR 1,299.00 spent on SBI Credit Card ending 5678 at AMAZON on 20-Dec-26. If not you, call 1800112211.",
  },
  {
    label: "Salary Credit",
    sender: "AX-AXISBK-T",
    text: "Your A/c XX9012 is credited with INR 45,000.00 on 01/12/2026 by ACME TECH SALARY. Avl Bal INR 52,180.00.",
  },
];

export default function SmsAutomationCard({
  initialTokenInfo,
  currency,
}: {
  initialTokenInfo: IngestTokenInfo;
  currency: CurrencyCode;
}) {
  const [tokenInfo, setTokenInfo] = useState<IngestTokenInfo>(initialTokenInfo);
  const [plainToken, setPlainToken] = useState<string | null>(null);
  const [generating, setGenerating] = useState(false);
  const [copiedField, setCopiedField] = useState<string | null>(null);
  const [endpointUrl, setEndpointUrl] = useState("https://paisawise-green.vercel.app/api/ingest");

  // SMS tester state
  const [sampleSender, setSampleSender] = useState(SAMPLE_SMS[0].sender);
  const [sampleText, setSampleText] = useState(SAMPLE_SMS[0].text);
  const [testing, setTesting] = useState(false);
  const [sendingTest, setSendingTest] = useState(false);
  const [testResult, setTestResult] = useState<ParsedPreview | null>(null);
  const [testNotice, setTestNotice] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    if (typeof window !== "undefined") {
      setEndpointUrl(`${window.location.origin}/api/ingest`);
    }
  }, []);

  async function copyText(text: string, field: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedField(field);
      setTimeout(() => setCopiedField(null), 1800);
    } catch {
      // Clipboard fallback ignored
    }
  }

  async function handleGenerateToken() {
    if (
      tokenInfo.hasToken &&
      !window.confirm(
        "Generating a new secret token will immediately invalidate your old token. Continue?"
      )
    ) {
      return;
    }
    setError("");
    setGenerating(true);
    try {
      const res = await fetch("/api/ingest/token", { method: "POST" });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Could not generate token.");
        return;
      }
      setPlainToken(data.token);
      setTokenInfo(data.tokenInfo);
    } finally {
      setGenerating(false);
    }
  }

  async function handleRevokeToken() {
    if (!window.confirm("Revoke your SMS ingest token? Phone automations will stop working.")) {
      return;
    }
    setError("");
    const res = await fetch("/api/ingest/token", { method: "DELETE" });
    if (res.ok) {
      setPlainToken(null);
      setTokenInfo({ hasToken: false, prefix: null, lastUsedAt: null, createdAt: null });
    }
  }

  async function handleTestParse(save: boolean) {
    setError("");
    setTestNotice("");
    if (save) setSendingTest(true);
    else setTesting(true);
    try {
      const res = await fetch("/api/ingest/test", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sender: sampleSender, text: sampleText, save }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Could not test SMS.");
        return;
      }
      setTestResult(data.parsed);
      if (save) {
        if (data.saved) {
          setTestNotice("Saved as pending! Open the Expenses tab to confirm or change category.");
        } else if (data.duplicate) {
          setTestNotice("Duplicate SMS detected — already saved in your account.");
        } else {
          setTestNotice("Not saved because the SMS did not match a valid debit/credit alert.");
        }
      }
    } finally {
      setTesting(false);
      setSendingTest(false);
    }
  }

  const curlSnippet = `curl -X POST "${endpointUrl}" \\
  -H "Content-Type: application/json" \\
  -H "Authorization: Bearer ${plainToken || "YOUR_SECRET_TOKEN"}" \\
  -d '{"sender":"AD-HDFCBK-S","text":"Rs.450 debited from A/c XX1234 on 20-12-26 to VPA swiggy@icici"}'`;

  return (
    <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-card space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
            <MessageSquareText className="w-4 h-4 text-emerald-600" />
            Bank SMS Auto-Ingest (India)
          </h2>
          <p className="text-xs text-slate-500 mt-1">
            Automatically forward bank SMS from Android (MacroDroid / Tasker) or iPhone Shortcuts
            to <code className="text-[11px] bg-slate-100 px-1.5 py-0.5 rounded">POST /api/ingest</code>.
            Parsed entries land as <strong>pending</strong> until you confirm or change category.
          </p>
        </div>
        <span
          className={`text-[10px] font-bold uppercase tracking-wide px-2.5 py-1 rounded-full ${
            tokenInfo.hasToken
              ? "bg-emerald-50 text-emerald-700"
              : "bg-slate-100 text-slate-500"
          }`}
        >
          {tokenInfo.hasToken ? "Token Active" : "Not Configured"}
        </span>
      </div>

      {error && (
        <div className="rounded-xl bg-rose-50 border border-rose-200 px-3.5 py-2.5 text-xs font-medium text-rose-700">
          {error}
        </div>
      )}

      {/* Endpoint & Token Controls */}
      <div className="space-y-3 rounded-xl bg-slate-50 border border-slate-200 p-4">
        <div>
          <p className="text-[11px] font-semibold text-slate-600 mb-1">Webhook Endpoint URL</p>
          <div className="flex items-center gap-2">
            <code className="flex-1 text-xs bg-white border border-slate-200 rounded-lg px-3 py-2 text-slate-800 truncate">
              {endpointUrl}
            </code>
            <button
              type="button"
              onClick={() => copyText(endpointUrl, "url")}
              className="inline-flex items-center gap-1 rounded-lg bg-white border border-slate-200 hover:bg-slate-100 px-2.5 py-2 text-xs font-semibold text-slate-700 shrink-0"
            >
              {copiedField === "url" ? (
                <Check className="w-3.5 h-3.5 text-emerald-600" />
              ) : (
                <Copy className="w-3.5 h-3.5" />
              )}
              {copiedField === "url" ? "Copied" : "Copy"}
            </button>
          </div>
        </div>

        <div className="pt-1">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
            <p className="text-[11px] font-semibold text-slate-600 flex items-center gap-1.5">
              <KeyRound className="w-3.5 h-3.5 text-emerald-600" />
              Secret Ingest Token
            </p>
            {tokenInfo.prefix && !plainToken && (
              <span className="text-[11px] text-slate-500">
                Active: <code className="font-mono">{tokenInfo.prefix}</code>
                {tokenInfo.lastUsedAt
                  ? ` • Last used ${new Date(tokenInfo.lastUsedAt).toLocaleDateString("en-IN")}`
                  : " • Never used yet"}
              </span>
            )}
          </div>

          {plainToken && (
            <div className="mb-3 rounded-xl bg-amber-50 border border-amber-200 p-3 space-y-2">
              <p className="text-[11px] font-semibold text-amber-800">
                Copy this secret token now — for security it won&apos;t be shown again after you
                leave this page.
              </p>
              <div className="flex items-center gap-2">
                <code className="flex-1 text-xs font-mono bg-white border border-amber-200 rounded-lg px-3 py-2 text-slate-900 break-all">
                  {plainToken}
                </code>
                <button
                  type="button"
                  onClick={() => copyText(plainToken, "token")}
                  className="inline-flex items-center gap-1 rounded-lg bg-amber-600 hover:bg-amber-700 text-white px-3 py-2 text-xs font-semibold shrink-0"
                >
                  {copiedField === "token" ? (
                    <Check className="w-3.5 h-3.5" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                  {copiedField === "token" ? "Copied" : "Copy"}
                </button>
              </div>
            </div>
          )}

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={handleGenerateToken}
              disabled={generating}
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-xs font-semibold px-3.5 py-2"
            >
              {generating ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : tokenInfo.hasToken ? (
                <RefreshCw className="w-3.5 h-3.5" />
              ) : (
                <KeyRound className="w-3.5 h-3.5" />
              )}
              {tokenInfo.hasToken ? "Regenerate Token" : "Generate Secret Token"}
            </button>
            {tokenInfo.hasToken && (
              <button
                type="button"
                onClick={handleRevokeToken}
                className="inline-flex items-center gap-1.5 rounded-xl bg-white border border-rose-200 hover:bg-rose-50 text-rose-600 text-xs font-semibold px-3.5 py-2"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Revoke
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Live Rule-Based SMS Tester */}
      <div className="space-y-3 pt-2 border-t border-slate-100">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
            <FlaskConical className="w-4 h-4 text-emerald-600" />
            Test Bank SMS Parser
          </p>
          <div className="flex flex-wrap gap-1.5">
            {SAMPLE_SMS.map((s) => (
              <button
                key={s.label}
                type="button"
                onClick={() => {
                  setSampleSender(s.sender);
                  setSampleText(s.text);
                  setTestResult(null);
                  setTestNotice("");
                }}
                className="text-[11px] font-medium px-2 py-1 rounded-lg bg-slate-100 hover:bg-emerald-50 hover:text-emerald-700 text-slate-600"
              >
                {s.label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          <input
            type="text"
            value={sampleSender}
            onChange={(e) => setSampleSender(e.target.value)}
            placeholder="Sender (e.g. AD-HDFCBK-S)"
            className="rounded-xl border border-slate-200 px-3 py-2 text-xs outline-none focus:border-emerald-500"
          />
          <textarea
            rows={2}
            value={sampleText}
            onChange={(e) => setSampleText(e.target.value)}
            placeholder="Paste an Indian bank debit/credit SMS..."
            className="sm:col-span-2 rounded-xl border border-slate-200 px-3 py-2 text-xs outline-none focus:border-emerald-500 resize-none"
          />
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => handleTestParse(false)}
            disabled={testing || !sampleText.trim()}
            className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 disabled:opacity-60 text-white text-xs font-semibold px-3.5 py-2"
          >
            {testing ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <FlaskConical className="w-3.5 h-3.5" />}
            Test Parse
          </button>
          <button
            type="button"
            onClick={() => handleTestParse(true)}
            disabled={sendingTest || !sampleText.trim()}
            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 disabled:opacity-60 text-emerald-700 text-xs font-semibold px-3.5 py-2"
          >
            {sendingTest ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
            Send to Pending Queue
          </button>
        </div>

        {testNotice && (
          <p className="text-xs font-medium text-emerald-700 bg-emerald-50 border border-emerald-100 rounded-xl px-3 py-2">
            {testNotice}
          </p>
        )}

        {testResult && (
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-xs">
            {testResult.isBankTransaction ? (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                <div>
                  <span className="text-[10px] uppercase text-slate-400 font-semibold block">Type</span>
                  <span className={`font-bold capitalize ${testResult.type === "income" ? "text-emerald-600" : "text-rose-600"}`}>
                    {testResult.type}
                  </span>
                </div>
                <div>
                  <span className="text-[10px] uppercase text-slate-400 font-semibold block">Amount</span>
                  <span className="font-bold text-slate-900">
                    {formatMoney(testResult.amount ?? 0, currency)}
                  </span>
                </div>
                <div>
                  <span className="text-[10px] uppercase text-slate-400 font-semibold block">Merchant</span>
                  <span className="font-semibold text-slate-800">{testResult.merchant}</span>
                </div>
                <div>
                  <span className="text-[10px] uppercase text-slate-400 font-semibold block">Account</span>
                  <span className="font-semibold text-slate-800">
                    {testResult.accountLast4 ? `•••• ${testResult.accountLast4}` : "—"}
                  </span>
                </div>
                <div>
                  <span className="text-[10px] uppercase text-slate-400 font-semibold block">Category</span>
                  <span className="font-semibold text-emerald-700">{testResult.category}</span>
                </div>
                <div>
                  <span className="text-[10px] uppercase text-slate-400 font-semibold block">Bucket</span>
                  <span className="font-semibold capitalize text-slate-700">{testResult.bucket}</span>
                </div>
                <div>
                  <span className="text-[10px] uppercase text-slate-400 font-semibold block">Mode</span>
                  <span className="font-semibold text-slate-700">{testResult.paymentMode}</span>
                </div>
                <div>
                  <span className="text-[10px] uppercase text-slate-400 font-semibold block">Date</span>
                  <span className="font-semibold text-slate-700">{testResult.txDate}</span>
                </div>
              </div>
            ) : (
              <p className="text-amber-700 font-medium">
                Ignored: {testResult.reason || "Did not match bank SMS rules."}
              </p>
            )}
          </div>
        )}
      </div>

      {/* Setup Guide for Phone Automation */}
      <div className="space-y-3 pt-2 border-t border-slate-100">
        <p className="text-xs font-bold text-slate-800">Phone Automation Setup</p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs text-slate-600">
          <div className="rounded-xl bg-slate-50 p-3.5 space-y-1">
            <p className="font-bold text-slate-800">Android (MacroDroid / Tasker)</p>
            <p>
              Trigger: <strong>SMS Received</strong> matching regex{" "}
              <code className="text-[10px] bg-white px-1 py-0.5 rounded border border-slate-200">
                (HDFC|ICICI|SBI|AXIS|KOTAK|BK|UPI)
              </code>
              . Action: <strong>HTTP POST</strong> to the URL above with header{" "}
              <code className="text-[10px] bg-white px-1 py-0.5 rounded border border-slate-200">
                Authorization: Bearer &lt;token&gt;
              </code>{" "}
              and JSON body{" "}
              <code className="text-[10px] bg-white px-1 py-0.5 rounded border border-slate-200">
                {`{"sender":"[sms_number]","text":"[sms_message]"}`}
              </code>
              .
            </p>
          </div>
          <div className="rounded-xl bg-slate-50 p-3.5 space-y-1">
            <p className="font-bold text-slate-800">iPhone (Shortcuts Automation)</p>
            <p>
              Automations → <strong>Message</strong> containing <em>debited</em> or <em>credited</em>{" "}
              → Run Immediately → <strong>Get Contents of URL</strong> (POST JSON) with{" "}
              <code className="text-[10px] bg-white px-1 py-0.5 rounded border border-slate-200">
                Authorization: Bearer &lt;token&gt;
              </code>{" "}
              and body keys <code className="text-[10px]">sender</code> &amp;{" "}
              <code className="text-[10px]">text</code>.
            </p>
          </div>
        </div>

        <div className="relative">
          <pre className="text-[11px] bg-slate-900 text-slate-100 rounded-xl p-3.5 overflow-x-auto leading-relaxed">
            {curlSnippet}
          </pre>
          <button
            type="button"
            onClick={() => copyText(curlSnippet, "curl")}
            className="absolute top-2.5 right-2.5 inline-flex items-center gap-1 rounded-lg bg-white/10 hover:bg-white/20 text-white px-2.5 py-1 text-[10px] font-semibold"
          >
            {copiedField === "curl" ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
            {copiedField === "curl" ? "Copied" : "Copy cURL"}
          </button>
        </div>
      </div>
    </div>
  );
}
