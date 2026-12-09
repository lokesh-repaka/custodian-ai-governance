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

export default function AuditPage() {
  const [entries, setEntries] = useState<Entry[]>([]);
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

      <div className="flex flex-col gap-2.5">
        {entries.map((e) => (
          <details key={e.id} className="rounded-xl border border-slate-800 bg-slate-900/50 p-3.5">
            <summary className="cursor-pointer text-sm">
              <span className="font-mono text-slate-500">#{e.id}</span>{" "}
              <span className="rounded-md border border-slate-700 bg-slate-800 px-2 py-0.5 text-xs font-medium text-blue-200">
                {e.event_type}
              </span>{" "}
              <span className="ml-1 text-slate-300">{e.source_service}</span>{" "}
              <span className="ml-2 text-xs text-slate-500">{new Date(e.created_at).toLocaleString()}</span>
            </summary>
            <pre className="mt-3 overflow-x-auto rounded-lg bg-slate-950 p-3 text-xs text-slate-300">
              {JSON.stringify(e.payload, null, 2)}
            </pre>
            <div className="mt-2 truncate font-mono text-[11px] text-slate-500">
              hash: {e.entry_hash} · prev: {e.prev_hash}
            </div>
          </details>
        ))}
      </div>
    </div>
  );
}
