"use client";

import { useEffect, useState } from "react";
import { useSession, signIn } from "next-auth/react";

type AnomalySignal = { code: string; severity: string; label: string; detail: string };

type Run = {
  thread_id: string;
  task_state: string | null;
  invoice_id: string | null;
  extraction: { vendor?: string; total?: number; date?: string } | null;
  anomalies?: { is_anomalous?: boolean; anomaly_score?: number; signals?: AnomalySignal[] } | null;
  risk?: { risk_level?: string; risk_score?: number; reasons?: string[]; anomaly_explanation?: string | null };
  next: string[];
};

const APPROVER_ROLES = ["controller", "cfo-approver"];

export default function ApprovalsPage() {
  const { data: session, status } = useSession();
  const [runs, setRuns] = useState<Run[]>([]);
  const [busy, setBusy] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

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

  const canApprove = session?.roles?.some((r) => APPROVER_ROLES.includes(r));

  async function act(threadId: string, decision: "approve" | "reject") {
    setBusy(threadId);
    setMessage(null);
    const res = await fetch(`/api/runs/${threadId}/resume`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ decision }),
    });
    const data = await res.json();
    if (!res.ok) setMessage(`Failed: ${data.error}`);
    else setMessage(`${threadId}: ${decision}d`);
    setBusy(null);
    load();
  }

  if (status === "loading") return <p className="text-neutral-400">Loading session...</p>;

  if (status !== "authenticated") {
    return (
      <div className="flex flex-col gap-4">
        <h1 className="text-xl font-semibold">Approval queue</h1>
        <p className="text-neutral-400">Sign in with a controller or cfo-approver account to review escalated payments.</p>
        <button onClick={() => signIn("keycloak")} className="w-fit rounded bg-white px-4 py-2 text-sm font-medium text-black">
          Sign in with Keycloak
        </button>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-5">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-white">Human Approval Queue</h1>
        <p className="mt-1 text-sm text-slate-400">
          Invoices paused by risk scoring, dual-approval rules, or confidence thresholds awaiting finance sign-off.
        </p>
      </div>
      {!canApprove && (
        <p className="rounded-xl border border-amber-700/60 bg-amber-950/60 px-4 py-3 text-sm text-amber-200">
          Signed in as {session.user?.name}, but your role ({session.roles?.join(", ") || "none"}) has no approval
          authority — actions below will be rejected server-side.
        </p>
      )}
      {message && <p className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-slate-200">{message}</p>}
      {runs.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-800 p-8 text-center text-sm text-slate-400">
          No invoices currently waiting for human review.
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          {runs.map((r) => (
            <div key={r.thread_id} className="rounded-xl border border-slate-800 bg-slate-900/60 p-5">
              <div className="flex items-center justify-between">
                <span className="font-mono text-sm font-medium text-blue-300">{r.invoice_id}</span>
                <span className="rounded-full border border-amber-600/60 bg-amber-950/60 px-2.5 py-0.5 text-xs font-medium text-amber-200">
                  Needs Review
                </span>
              </div>
              <div className="mt-3 grid grid-cols-2 gap-4 text-sm sm:grid-cols-4">
                <div>
                  <div className="text-xs text-slate-400">Vendor</div>
                  <div className="mt-0.5 font-medium text-white">{r.extraction?.vendor ?? "-"}</div>
                </div>
                <div>
                  <div className="text-xs text-slate-400">Amount</div>
                  <div className="mt-0.5 font-medium tabular-nums text-white">
                    {r.extraction?.total != null ? `$${r.extraction.total.toFixed(2)}` : "-"}
                  </div>
                </div>
                <div>
                  <div className="text-xs text-slate-400">Risk Score</div>
                  <div className="mt-0.5 font-medium text-white">
                    {r.risk?.risk_level ?? "-"} ({r.risk?.risk_score ?? "-"})
                  </div>
                </div>
                <div>
                  <div className="text-xs text-slate-400">Escalation Reasons</div>
                  <div className="mt-0.5 text-xs text-slate-300">{r.risk?.reasons?.join("; ") ?? "-"}</div>
                </div>
              </div>
              {r.anomalies?.signals && r.anomalies.signals.length > 0 && (
                <div className="mt-3 flex flex-wrap items-center gap-2 rounded-lg border border-slate-800 bg-slate-950/60 px-3 py-2">
                  <span className="text-xs font-medium text-slate-400">Anomaly Flags:</span>
                  {r.anomalies.signals.map((s) => (
                    <span
                      key={s.code}
                      title={s.detail}
                      className={`rounded-full border px-2.5 py-0.5 text-xs font-medium ${
                        s.severity === "high"
                          ? "border-red-700/70 bg-red-950/70 text-red-200"
                          : "border-amber-700/70 bg-amber-950/70 text-amber-200"
                      }`}
                    >
                      {s.label} — {s.detail}
                    </span>
                  ))}
                </div>
              )}
              {r.risk?.anomaly_explanation && (
                <div className="mt-2 rounded-lg border border-amber-800/50 bg-amber-950/25 px-3 py-2 text-xs leading-relaxed text-amber-100/90">
                  <span className="font-semibold text-amber-200">AI Anomaly Explanation: </span>
                  {r.risk.anomaly_explanation}
                </div>
              )}
              <div className="mt-4 flex gap-2.5">
                <button
                  disabled={busy === r.thread_id}
                  onClick={() => act(r.thread_id, "approve")}
                  className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-emerald-500 disabled:opacity-50"
                >
                  Approve Payment
                </button>
                <button
                  disabled={busy === r.thread_id}
                  onClick={() => act(r.thread_id, "reject")}
                  className="rounded-lg bg-red-700 px-4 py-2 text-sm font-medium text-white transition hover:bg-red-600 disabled:opacity-50"
                >
                  Reject
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
