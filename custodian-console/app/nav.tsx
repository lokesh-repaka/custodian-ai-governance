"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { signIn, signOut, useSession } from "next-auth/react";

const LINKS = [
  { href: "/", label: "Pipeline" },
  { href: "/submit", label: "Submit Invoice" },
  { href: "/approvals", label: "Approvals" },
  { href: "/audit", label: "Audit Log" },
  { href: "/ledger", label: "Ledger & Cost" },
  { href: "/kill-switch", label: "Kill Switch" },
  { href: "/policies", label: "Policies" },
];

export function Nav() {
  const pathname = usePathname();
  const { data: session, status } = useSession();

  return (
    <header className="sticky top-0 z-30 border-b border-slate-800/80 bg-slate-950/90 backdrop-blur">
      <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3">
        <div className="flex items-center gap-6">
          <Link href="/" className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-blue-500 to-indigo-600 text-sm font-bold text-white shadow-sm">
              C
            </span>
            <div className="leading-tight">
              <div className="text-sm font-semibold tracking-tight text-slate-100">Custodian</div>
              <div className="text-[10px] font-medium uppercase tracking-wider text-slate-400">
                AI Finance Governance
              </div>
            </div>
          </Link>
          <nav className="flex flex-wrap gap-1 text-sm">
            {LINKS.map((l) => {
              const active = pathname === l.href;
              return (
                <Link
                  key={l.href}
                  href={l.href}
                  className={
                    active
                      ? "rounded-md bg-slate-800 px-3 py-1.5 font-medium text-white shadow-sm"
                      : "rounded-md px-3 py-1.5 text-slate-400 transition-colors hover:bg-slate-900 hover:text-slate-200"
                  }
                >
                  {l.label}
                </Link>
              );
            })}
          </nav>
        </div>
        <div className="text-sm">
          {status === "authenticated" ? (
            <div className="flex items-center gap-3">
              <span className="rounded-full border border-slate-700 bg-slate-900 px-3 py-1 text-xs text-slate-300">
                <span className="font-medium text-white">{session.user?.name}</span>{" "}
                <span className="text-slate-400">· {session.roles?.join(", ") || "viewer"}</span>
              </span>
              <button
                onClick={() => signOut()}
                className="rounded-md border border-slate-700 px-2.5 py-1 text-xs text-slate-300 transition hover:border-slate-500 hover:text-white"
              >
                Sign out
              </button>
            </div>
          ) : (
            <button
              onClick={() => signIn("keycloak")}
              className="rounded-md bg-blue-600 px-3.5 py-1.5 text-xs font-medium text-white transition hover:bg-blue-500"
            >
              Sign in with SSO
            </button>
          )}
        </div>
      </div>
    </header>
  );
}
