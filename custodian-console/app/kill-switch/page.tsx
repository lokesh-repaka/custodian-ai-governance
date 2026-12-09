"use client";

import { useEffect, useState } from "react";
import { useSession, signIn } from "next-auth/react";

type Status = {
  global_stop: boolean;
  paused_agents: string[];
  halted_sessions: string[];
  frozen_tools: string[];
};

const TRIGGERS = [
  {
    title: "Stale Heartbeat Watchdog",
    detail: "Automatically halts any active run that stops sending agent heartbeats.",
  },
  {
    title: "Repeated Policy Denials",
    detail: "Suspends an agent or session if multiple consecutive actions are denied by Cedar/Dogwood.",
  },
  {
    title: "Canary Vendor Detection",
    detail: "Immediately blocks and trips a circuit breaker if a known canary/trap vendor is targeted.",
  },
];

function ChipList({ items, emptyLabel, tone }: { items: string[]; emptyLabel: string; tone: "amber" | "red" | "blue" }) {
  const toneClass =
    tone === "red"
      ? "border-red-700/60 bg-red-950/60 text-red-200"
      : tone === "amber"
      ? "border-amber-700/60 bg-amber-950/60 text-amber-200"
      : "border-blue-700/60 bg-blue-950/60 text-blue-200";

  if (items.length === 0) {
    return <p className="mt-2 text-xs text-slate-500">{emptyLabel}</p>;
  }
  return (
    <div className="mt-2.5 flex flex-wrap gap-1.5">
      {items.map((item) => (
        <span key={item} className={`rounded-full border px-2.5 py-0.5 font-mono text-[11px] font-medium ${toneClass}`}>
          {item}
        </span>
      ))}
    </div>
  );
}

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
        <h1 className="text-xl font-semibold">Emergency Kill Switch</h1>
        <p className="text-neutral-400">Sign in to trip or reset the fleet-wide kill switch.</p>
        <button onClick={() => signIn("keycloak")} className="w-fit rounded bg-white px-4 py-2 text-sm font-medium text-black">
          Sign in with Keycloak
        </button>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-white">Emergency Kill Switch</h1>
          <p className="mt-1 text-sm text-slate-400">
            Independent safety circuit breaker that halts agent payments immediately — even mid-settlement.
          </p>
        </div>
        <span
          className={`inline-flex items-center gap-2 rounded-full border px-3.5 py-1.5 text-xs font-semibold ${
            status?.global_stop
              ? "border-red-600/70 bg-red-950/80 text-red-200"
              : "border-emerald-700/70 bg-emerald-950/70 text-emerald-200"
          }`}
        >
          <span
            className={`h-2 w-2 rounded-full ${
              status?.global_stop ? "animate-ping bg-red-400" : "bg-emerald-400"
            }`}
          />
          {status?.global_stop ? "GLOBAL STOP ACTIVE" : "Operational"}
        </span>
      </div>

      {/* Scope Status Cards */}
      <div className="grid grid-cols-1 gap-4 text-sm sm:grid-cols-3">
        <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium uppercase tracking-wider text-slate-400">Paused Agents</span>
            <span className="rounded-full bg-slate-800 px-2 py-0.5 text-xs font-semibold text-slate-200">
              {status?.paused_agents.length ?? 0}
            </span>
          </div>
          <ChipList items={status?.paused_agents ?? []} emptyLabel="All agents active" tone="amber" />
        </div>

        <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium uppercase tracking-wider text-slate-400">Halted Sessions</span>
            <span className="rounded-full bg-slate-800 px-2 py-0.5 text-xs font-semibold text-slate-200">
              {status?.halted_sessions.length ?? 0}
            </span>
          </div>
          <ChipList items={status?.halted_sessions ?? []} emptyLabel="No halted sessions" tone="red" />
        </div>

        <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium uppercase tracking-wider text-slate-400">Frozen Tools</span>
            <span className="rounded-full bg-slate-800 px-2 py-0.5 text-xs font-semibold text-slate-200">
              {status?.frozen_tools.length ?? 0}
            </span>
          </div>
          <ChipList items={status?.frozen_tools ?? []} emptyLabel="All tools available" tone="blue" />
        </div>
      </div>

      {/* Automatic Safety Triggers */}
      <div className="rounded-xl border border-slate-800 bg-slate-900/40 p-5">
        <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
          Automatic Circuit Breakers (Always Armed)
        </h2>
        <div className="mt-3 grid gap-3 sm:grid-cols-3">
          {TRIGGERS.map((t) => (
            <div key={t.title} className="rounded-lg border border-slate-800 bg-slate-950/60 p-3.5">
              <div className="text-xs font-semibold text-slate-100">{t.title}</div>
              <p className="mt-1 text-xs leading-relaxed text-slate-400">{t.detail}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Manual Emergency Controls */}
      <div className="flex flex-col gap-3 rounded-xl border border-slate-800 bg-slate-900/60 p-5">
        <div>
          <h2 className="text-sm font-semibold text-white">Manual Global Override</h2>
          <p className="mt-0.5 text-xs text-slate-400">
            Signed in as <span className="font-medium text-slate-200">{session?.user?.name}</span>. Every trip and reset
            is permanently recorded in the tamper-evident audit log.
          </p>
        </div>
        <div className="flex flex-col gap-3 sm:flex-row">
          <input
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="Reason for tripping kill switch (permanently audit-logged)"
            className="flex-1 rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white placeholder-slate-500 focus:border-blue-500 focus:outline-none"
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
        </div>
      </div>
    </div>
  );
}
