"use client";

import { useState } from "react";
import Link from "next/link";

type RunResult = {
  thread_id: string;
  state: {
    task_state: string;
    extraction?: { vendor?: string; total?: number };
    audit_trail?: { step: string }[];
  };
};

export default function SubmitPage() {
  const [file, setFile] = useState<File | null>(null);
  const [invoiceId, setInvoiceId] = useState("");
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<RunResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function submit() {
    if (!file) {
      setError("choose an image file first");
      return;
    }
    const id = invoiceId.trim() || `upload-${Date.now()}`;
    setBusy(true);
    setError(null);
    setResult(null);

    const form = new FormData();
    form.set("file", file);
    form.set("invoice_id", id);

    const res = await fetch("/api/runs/upload", { method: "POST", body: form });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error ?? "upload failed");
    } else {
      setResult(data);
    }
    setBusy(false);
  }

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-white">Submit Invoice for Processing</h1>
        <p className="mt-1 text-sm text-slate-400">
          Upload an invoice image to run it through isolated OCR, prompt-injection screening, vendor risk scoring,
          policy authorization, and automated ledger settlement.
        </p>
      </div>

      <div className="flex flex-col gap-4 rounded-xl border border-slate-800 bg-slate-900/60 p-6">
        <div>
          <label className="mb-1.5 block text-sm font-medium text-slate-300">Invoice Image (PNG / JPG)</label>
          <input
            type="file"
            accept="image/*"
            onChange={(e) => setFile(e.target.files?.[0] ?? null)}
            className="block w-full text-sm text-slate-300 file:mr-4 file:rounded-lg file:border-0 file:bg-slate-800 file:px-4 file:py-2 file:text-sm file:font-medium file:text-white hover:file:bg-slate-700"
          />
        </div>
        <div>
          <label className="mb-1.5 block text-sm font-medium text-slate-300">
            Invoice ID <span className="font-normal text-slate-500">(optional — auto-generated if left blank)</span>
          </label>
          <input
            type="text"
            value={invoiceId}
            onChange={(e) => setInvoiceId(e.target.value)}
            placeholder="e.g. INV-2026-001"
            className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white placeholder-slate-500 focus:border-blue-500 focus:outline-none"
          />
        </div>
        <p className="text-xs text-slate-400">
          Vendor trust history is verified automatically against the payment ledger during risk scoring. See{" "}
          <Link href="/policies" className="text-blue-400 underline hover:text-blue-300">
            Policies
          </Link>{" "}
          for dual-approval and threshold rules.
        </p>
        <button
          disabled={busy}
          onClick={submit}
          className="w-fit rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-medium text-white shadow-sm transition hover:bg-blue-500 disabled:opacity-50"
        >
          {busy ? "Processing Invoice (OCR + Governance Checks)..." : "Submit & Run Pipeline"}
        </button>
      </div>

      {error && <p className="rounded-lg border border-red-800 bg-red-950/70 px-4 py-3 text-sm text-red-200">{error}</p>}

      {result && (
        <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-5 text-sm">
          <p className="mb-3 text-base">
            Invoice <span className="font-mono font-medium text-blue-300">{result.thread_id}</span> reached status{" "}
            <span className="rounded-full border border-slate-700 bg-slate-800 px-2.5 py-0.5 text-xs font-semibold text-white">
              {result.state.task_state}
            </span>
          </p>
          {result.state.extraction && (
            <p className="text-neutral-400">
              Extracted: {result.state.extraction.vendor ?? "-"}
              {result.state.extraction.total != null ? ` — $${result.state.extraction.total.toFixed(2)}` : ""}
            </p>
          )}
          <p className="mt-2">
            <Link href="/" className="text-neutral-300 underline">
              View it in the live pipeline
            </Link>
            {result.state.task_state === "pending_human" && (
              <>
                {" · "}
                <Link href="/approvals" className="text-neutral-300 underline">
                  It needs human approval
                </Link>
              </>
            )}
          </p>
        </div>
      )}
    </div>
  );
}
