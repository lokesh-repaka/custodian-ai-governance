"use client";

import { useEffect, useState } from "react";

type AnomalySignal = { code: string; severity: string; label: string; detail: string };

type Run = {
  thread_id: string;
  task_state: string | null;
  invoice_id: string | null;
  extraction: { vendor?: string; total?: number } | null;
  anomalies?: { is_anomalous?: boolean; anomaly_score?: number; signals?: AnomalySignal[] } | null;
  requires_human: boolean;
  next: string[];
};

const STATE_COLOR: Record<string, string> = {
  extracted: "border-blue-700/60 bg-blue-950/70 text-blue-200",
  risk_scored: "border-purple-700/60 bg-purple-950/70 text-purple-200",
  approved: "border-emerald-700/60 bg-emerald-950/70 text-emerald-200",
  pending_human: "border-amber-600/60 bg-amber-950/70 text-amber-200",
  rejected: "border-red-700/60 bg-red-950/70 text-red-200",
  blocked: "border-red-700/60 bg-red-950/70 text-red-200",
  settled: "border-emerald-600/60 bg-emerald-950/70 text-emerald-200",
  failed: "border-red-700/60 bg-red-950/70 text-red-200",
};

const STATE_LABEL: Record<string, string> = {
  extracted: "Extracted",
  risk_scored: "Risk Scored",
  approved: "Approved",
  pending_human: "Needs Review",
  rejected: "Rejected",
  blocked: "Blocked",
  settled: "Paid & Settled",
  failed: "Failed / Flagged",
};

export function RunList() {
  const [runs, setRuns] = useState<Run[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const res = await fetch("/api/runs");
        const data = await res.json();
        if (!cancelled) {
          if (data.error) setError(data.error);
          else setRuns(data.runs);
        }
      } catch (e) {
        if (!cancelled) setError(String(e));
      }
    }
    load();
    const id = setInterval(load, 4000);
    return () => {
      cancelled = true;
      clearInterval(id);
    };
  }, []);

  if (error) return <p className="rounded-lg border border-red-800 bg-red-950/50 p-4 text-sm text-red-300">Failed to load runs: {error}</p>;
  if (runs === null) return <p className="text-sm text-slate-400">Loading live pipeline state...</p>;

  const settledCount = runs.filter((r) => r.task_state === "settled").length;
  const pendingCount = runs.filter((r) => r.task_state === "pending_human").length;
  const blockedCount = runs.filter((r) => ["blocked", "rejected", "failed"].includes(r.task_state ?? "")).length;
  const anomalyCount = runs.filter((r) => r.anomalies?.is_anomalous).length;
  const totalVolume = runs.reduce((acc, r) => acc + (r.extraction?.total ?? 0), 0);

  return (
    <div className="flex flex-col gap-5">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
        <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-4">
          <div className="text-xs font-medium text-slate-400">Total Processed</div>
          <div className="mt-1 text-2xl font-semibold text-white">{runs.length}</div>
        </div>
        <div className="rounded-xl border border-blue-900/50 bg-blue-950/20 p-4">
          <div className="text-xs font-medium text-blue-300">Total Volume</div>
          <div className="mt-1 text-2xl font-semibold tabular-nums text-blue-100">
            ${totalVolume.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </div>
        </div>
        <div className="rounded-xl border border-emerald-900/50 bg-emerald-950/20 p-4">
          <div className="text-xs font-medium text-emerald-300">Paid &amp; Settled</div>
          <div className="mt-1 text-2xl font-semibold text-emerald-200">{settledCount}</div>
        </div>
        <div className="rounded-xl border border-amber-900/50 bg-amber-950/20 p-4">
          <div className="text-xs font-medium text-amber-300">Awaiting Approval</div>
          <div className="mt-1 text-2xl font-semibold text-amber-200">{pendingCount}</div>
        </div>
        <div className="rounded-xl border border-red-900/50 bg-red-950/20 p-4">
          <div className="text-xs font-medium text-red-300">Blocked / Anomalies</div>
          <div className="mt-1 text-2xl font-semibold text-red-200">
            {blockedCount} <span className="text-xs font-normal text-red-300/80">({anomalyCount} flagged)</span>
          </div>
        </div>
      </div>

      {runs.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-800 p-8 text-center text-sm text-slate-400">
          No invoices processed yet. Click <span className="font-medium text-white">+ Upload Invoice</span> above to run your first invoice.
        </div>
      ) : (
      <div className="overflow-x-auto rounded-xl border border-slate-800 bg-slate-900/40">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-slate-800 bg-slate-900/80 text-left text-xs font-medium uppercase tracking-wider text-slate-400">
              <th className="px-4 py-3">Invoice ID</th>
              <th className="px-4 py-3">Vendor</th>
              <th className="px-4 py-3">Amount</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3">Anomalies</th>
              <th className="px-4 py-3">Stage</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/70">
            {runs.map((r) => (
              <tr key={r.thread_id} className="transition hover:bg-slate-900/60">
                <td className="px-4 py-3 font-mono text-xs text-slate-300">{r.invoice_id ?? r.thread_id}</td>
                <td className="px-4 py-3 font-medium text-slate-100">{r.extraction?.vendor ?? "-"}</td>
                <td className="px-4 py-3 tabular-nums text-slate-200">
                  {r.extraction?.total != null ? `$${r.extraction.total.toFixed(2)}` : "-"}
                </td>
                <td className="px-4 py-3">
                  <span
                    className={`inline-block rounded-full border px-2.5 py-0.5 text-xs font-medium ${
                      STATE_COLOR[r.task_state ?? ""] ?? "border-slate-700 bg-slate-800 text-slate-300"
                    }`}
                  >
                    {STATE_LABEL[r.task_state ?? ""] ?? (r.task_state ?? "Unknown")}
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
                <td className="px-4 py-3 text-xs text-slate-400">
                  {r.next.includes("human_review") ? "Awaiting human review" : r.next.join(", ") || "Completed"}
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
