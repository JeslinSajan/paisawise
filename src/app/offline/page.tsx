import Link from "next/link";
import { WifiOff } from "lucide-react";

export default function OfflinePage() {
  return (
    <main className="min-h-screen flex items-center justify-center bg-slate-50 px-4">
      <div className="max-w-sm w-full bg-white border border-slate-200 rounded-3xl p-8 text-center shadow-card">
        <div className="w-14 h-14 mx-auto rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center mb-5">
          <WifiOff className="w-7 h-7" />
        </div>
        <h1 className="text-xl font-bold text-slate-900">You&apos;re offline</h1>
        <p className="text-sm text-slate-500 mt-2 leading-relaxed">
          PaisaWise needs an internet connection to sync your expenses safely with your cloud database.
        </p>
        <Link
          href="/"
          className="mt-6 inline-flex items-center justify-center w-full rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold py-2.5 text-sm transition"
        >
          Try again
        </Link>
      </div>
    </main>
  );
}
