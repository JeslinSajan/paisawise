"use client";

import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { formatCompactMoney, formatMoney } from "@/lib/format";
import type { CategorySlice, CurrencyCode, MonthlyPoint } from "@/lib/types";

export function CategoryDonutChart({
  data,
  currency,
}: {
  data: CategorySlice[];
  currency: CurrencyCode;
}) {
  if (data.length === 0) {
    return (
      <div className="h-60 flex items-center justify-center text-sm text-slate-400 text-center px-6">
        Add your first expense to see your category spending breakdown.
      </div>
    );
  }

  const top = data.slice(0, 6);
  const total = data.reduce((sum, d) => sum + d.amount, 0);

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-center">
      <div className="h-56 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={top}
              dataKey="amount"
              nameKey="category"
              cx="50%"
              cy="50%"
              innerRadius={56}
              outerRadius={84}
              paddingAngle={2}
            >
              {top.map((entry) => (
                <Cell key={entry.category} fill={entry.color} stroke="none" />
              ))}
            </Pie>
            <Tooltip
              cursor={false}
              formatter={(value) => formatMoney(Number(value), currency)}
              contentStyle={{
                backgroundColor: "#ffffff",
                borderRadius: "12px",
                border: "1px solid #e2e8f0",
                boxShadow: "0 10px 25px -5px rgba(15, 23, 42, 0.08)",
                fontSize: "12px",
                padding: "8px 12px",
              }}
            />
          </PieChart>
        </ResponsiveContainer>
      </div>
      <div className="space-y-2.5">
        {top.map((item) => {
          const pct = total > 0 ? Math.round((item.amount / total) * 100) : 0;
          return (
            <div key={item.category} className="flex items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-2 min-w-0">
                <span
                  className="w-2.5 h-2.5 rounded-full shrink-0"
                  style={{ backgroundColor: item.color }}
                />
                <span className="text-slate-700 font-medium truncate">{item.category}</span>
              </div>
              <div className="text-right shrink-0">
                <span className="font-semibold text-slate-900">
                  {formatMoney(item.amount, currency)}
                </span>
                <span className="text-slate-400 ml-1.5">{pct}%</span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function CashflowTrendChart({
  data,
  currency,
}: {
  data: MonthlyPoint[];
  currency: CurrencyCode;
}) {
  const hasData = data.some((d) => d.income > 0 || d.expense > 0 || d.saved > 0);

  if (!hasData) {
    return (
      <div className="h-60 flex items-center justify-center text-sm text-slate-400 text-center px-6">
        Add income or expenses to see your 6-month cashflow trend.
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-4 text-[11px] font-medium text-slate-600">
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
          Income
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-orange-500" />
          Expense
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-sky-500" />
          Saved
        </span>
      </div>

      <div className="h-52 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart
            data={data}
            barGap={4}
            barCategoryGap="24%"
            margin={{ top: 8, right: 4, left: -12, bottom: 0 }}
          >
            <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" vertical={false} />
            <XAxis
              dataKey="label"
              axisLine={false}
              tickLine={false}
              tickMargin={8}
              tick={{ fontSize: 12, fill: "#64748b", fontWeight: 500 }}
            />
            <YAxis
              axisLine={false}
              tickLine={false}
              tick={{ fontSize: 11, fill: "#94a3b8" }}
              tickFormatter={(v) => formatCompactMoney(Number(v), currency)}
            />
            <Tooltip
              cursor={false}
              formatter={(value, name) => [
                formatMoney(Number(value), currency),
                String(name).charAt(0).toUpperCase() + String(name).slice(1),
              ]}
              labelStyle={{
                fontWeight: 700,
                color: "#0f172a",
                marginBottom: "4px",
              }}
              contentStyle={{
                backgroundColor: "#ffffff",
                borderRadius: "12px",
                border: "1px solid #e2e8f0",
                boxShadow: "0 10px 25px -5px rgba(15, 23, 42, 0.08)",
                fontSize: "12px",
                padding: "10px 12px",
              }}
            />
            <Bar
              dataKey="income"
              name="Income"
              fill="#10b981"
              radius={[6, 6, 0, 0]}
              maxBarSize={18}
              activeBar={false}
            />
            <Bar
              dataKey="expense"
              name="Expense"
              fill="#f97316"
              radius={[6, 6, 0, 0]}
              maxBarSize={18}
              activeBar={false}
            />
            <Bar
              dataKey="saved"
              name="Saved"
              fill="#0ea5e9"
              radius={[6, 6, 0, 0]}
              maxBarSize={18}
              activeBar={false}
            />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
