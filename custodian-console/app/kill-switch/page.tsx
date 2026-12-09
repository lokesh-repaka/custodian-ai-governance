"use client";

import { useEffect, useState } from "react";
import { useSession, signIn } from "next-auth/react";

type Status = {
  global_stop: boolean;
  paused_agents: string[];
  halted_sessions: string[];
  frozen_tools: string[];
};

export default function KillSwitchPage() {
  const { data: session, status: authStatus } = useSession();
  const [status, setStatus] = useState<Status | null>(null);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);

  async function load() {
    const res = await fetch("/api/kill-switch");
    setStatus(await res.json());
  }

  useEffect(() => {
    load();
    const id = setInterval(load, 4000);
    return () => clearInterval(id);
  }, []);

  async function trip() {
    setBusy(true);
    await fetch("/api/kill-switch", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "trip", scope: "global", target: "*", reason: reason || "manual console trip" }),
    });
    setBusy(false);
    load();
  }

  async function reset() {
    setBusy(true);
    await fetch("/api/kill-switch", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "reset", scope: "global", target: "*" }),
    });
    setBusy(false);
    load();
  }

  if (authStatus !== "authenticated") {
    return (
      <div className="flex flex-col gap-4">
        <h1 className="text-xl font-semibold">Kill switch</h1>
        <p className="text-neutral-400">Sign in to trip or reset the fleet-wide kill switch.</p>
        <button onClick={() => signIn("keycloak")} className="w-fit rounded bg-white px-4 py-2 text-sm font-medium text-black">
          Sign in with Keycloak
        </button>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-white">Emergency Kill Switch</h1>
        <p className="mt-1 text-sm text-slate-400">
          Independent circuit breaker that halts agent payments immediately—even mid-settlement hold.
        </p>
      </div>

      <div
        className={`rounded-xl border p-5 ${
          status?.global_stop
            ? "border-red-700 bg-red-950/70"
            : "border-emerald-800/60 bg-emerald-950/20"
        }`}
      >
        <div className="text-xs font-medium uppercase tracking-wider text-slate-400">Global System Status</div>
        <div className="mt-1 text-2xl font-semibold text-white">
          {status?.global_stop ? "TRIPPED — All Payments Halted" : "Operational"}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 text-sm sm:grid-cols-3">
        <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-4">
          <div className="text-xs text-slate-400">Paused Agents</div>
          <div className="mt-1 font-medium text-slate-100">{status?.paused_agents.join(", ") || "None"}</div>
        </div>
        <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-4">
          <div className="text-xs text-slate-400">Halted Sessions</div>
          <div className="mt-1 font-medium text-slate-100">{status?.halted_sessions.join(", ") || "None"}</div>
        </div>
        <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-4">
          <div className="text-xs text-slate-400">Frozen Tools</div>
          <div className="mt-1 font-medium text-slate-100">{status?.frozen_tools.join(", ") || "None"}</div>
        </div>
      </div>

      <div className="flex flex-col gap-3 rounded-xl border border-slate-800 bg-slate-900/60 p-5">
        <input
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          placeholder="Reason for tripping kill switch (permanently audit-logged)"
          className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white placeholder-slate-500 focus:border-blue-500 focus:outline-none"
        />
        <div className="flex gap-2.5">
          <button
            onClick={trip}
            disabled={busy || status?.global_stop}
            className="rounded-lg bg-red-700 px-4 py-2 text-sm font-medium text-white transition hover:bg-red-600 disabled:opacity-50"
          >
            Trip Global Kill Switch
          </button>
          <button
            onClick={reset}
            disabled={busy || !status?.global_stop}
            className="rounded-lg bg-emerald-700 px-4 py-2 text-sm font-medium text-white transition hover:bg-emerald-600 disabled:opacity-50"
          >
            Reset &amp; Resume
          </button>
        </div>
        <p className="text-xs text-slate-400">
          Signed in as <span className="font-medium text-slate-200">{session?.user?.name}</span>. Every trip and reset is recorded in the tamper-proof audit log.
        </p>
      </div>
    </div>
  );
}
