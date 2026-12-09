import Link from "next/link";
import { RunList } from "./run-list";

export default function Home() {
  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-800 bg-slate-900/60 p-5">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-white">Invoice Operations Pipeline</h1>
          <p className="mt-1 text-sm text-slate-400">
            Real-time multi-agent invoice processing with automated risk scoring, policy checks, and human oversight.
          </p>
        </div>
        <div className="flex gap-2.5">
          <Link
            href="/submit"
            className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white shadow-sm transition hover:bg-blue-500"
          >
            + Submit Invoice
          </Link>
          <Link
            href="/approvals"
            className="rounded-lg border border-slate-700 bg-slate-800/80 px-4 py-2 text-sm font-medium text-slate-200 transition hover:bg-slate-800"
          >
            Review Approvals
          </Link>
        </div>
      </div>

      <RunList />
    </div>
  );
}
