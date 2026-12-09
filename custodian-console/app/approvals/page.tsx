"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useSession, signIn } from "next-auth/react";

type AnomalySignal = { code: string; severity: string; label: string; detail: string };

type Run = {
  thread_id: string;
  task_state: string | null;
  invoice_id: string | null;
  extraction: { vendor?: string; total?: number; date?: string } | null;
  anomalies?: { is_anomalous?: boolean; anomaly_score?: number; signals?: AnomalySignal[] } | null;
  risk?: { risk_level?: string; risk_score?: number };
  next: string[];
};

const RISK_STYLE: Record<string, string> = {
  high: "border-red-700/70 bg-red-950/70 text-red-200",
  medium: "border-amber-700/70 bg-amber-950/70 text-amber-200",
  low: "border-emerald-700/70 bg-emerald-950/70 text-emerald-200",
};

export default function ApprovalsPage() {
  const { status } = useSession();
  const [runs, setRuns] = useState<Run[] | null>(null);

  async function load() {
    const res = await fetch("/api/runs");
    const data = await res.json();
    setRuns((data.runs ?? []).filter((r: Run) => r.next.includes("human_review")));
  }

  useEffect(() => {
    load();
    const id = setInterval(load, 5000);
    return () => clearInterval(id);
  }, []);

  if (status === "loading") return <p className="text-neutral-400">Loading session...</p>;

  if (status !== "authenticated") {
    return (
      <div className="flex flex-col gap-4">
        <h1 className="text-xl font-semibold">Human Approval Queue</h1>
        <p className="text-neutral-400">Sign in with a controller or cfo-approver account to review escalated payments.</p>
        <button onClick={() => signIn("keycloak")} className="w-fit rounded bg-white px-4 py-2 text-sm font-medium text-black">
          Sign in with Keycloak
        </button>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-white">Human Approval Queue</h1>
          <p className="mt-1 text-sm text-slate-400">
            Invoices paused by risk scoring, anomaly detection, or policy thresholds awaiting finance review.
          </p>
        </div>
        {runs && (
          <span className="rounded-full border border-amber-700/60 bg-amber-950/50 px-3 py-1 text-xs font-medium text-amber-200">
            {runs.length} Pending Review
          </span>
        )}
      </div>

      {runs === null ? (
        <p className="text-sm text-slate-400">Loading approval queue...</p>
      ) : runs.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-800 p-8 text-center text-sm text-slate-400">
          No invoices currently waiting for human review.
        </div>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-slate-800 bg-slate-900/40">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-800 bg-slate-900/80 text-left text-xs font-medium uppercase tracking-wider text-slate-400">
                <th className="px-4 py-3">Invoice ID</th>
                <th className="px-4 py-3">Vendor</th>
                <th className="px-4 py-3">Date</th>
                <th className="px-4 py-3 text-right">Amount</th>
                <th className="px-4 py-3">Risk</th>
                <th className="px-4 py-3">Anomalies</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {runs.map((r) => (
                <tr key={r.thread_id} className="transition hover:bg-slate-900/60">
                  <td className="px-4 py-3 font-mono text-xs text-blue-300">{r.invoice_id ?? r.thread_id}</td>
                  <td className="px-4 py-3 font-medium text-slate-100">{r.extraction?.vendor ?? "-"}</td>
                  <td className="px-4 py-3 text-xs text-slate-400">{r.extraction?.date ?? "-"}</td>
                  <td className="px-4 py-3 text-right font-medium tabular-nums text-white">
                    {r.extraction?.total != null ? `$${r.extraction.total.toFixed(2)}` : "-"}
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={`inline-block rounded-full border px-2.5 py-0.5 text-xs font-medium ${
                        RISK_STYLE[r.risk?.risk_level ?? ""] ?? "border-slate-700 bg-slate-800 text-slate-300"
                      }`}
                    >
                      {r.risk?.risk_level ?? "-"} ({r.risk?.risk_score != null ? r.risk.risk_score.toFixed(2) : "-"})
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    {r.anomalies?.signals && r.anomalies.signals.length > 0 ? (
                      <div className="flex flex-wrap gap-1">
                        {r.anomalies.signals.map((s) => (
                          <span
                            key={s.code}
                            title={s.detail}
                            className={`rounded-full border px-2 py-0.5 text-[11px] font-medium ${
                              s.severity === "high"
                                ? "border-red-700/70 bg-red-950/70 text-red-200"
                                : "border-amber-700/70 bg-amber-950/70 text-amber-200"
                            }`}
                          >
                            {s.label}
                          </span>
                        ))}
                      </div>
                    ) : (
                      <span className="text-xs text-slate-500">Clean</span>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <span className="inline-block rounded-full border border-amber-600/60 bg-amber-950/60 px-2.5 py-0.5 text-xs font-medium text-amber-200">
                      Needs Review
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <Link
                      href={`/approvals/${encodeURIComponent(r.thread_id)}`}
                      className="inline-flex items-center rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-medium text-white transition hover:bg-blue-500"
                    >
                      Review →
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
