# PaisaWise — Smart Expense Tracker & Savings Coach (PWA)

A full-stack **Mobile & Windows** expense tracker with built-in **smart savings & money-control coaching**, built specifically to run on **free cloud platforms (Vercel + Neon PostgreSQL)** with **zero local `node_modules` or heavy installs required**.

---

## Features

- **Cross-Device Installable PWA**: Works as an app on **Android**, **iPhone**, and **Windows** (Edge/Chrome) with real-time cloud sync.
- **Email + Password Auth**: Secure `scrypt` password hashing and database-backed HTTP-only sessions (no extra secret keys required).
- **Overview Dashboard**: Monthly Income, Living Expenses, Net Saved, Savings Rate, **Safe Daily Spend**, **50/30/20 Money Split Meter**, Category Donut Chart, and 6-Month Cashflow Bar Chart.
- **Expenses & Income Manager**: Fast Quick-Add modal, Needs / Wants / Savings buckets, UPI / Card / Bank / Cash modes, recurring flag, search & filters, and **CSV Export** for Excel.
- **Budgets & Savings Goals**: Monthly category budget caps with overspend warnings + Savings Goals with monthly contribution targets and quick deposits.
- **Smart Savings Coach (100% free, no API key)**:
  - **Money Control Score (0–100)**
  - Pace / burn-rate overspend forecast
  - Category spike & budget exceeded alerts
  - **Small Spending Leaks** detector (frequent small UPI / snack / delivery spends)
  - **Pay-Yourself-First** payday auto-transfer calculator
  - **Interactive "What If I Cut Wants?" Simulator** with compound growth projection
  - Library of proven savings methods (50/30/20, Pay Yourself First, 24-Hour Cooling Rule, UPI Envelopes, Zero-Based Budgeting, Step-Up Challenge)
- **Zero-Migration Neon Setup**: Tables auto-create automatically on the first request (`db/schema.sql` is also included for reference).

---

## Free Cloud Deployment Guide (No Local Installs Needed!)

You do **not** need to run `npm install` or `npm run dev` on your laptop. Vercel builds the entire app in the cloud for free.

### Step 1: Upload This Folder to GitHub
1. Create a free account at [github.com](https://github.com) and create a **New Repository** (e.g. `paisawise`).
2. Upload the contents of this folder using either:
   - **Browser upload** (no git install needed): Click **"uploading an existing file"** on GitHub and drag all files/folders except `node_modules` (there are none here!).
   - **Or GitHub Desktop / Git CLI**:
     ```bash
     git init
     git add .
     git commit -m "Initial PaisaWise app"
     git branch -M main
     git remote add origin https://github.com/YOUR_USERNAME/paisawise.git
     git push -u origin main
     ```

### Step 2: Create a Free Neon PostgreSQL Database
1. Sign up at [neon.tech](https://neon.tech) (free tier, no credit card).
2. Click **Create Project** → choose a region close to you (e.g. **Singapore** for India) → click **Create**.
3. Copy your **Connection string** (it looks like `postgresql://neondb_owner:...@ep-xxx.aws.neon.tech/neondb?sslmode=require`).

*(You do not even need to run SQL manually — PaisaWise automatically creates its tables on first visit!)*

### Step 3: Deploy Free on Vercel
1. Sign up at [vercel.com](https://vercel.com) using your GitHub account.
2. Click **Add New → Project** → select your `paisawise` repository.
3. Expand **Environment Variables** and add:
   - **Name**: `DATABASE_URL`
   - **Value**: Paste your Neon connection string from Step 2.
4. Click **Deploy** and wait ~60 seconds.
5. Open your live URL (`https://paisawise-xxx.vercel.app`) and click **Create free account**!

---

## Install as an App on Mobile & Windows

- **Windows (Chrome / Edge)**: Open your Vercel URL → click the **Install icon** in the address bar (or the **Install on Windows** button in the sidebar).
- **Android (Chrome)**: Open your Vercel URL → tap menu (`⋮`) → **Install app** / **Add to Home screen**.
- **iPhone (Safari)**: Open your Vercel URL → tap **Share** → **Add to Home Screen**.

---

## Need to Edit Code Without Laptop Space?
Open your GitHub repository and press `.` (period key) on your keyboard to edit directly in **github.dev (VS Code in browser)** — every commit automatically redeploys on Vercel!

## Tech Stack
- Next.js 14 (App Router) + React 18 + TypeScript
- Tailwind CSS 3 + Recharts + Lucide Icons
- Neon Serverless PostgreSQL (`@neondatabase/serverless`)
- Zod validation + Node `crypto` auth (`scrypt` + DB sessions)
