"use client";

import { useEffect, useState } from "react";

type Entry = {
  id: number;
  event_type: string;
  source_service: string;
  payload: Record<string, unknown>;
  prev_hash: string;
  entry_hash: string;
  created_at: string;
};

type VerifyResult = { valid: boolean; entries_checked: number; breaks: { id: number; reason: string }[] };

const EVENT_STYLE: Record<string, string> = {
  kill_switch_trip: "border-red-700/70 bg-red-950/70 text-red-200",
  policy_decision: "border-purple-700/70 bg-purple-950/70 text-purple-200",
  vendor_payment_recorded: "border-emerald-700/70 bg-emerald-950/70 text-emerald-200",
  ledger_execution: "border-blue-700/70 bg-blue-950/70 text-blue-200",
};

export default function AuditPage() {
  const [entries, setEntries] = useState<Entry[] | null>(null);
  const [selected, setSelected] = useState<Entry | null>(null);
  const [verify, setVerify] = useState<VerifyResult | null>(null);
  const [verifying, setVerifying] = useState(false);

  async function load() {
    const res = await fetch("/api/audit/entries");
    const data = await res.json();
    setEntries(Array.isArray(data) ? data : []);
  }

  useEffect(() => {
    load();
    const id = setInterval(load, 6000);
    return () => clearInterval(id);
  }, []);

  async function runVerify() {
    setVerifying(true);
    setVerify(null);
    const res = await fetch("/api/audit/verify");
    setVerify(await res.json());
    setVerifying(false);
  }

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-white">Tamper-Evident Audit Log</h1>
          <p className="mt-1 text-sm text-slate-400">
            Cryptographically hash-chained events backed by immutable WORM object storage.
          </p>
        </div>
        <button
          onClick={runVerify}
          disabled={verifying}
          className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white shadow-sm transition hover:bg-blue-500 disabled:opacity-50"
        >
          {verifying ? "Verifying Chain..." : "Verify Chain Integrity"}
        </button>
      </div>

      {verify && (
        <div
          className={`rounded-xl border px-4 py-3 text-sm ${
            verify.valid
              ? "border-emerald-700/60 bg-emerald-950/60 text-emerald-200"
              : "border-red-700/60 bg-red-950/60 text-red-200"
          }`}
        >
          {verify.valid
            ? `Chain verified across all ${verify.entries_checked} entries (SHA-256 hash linkage and WORM object copies confirmed).`
            : `Chain integrity FAILED: ${verify.breaks.map((b) => `#${b.id}: ${b.reason}`).join(" | ")}`}
        </div>
      )}

      {selected && (
        <div className="rounded-xl border border-blue-800/60 bg-slate-900/90 p-5">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-3">
            <div className="flex items-center gap-2.5">
              <span className="font-mono text-sm font-semibold text-blue-300">#{selected.id}</span>
              <span
                className={`rounded-full border px-2.5 py-0.5 text-xs font-medium ${
                  EVENT_STYLE[selected.event_type] ?? "border-slate-700 bg-slate-800 text-slate-200"
                }`}
              >
                {selected.event_type}
              </span>
              <span className="text-xs text-slate-400">
                {selected.source_service} · {new Date(selected.created_at).toLocaleString()}
              </span>
            </div>
            <button
              onClick={() => setSelected(null)}
              className="rounded-md border border-slate-700 px-2.5 py-1 text-xs text-slate-300 hover:bg-slate-800"
            >
              Close
            </button>
          </div>
          <div className="mt-3 grid gap-2 font-mono text-[11px] text-slate-400 sm:grid-cols-2">
            <div className="truncate rounded-lg border border-slate-800 bg-slate-950 px-3 py-2">
              <span className="text-slate-500">entry_hash: </span>
              {selected.entry_hash}
            </div>
            <div className="truncate rounded-lg border border-slate-800 bg-slate-950 px-3 py-2">
              <span className="text-slate-500">prev_hash: </span>
              {selected.prev_hash}
            </div>
          </div>
          <pre className="mt-3 max-h-72 overflow-auto rounded-lg border border-slate-800 bg-slate-950 p-3 text-xs text-slate-200">
            {JSON.stringify(selected.payload, null, 2)}
          </pre>
        </div>
      )}

      {entries === null ? (
        <p className="text-sm text-slate-400">Loading audit events...</p>
      ) : entries.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-800 p-8 text-center text-sm text-slate-400">
          No audit events recorded yet.
        </div>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-slate-800 bg-slate-900/40">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-800 bg-slate-900/80 text-left text-xs font-medium uppercase tracking-wider text-slate-400">
                <th className="px-4 py-3">Seq</th>
                <th className="px-4 py-3">Event Type</th>
                <th className="px-4 py-3">Service</th>
                <th className="px-4 py-3">Timestamp</th>
                <th className="px-4 py-3">SHA-256 Hash</th>
                <th className="px-4 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {entries.map((e) => (
                <tr
                  key={e.id}
                  className={`transition hover:bg-slate-900/60 ${
                    selected?.id === e.id ? "bg-blue-950/30" : ""
                  }`}
                >
                  <td className="px-4 py-3 font-mono text-xs text-slate-400">#{e.id}</td>
                  <td className="px-4 py-3">
                    <span
                      className={`inline-block rounded-full border px-2.5 py-0.5 text-xs font-medium ${
                        EVENT_STYLE[e.event_type] ?? "border-slate-700 bg-slate-800 text-slate-200"
                      }`}
                    >
                      {e.event_type}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-slate-200">{e.source_service}</td>
                  <td className="px-4 py-3 text-xs tabular-nums text-slate-400">
                    {new Date(e.created_at).toLocaleString()}
                  </td>
                  <td className="px-4 py-3 font-mono text-xs text-slate-400">
                    {e.entry_hash.slice(0, 14)}…
                  </td>
                  <td className="px-4 py-3 text-right">
                    <button
                      onClick={() => setSelected(selected?.id === e.id ? null : e)}
                      className="rounded-lg bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-200 transition hover:bg-blue-600 hover:text-white"
                    >
                      {selected?.id === e.id ? "Hide" : "Inspect →"}
                    </button>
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
