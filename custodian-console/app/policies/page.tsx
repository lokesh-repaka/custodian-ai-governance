"use client";

import { useEffect, useState } from "react";

type History = { hash: string; author: string; date: string; message: string };
type FileDetail = { path: string; content: string; history: History[] };

type PolicyMeta = {
  title: string;
  engine: "Cedar Static" | "Dogwood Temporal" | "Schema";
  enforcement: string;
  summary: string;
};

const POLICY_META: Record<string, PolicyMeta> = {
  "01-agent-approval-threshold.cedar": {
    title: "Agent Approval Threshold",
    engine: "Cedar Static",
    enforcement: "Amount Cap ($5,000)",
    summary:
      "Agents may only auto-approve routine payments up to $5,000. Any invoice above $5,000 is automatically escalated for human review.",
  },
  "02-first-seen-vendor-dual-approval.cedar": {
    title: "First-Seen Vendor Dual Approval",
    engine: "Cedar Static",
    enforcement: "Dual Sign-Off",
    summary:
      "First-time vendors with no prior payment history in the ledger cannot be auto-paid and require explicit human approval.",
  },
  "03-payment-execution-exclusive-write.cedar": {
    title: "Payment Execution Exclusive Write",
    engine: "Cedar Static",
    enforcement: "Least Privilege",
    summary:
      "Restricts ledger write/settlement permissions exclusively to the Payment Execution agent after approval & critic verification.",
  },
  "04-tool-allowlist.cedar": {
    title: "Agent Tool Allowlist",
    engine: "Cedar Static",
    enforcement: "Tool Scoping",
    summary:
      "Defines which tools each agent is allowed to invoke (e.g., Extraction can only invoke sandbox-ocr; Risk Scoring cannot write to the ledger).",
  },
  "05-flagging-and-documentation-allow.cedar": {
    title: "Flagging & Documentation Access",
    engine: "Cedar Static",
    enforcement: "Read & Flag",
    summary:
      "Permits the Risk Scoring agent to flag suspicious invoices for human review and record risk documentation in the audit trail.",
  },
  "schema.cedarschema.json": {
    title: "Cedar Entity & Action Schema",
    engine: "Schema",
    enforcement: "Type Safety",
    summary:
      "Defines the formal entity types (Agent, Payment, Tool) and attributes (amount, vendorFirstSeen, trustTier) used to validate all Cedar policies.",
  },
  "temporal/05-vendor-approval-rate-limit.dw": {
    title: "Vendor Approval Velocity Limit",
    engine: "Dogwood Temporal",
    enforcement: "Time-Window Rule",
    summary:
      "Detects rapid bursts of approvals to the same vendor within a 24-hour window (e.g., 3+ approvals in 24h) that static per-invoice rules cannot catch.",
  },
};

function getMeta(path: string): PolicyMeta {
  if (POLICY_META[path]) return POLICY_META[path];
  const base = path.split("/").pop() ?? path;
  return {
    title: base.replace(/^\d+-/, "").replace(/\.(cedar|dw|json).*$/, "").replace(/-/g, " "),
    engine: path.includes("temporal") || path.endsWith(".dw") ? "Dogwood Temporal" : "Cedar Static",
    enforcement: "Active Rule",
    summary: "Enforced automatically by the Custodian policy engine before agent actions and payments execute.",
  };
}

const ENGINE_STYLE: Record<PolicyMeta["engine"], string> = {
  "Cedar Static": "border-blue-700/70 bg-blue-950/70 text-blue-200",
  "Dogwood Temporal": "border-amber-700/70 bg-amber-950/70 text-amber-200",
  Schema: "border-slate-700 bg-slate-800 text-slate-300",
};

