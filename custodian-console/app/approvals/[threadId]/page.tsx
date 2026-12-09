"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useSession } from "next-auth/react";

type LineItem = {
  description: string;
  qty: number | null;
  unit_price: number | null;
  amount: number | null;
};

type AnomalySignal = {
  code: string;
  severity: string;
  label: string;
  detail: string;
};

type RunDetail = {
  thread_id: string;
  next: string[];
  values: {
    invoice_id?: string;
    task_state?: string;
    source?: string;
    extraction?: {
      vendor?: string;
      date?: string;
      address?: string;
      subtotal?: number;
      tax?: number;
      total?: number;
      line_items?: LineItem[];
      confidence?: number;
    };
    anomalies?: {
      is_anomalous?: boolean;
      anomaly_score?: number;
      signals?: AnomalySignal[];
    };
    risk?: {
      risk_level?: string;
      risk_score?: number;
      reasons?: string[];
      anomaly_explanation?: string | null;
      confidence?: number;
      vendor_first_seen?: boolean;
    };
    approval?: {
      decision?: string;
      reasoning?: string;
      confidence?: number;
    };
    audit_trail?: Record<string, unknown>[];
  };
};

const APPROVER_ROLES = ["controller", "cfo-approver"];

function fmtMoney(n?: number | null) {
  return n != null ? `$${n.toFixed(2)}` : "-";
}

