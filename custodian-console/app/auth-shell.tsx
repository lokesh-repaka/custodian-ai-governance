"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { signIn, signOut, useSession } from "next-auth/react";
import { useState } from "react";

const LINKS = [
  {
    href: "/",
    label: "Dashboard",
    icon: "M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6",
  },
  {
    href: "/submit",
    label: "Upload Invoice",
    icon: "M12 4v16m8-8H4",
  },
  {
    href: "/approvals",
    label: "Approvals",
    icon: "M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z",
  },
  {
    href: "/audit",
    label: "Audit Log",
    icon: "M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z",
  },
  {
    href: "/ledger",
    label: "Ledger & Cost",
    icon: "M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z",
  },
  {
    href: "/policies",
    label: "Policies",
    icon: "M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z",
  },
  {
    href: "/kill-switch",
    label: "Kill Switch",
    icon: "M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z",
  },
];

function NavIcon({ d }: { d: string }) {
  return (
    <svg className="h-4 w-4 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
      <path strokeLinecap="round" strokeLinejoin="round" d={d} />
    </svg>
  );
}

export function AuthShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { data: session, status } = useSession();
  const [mobileOpen, setMobileOpen] = useState(false);

  if (status === "loading") {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-950 text-slate-300">
        <div className="flex items-center gap-3 rounded-xl border border-slate-800 bg-slate-900/70 px-5 py-3 text-sm">
          <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-blue-500" />
          Verifying Keycloak SSO session...
        </div>
      </div>
    );
  }

  if (status !== "authenticated") {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-slate-950 px-4">
        <div className="w-full max-w-md rounded-2xl border border-slate-800 bg-slate-900/70 p-8 shadow-2xl">
          <div className="flex items-center gap-3">
            <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-blue-500 to-indigo-600 text-lg font-bold text-white shadow">
              C
            </span>
            <div>
              <h1 className="text-xl font-semibold tracking-tight text-white">Custodian</h1>
              <p className="text-xs font-medium uppercase tracking-wider text-slate-400">
                AI Finance Governance Platform
              </p>
            </div>
          </div>

          <p className="mt-5 text-sm leading-relaxed text-slate-300">
            Sign in with your verified Keycloak SSO identity to access the multi-agent invoice pipeline,
            anomaly detection, policy approvals, and immutable audit ledger.
          </p>

          <button
            onClick={() => signIn("keycloak")}
            className="mt-6 flex w-full items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-3 text-sm font-semibold text-white shadow-lg shadow-blue-950/50 transition hover:bg-blue-500"
          >
            Sign in with Keycloak SSO
          </button>

          <div className="mt-6 rounded-xl border border-slate-800 bg-slate-950/70 p-4 text-xs text-slate-400">
            <div className="font-semibold text-slate-300">Demo RBAC Accounts</div>
            <ul className="mt-2 space-y-1 font-mono">
              <li><span className="text-slate-200">ap.clerk.demo</span> · Submit &amp; inspect</li>
              <li><span className="text-slate-200">controller.demo</span> · Approve up to policy limit</li>
              <li><span className="text-slate-200">cfo.demo</span> · Executive override &amp; kill switch</li>
            </ul>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen bg-slate-950 text-slate-100">
      {/* Desktop Sidebar */}
      <aside className="hidden w-64 shrink-0 flex-col justify-between border-r border-slate-800/80 bg-slate-950 md:flex">
        <div>
          <Link href="/" className="flex items-center gap-3 border-b border-slate-800/80 px-5 py-4">
            <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-gradient-to-br from-blue-500 to-indigo-600 text-sm font-bold text-white shadow-sm">
              C
            </span>
            <div className="leading-tight">
              <div className="text-sm font-semibold tracking-tight text-white">Custodian</div>
              <div className="text-[10px] font-medium uppercase tracking-wider text-slate-400">
                AI Finance Governance
              </div>
            </div>
          </Link>

          <nav className="flex flex-col gap-1 p-3 text-sm">
            {LINKS.map((l) => {
              const active = pathname === l.href;
              return (
                <Link
                  key={l.href}
                  href={l.href}
                  className={
                    active
                      ? "flex items-center gap-3 rounded-lg bg-blue-600/15 px-3 py-2.5 font-medium text-blue-300 ring-1 ring-inset ring-blue-500/30"
                      : "flex items-center gap-3 rounded-lg px-3 py-2.5 text-slate-400 transition hover:bg-slate-900 hover:text-slate-100"
                  }
                >
                  <NavIcon d={l.icon} />
                  <span>{l.label}</span>
                </Link>
              );
            })}
          </nav>
        </div>

        <div className="border-t border-slate-800/80 p-4">
          <div className="rounded-lg border border-slate-800 bg-slate-900/70 p-3">
            <div className="truncate text-xs font-semibold text-white">{session.user?.name}</div>
            <div className="mt-0.5 text-[11px] uppercase tracking-wide text-blue-400">
              {session.roles?.join(", ") || "viewer"}
            </div>
            <button
              onClick={() => signOut()}
              className="mt-3 w-full rounded-md border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs font-medium text-slate-300 transition hover:border-slate-500 hover:text-white"
            >
              Sign out
            </button>
          </div>
        </div>
      </aside>

      {/* Main Column */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Mobile Header */}
        <header className="flex items-center justify-between border-b border-slate-800 bg-slate-950 px-4 py-3 md:hidden">
          <Link href="/" className="flex items-center gap-2">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-blue-500 to-indigo-600 text-xs font-bold text-white">
              C
            </span>
            <span className="text-sm font-semibold text-white">Custodian</span>
          </Link>
          <button
            onClick={() => setMobileOpen((v) => !v)}
            className="rounded-md border border-slate-700 px-3 py-1.5 text-xs text-slate-300"
          >
            {mobileOpen ? "Close" : "Menu"}
          </button>
        </header>

        {mobileOpen && (
          <nav className="flex flex-col gap-1 border-b border-slate-800 bg-slate-900/90 p-3 text-sm md:hidden">
            {LINKS.map((l) => {
              const active = pathname === l.href;
              return (
                <Link
                  key={l.href}
                  href={l.href}
                  onClick={() => setMobileOpen(false)}
                  className={
                    active
                      ? "flex items-center gap-2 rounded-lg bg-blue-600/20 px-3 py-2 font-medium text-blue-300"
                      : "flex items-center gap-2 rounded-lg px-3 py-2 text-slate-300"
                  }
                >
                  <NavIcon d={l.icon} />
                  <span>{l.label}</span>
                </Link>
              );
            })}
            <button
              onClick={() => signOut()}
              className="mt-2 rounded-lg border border-slate-700 px-3 py-2 text-left text-xs text-slate-300"
            >
              Sign out ({session.user?.name})
            </button>
          </nav>
        )}

        <main className="mx-auto w-full max-w-6xl flex-1 px-6 py-8">{children}</main>
      </div>
    </div>
  );
}