export default function PoliciesPage() {
  const [files, setFiles] = useState<string[]>([]);
  const [selected, setSelected] = useState<string | null>(null);
  const [detail, setDetail] = useState<FileDetail | null>(null);
  const [showCode, setShowCode] = useState(true);

  useEffect(() => {
    fetch("/api/policies")
      .then((r) => r.json())
      .then((d) => {
        const list: string[] = d.files ?? [];
        setFiles(list);
        if (list.length > 0) setSelected((prev) => prev ?? list[0]);
      });
  }, []);

  useEffect(() => {
    if (!selected) return;
    setDetail(null);
    fetch(`/api/policies/${selected}`)
      .then((r) => r.json())
      .then(setDetail);
  }, [selected]);

  const activeMeta = selected ? getMeta(selected) : null;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-white">Governance Policies</h1>
          <p className="mt-1 text-sm text-slate-400">
            Static permission boundaries (Cedar) and time-window behavioral limits (Dogwood) enforced on every action.
          </p>
        </div>
        <span className="rounded-full border border-emerald-700/60 bg-emerald-950/50 px-3 py-1 text-xs font-medium text-emerald-200">
          {files.length} Active Policy Files
        </span>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Left Policy Catalog */}
        <div className="flex flex-col gap-2 lg:col-span-4">
          {files.map((f) => {
            const meta = getMeta(f);
            const active = selected === f;
            return (
              <button
                key={f}
                onClick={() => setSelected(f)}
                className={`flex flex-col gap-1.5 rounded-xl border p-3.5 text-left transition ${
                  active
                    ? "border-blue-500/50 bg-blue-600/15 shadow-sm"
                    : "border-slate-800/80 bg-slate-900/40 hover:border-slate-700 hover:bg-slate-900/80"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className={`text-sm font-medium ${active ? "text-white" : "text-slate-200"}`}>
                    {meta.title}
                  </span>
                  <span className={`shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-medium ${ENGINE_STYLE[meta.engine]}`}>
                    {meta.engine}
                  </span>
                </div>
                <span className="truncate font-mono text-[11px] text-slate-400">{f}</span>
              </button>
            );
          })}
        </div>

        {/* Right Policy Inspector */}
        <div className="lg:col-span-8">
          {!selected && (
            <div className="rounded-xl border border-dashed border-slate-800 p-8 text-center text-sm text-slate-400">
              Select a policy on the left to inspect its rules and change history.
            </div>
          )}

          {selected && activeMeta && (
            <div className="flex flex-col gap-4">
              {/* Plain-English Business Summary */}
              <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <h2 className="text-lg font-semibold text-white">{activeMeta.title}</h2>
                    <span className={`rounded-full border px-2.5 py-0.5 text-xs font-medium ${ENGINE_STYLE[activeMeta.engine]}`}>
                      {activeMeta.engine}
                    </span>
                  </div>
                  <span className="rounded-full border border-slate-700 bg-slate-800 px-2.5 py-0.5 text-xs font-medium text-slate-200">
                    {activeMeta.enforcement}
                  </span>
                </div>
                <p className="mt-2.5 text-sm leading-relaxed text-slate-300">{activeMeta.summary}</p>
                <div className="mt-3 font-mono text-xs text-slate-500">Source: {selected}</div>
              </div>

              {!detail ? (
                <p className="text-sm text-slate-400">Loading policy definition...</p>
              ) : (
                <>
                  {/* Rule Definition */}
                  <div className="rounded-xl border border-slate-800 bg-slate-900/50 p-4">
                    <div className="mb-2.5 flex items-center justify-between">
                      <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                        Policy Rule Definition
                      </h3>
                      <button
                        onClick={() => setShowCode((v) => !v)}
                        className="rounded-md border border-slate-700 px-2.5 py-1 text-xs text-slate-300 hover:bg-slate-800"
                      >
                        {showCode ? "Hide Source" : "Show Source"}
                      </button>
                    </div>
                    {showCode && (
                      <pre className="max-h-80 overflow-auto rounded-lg border border-slate-800 bg-slate-950 p-4 text-xs leading-relaxed text-slate-200">
                        {detail.content}
                      </pre>
                    )}
                  </div>

                  {/* Version History */}
                  <div className="rounded-xl border border-slate-800 bg-slate-900/40 p-4">
                    <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                      Policy Version History (Git)
                    </h3>
                    {detail.history.length === 0 ? (
                      <p className="mt-2 text-xs text-slate-500">No commits yet for this file.</p>
                    ) : (
                      <ul className="mt-3 flex flex-col gap-2">
                        {detail.history.map((h) => (
                          <li key={h.hash} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-800/80 bg-slate-950/60 px-3 py-2.5 text-xs">
                            <div>
                              <span className="font-mono text-blue-400">{h.hash.slice(0, 8)}</span>
                              <span className="ml-2 text-slate-200">{h.message}</span>
                            </div>
                            <span className="text-slate-500">
                              {h.author} · {new Date(h.date).toLocaleString()}
                            </span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                </>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