export default function ApprovalDetailPage() {
  const params = useParams<{ threadId: string }>();
  const router = useRouter();
  const threadId = decodeURIComponent(params.threadId);
  const { data: session } = useSession();

  const [detail, setDetail] = useState<RunDetail | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [actionMsg, setActionMsg] = useState<string | null>(null);

  const canApprove = session?.roles?.some((r) => APPROVER_ROLES.includes(r));

  useEffect(() => {
    async function load() {
      try {
        const res = await fetch(`/api/runs/${encodeURIComponent(threadId)}`);
        const data = await res.json();
        if (!res.ok) setError(data.error ?? "Failed to load payment details");
        else setDetail(data);
      } catch (e) {
        setError(String(e));
      }
    }
    load();
  }, [threadId]);

  async function act(decision: "approve" | "reject") {
    setBusy(true);
    setActionMsg(null);
    const res = await fetch(`/api/runs/${encodeURIComponent(threadId)}/resume`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ decision }),
    });
    const data = await res.json();
    setBusy(false);
    if (!res.ok) {
      setActionMsg(`Action failed: ${data.error ?? "Unknown error"}`);
      return;
    }
    router.push("/approvals");
  }

  if (error) {
    return (
      <div className="flex flex-col gap-4">
        <Link href="/approvals" className="text-xs text-blue-400 hover:underline">
          ← Back to Approval Queue
        </Link>
        <p className="rounded-lg border border-red-800 bg-red-950/60 p-4 text-sm text-red-200">{error}</p>
      </div>
    );
  }

  if (!detail) {
    return <p className="text-sm text-slate-400">Loading payment review details...</p>;
  }

  const v = detail.values;
  const ext = v.extraction;
  const risk = v.risk;
  const anomalies = v.anomalies;
  const waitingReview = detail.next.includes("human_review");

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <Link href="/approvals" className="text-xs font-medium text-blue-400 hover:underline">
            ← Back to Approval Queue
          </Link>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-white">
            Payment Review: <span className="font-mono text-blue-300">{v.invoice_id ?? detail.thread_id}</span>
          </h1>
        </div>
        <span className="rounded-full border border-amber-600/60 bg-amber-950/60 px-3 py-1 text-xs font-medium text-amber-200">
          {waitingReview ? "Needs Human Review" : v.task_state ?? "Completed"}
        </span>
      </div>

      {!canApprove && (
        <p className="rounded-xl border border-amber-700/60 bg-amber-950/60 px-4 py-3 text-sm text-amber-200">
          Signed in as {session?.user?.name}, but your role ({session?.roles?.join(", ") || "none"}) has no approval
          authority — actions below will be rejected server-side.
        </p>
      )}

      {actionMsg && (
        <p className="rounded-lg border border-red-800 bg-red-950/60 px-4 py-3 text-sm text-red-200">{actionMsg}</p>
      )}

      {/* AI Anomaly Explanation & Flags */}
      {(risk?.anomaly_explanation || (anomalies?.signals && anomalies.signals.length > 0)) && (
        <div className="flex flex-col gap-3 rounded-xl border border-amber-800/60 bg-amber-950/25 p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-semibold uppercase tracking-wider text-amber-200">
              AI Anomaly &amp; Fraud Explanation
            </h2>
            {anomalies?.anomaly_score != null && (
              <span className="text-xs font-medium text-amber-300">
                Anomaly Score: {anomalies.anomaly_score.toFixed(2)}
              </span>
            )}
          </div>
          {risk?.anomaly_explanation && (
            <p className="text-sm leading-relaxed text-amber-100">{risk.anomaly_explanation}</p>
          )}
          {anomalies?.signals && anomalies.signals.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {anomalies.signals.map((s) => (
                <span
                  key={s.code}
                  className={`rounded-full border px-3 py-1 text-xs font-medium ${
                    s.severity === "high"
                      ? "border-red-700/70 bg-red-950/70 text-red-200"
                      : "border-amber-700/70 bg-amber-950/70 text-amber-200"
                  }`}
                >
                  {s.label}: {s.detail}
                </span>
              ))}
            </div>
          )}
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Invoice Details + Line Items */}
        <div className="flex flex-col gap-4 rounded-xl border border-slate-800 bg-slate-900/60 p-5">
          <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-300">Invoice Details</h2>
          <div className="grid grid-cols-2 gap-3 text-sm">
            <div>
              <div className="text-xs text-slate-400">Vendor</div>
              <div className="mt-0.5 font-medium text-white">{ext?.vendor ?? "-"}</div>
            </div>
            <div>
              <div className="text-xs text-slate-400">Total Amount</div>
              <div className="mt-0.5 font-semibold tabular-nums text-white">{fmtMoney(ext?.total)}</div>
            </div>
            <div>
              <div className="text-xs text-slate-400">Invoice Date</div>
              <div className="mt-0.5 text-slate-200">{ext?.date ?? "-"}</div>
            </div>
            <div>
              <div className="text-xs text-slate-400">Subtotal / Tax</div>
              <div className="mt-0.5 tabular-nums text-slate-200">
                {fmtMoney(ext?.subtotal)} / {fmtMoney(ext?.tax)}
              </div>
            </div>
            <div className="col-span-2">
              <div className="text-xs text-slate-400">Vendor Address</div>
              <div className="mt-0.5 text-slate-200">{ext?.address ?? "-"}</div>
            </div>
          </div>

          <div>
            <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-400">Line Items</h3>
            <div className="overflow-x-auto rounded-lg border border-slate-800 bg-slate-950/60">
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b border-slate-800 bg-slate-900/80 text-left uppercase tracking-wider text-slate-400">
                    <th className="px-3 py-2">Description</th>
                    <th className="px-3 py-2 text-right">Qty</th>
                    <th className="px-3 py-2 text-right">Unit Price</th>
                    <th className="px-3 py-2 text-right">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70">
                  {ext?.line_items && ext.line_items.length > 0 ? (
                    ext.line_items.map((li, i) => (
                      <tr key={i}>
                        <td className="px-3 py-2 text-slate-200">{li.description}</td>
                        <td className="px-3 py-2 text-right tabular-nums text-slate-300">{li.qty ?? "-"}</td>
                        <td className="px-3 py-2 text-right tabular-nums text-slate-300">{fmtMoney(li.unit_price)}</td>
                        <td className="px-3 py-2 text-right font-medium tabular-nums text-white">{fmtMoney(li.amount)}</td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan={4} className="px-3 py-4 text-center text-slate-500">
                        No itemized line items extracted
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        {/* Risk & Policy Breakdown */}
        <div className="flex flex-col gap-4 rounded-xl border border-slate-800 bg-slate-900/60 p-5">
          <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-300">
            Risk &amp; Policy Assessment
          </h2>
          <div className="grid grid-cols-2 gap-3 text-sm">
            <div>
              <div className="text-xs text-slate-400">Risk Level &amp; Score</div>
              <div className="mt-0.5 font-semibold text-white">
                {risk?.risk_level ?? "-"} ({risk?.risk_score != null ? risk.risk_score.toFixed(2) : "-"})
              </div>
            </div>
            <div>
              <div className="text-xs text-slate-400">First-Time Vendor</div>
              <div className="mt-0.5 font-medium text-slate-200">
                {risk?.vendor_first_seen ? "Yes (No prior payments)" : "No (Known vendor)"}
              </div>
            </div>
          </div>

          <div>
            <div className="text-xs font-medium text-slate-400">Escalation Reasons</div>
            <ul className="mt-1.5 list-disc space-y-1 pl-4 text-xs leading-relaxed text-slate-200">
              {(risk?.reasons ?? []).map((reason, i) => (
                <li key={i}>{reason}</li>
              ))}
            </ul>
          </div>

          {v.approval?.reasoning && (
            <div>
              <div className="text-xs font-medium text-slate-400">Policy Agent Reasoning</div>
              <p className="mt-1 rounded-lg border border-slate-800 bg-slate-950/60 p-3 text-xs leading-relaxed text-slate-300">
                {v.approval.reasoning}
              </p>
            </div>
          )}

          {waitingReview && (
            <div className="mt-auto flex gap-3 border-t border-slate-800 pt-4">
              <button
                disabled={busy}
                onClick={() => act("approve")}
                className="rounded-lg bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-emerald-500 disabled:opacity-50"
              >
                {busy ? "Processing..." : "Approve Payment"}
              </button>
              <button
                disabled={busy}
                onClick={() => act("reject")}
                className="rounded-lg bg-red-700 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-red-600 disabled:opacity-50"
              >
                Reject
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Execution Audit Trail */}
      {v.audit_trail && v.audit_trail.length > 0 && (
        <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-5">
          <h2 className="mb-3 text-sm font-semibold uppercase tracking-wider text-slate-300">
            Pipeline Execution Steps
          </h2>
          <div className="flex flex-wrap gap-2">
            {v.audit_trail.map((entry, idx) => (
              <span
                key={idx}
                className="rounded-lg border border-slate-800 bg-slate-950 px-3 py-1.5 font-mono text-xs text-slate-300"
              >
                {idx + 1}. {String(entry.step ?? "step")}
              </span>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
