"use client";

import { useEffect, useState } from "react";

type Balance = { account: string; type?: string; balance?: number; error?: string };
type Spend = {
  spendByAgent: { agent: string; usd: number }[];
  totalSpend24h: number;
  deniedByAgent24h: { agent: string; count: number }[];
};

export default function LedgerPage() {
  const [balances, setBalances] = useState<Balance[]>([]);
  const [spend, setSpend] = useState<Spend | null>(null);

  async function load() {
    const [b, s] = await Promise.all([
      fetch("/api/ledger/balances").then((r) => r.json()),
      fetch("/api/metrics/spend").then((r) => r.json()),
    ]);
    setBalances(b.accounts ?? []);
    setSpend(s);
  }

  useEffect(() => {
    load();
    const id = setInterval(load, 8000);
    return () => clearInterval(id);
  }, []);

  return (
    <div className="flex flex-col gap-8">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-white">Double-Entry Ledger &amp; AI Spend</h1>
        <p className="mt-1 text-sm text-slate-400">
          Real-time financial account balances alongside per-agent LLM cost and policy denial tracking.
        </p>
        <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-3">
          {balances.map((b) => (
            <div key={b.account} className="rounded-xl border border-slate-800 bg-slate-900/60 p-4">
              <div className="text-xs font-medium uppercase tracking-wider text-slate-400">{b.account}</div>
              <div className="mt-1 text-2xl font-semibold tabular-nums text-white">
                {b.balance != null ? `$${b.balance.toFixed(2)}` : "-"}
              </div>
              <div className="mt-0.5 text-xs text-slate-500">{b.type ?? b.error}</div>
            </div>
          ))}
        </div>
      </div>

      <div className="rounded-xl border border-slate-800 bg-slate-900/40 p-5">
        <h2 className="text-lg font-semibold text-white">LLM Spend (Last 24h)</h2>
        <div className="mt-1 text-3xl font-semibold tabular-nums text-blue-300">
          ${spend?.totalSpend24h.toFixed(4) ?? "-"}
        </div>
        <table className="mt-4 w-full text-sm">
          <thead>
            <tr className="border-b border-slate-800 text-left text-xs uppercase tracking-wider text-slate-400">
              <th className="py-2 pr-4">Agent (LiteLLM Virtual Key)</th>
              <th className="py-2 pr-4">Spend (Last Hour)</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/60">
            {spend?.spendByAgent.map((r) => (
              <tr key={r.agent}>
                <td className="py-2.5 pr-4 font-mono text-xs text-slate-200">{r.agent}</td>
                <td className="py-2.5 pr-4 tabular-nums text-slate-300">${r.usd.toFixed(5)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="rounded-xl border border-slate-800 bg-slate-900/40 p-5">
        <h2 className="text-lg font-semibold text-white">Policy Denials (Last 24h)</h2>
        <table className="mt-3 w-full text-sm">
          <thead>
            <tr className="border-b border-slate-800 text-left text-xs uppercase tracking-wider text-slate-400">
              <th className="py-2 pr-4">Agent</th>
              <th className="py-2 pr-4">Denials</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/60">
            {spend?.deniedByAgent24h.map((r) => (
              <tr key={r.agent}>
                <td className="py-2.5 pr-4 font-mono text-xs text-slate-200">{r.agent}</td>
                <td className="py-2.5 pr-4 tabular-nums text-slate-300">{r.count}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
