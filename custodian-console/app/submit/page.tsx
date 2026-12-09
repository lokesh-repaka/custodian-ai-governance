"use client";

import { useEffect, useState } from "react";
import Link from "next/link";

type LineItem = {
  description: string;
  qty: number | null;
  unit_price: number | null;
  amount: number | null;
};

type Extraction = {
  vendor?: string | null;
  date?: string | null;
  address?: string | null;
  subtotal?: number | null;
  tax?: number | null;
  total?: number | null;
  line_items?: LineItem[];
  confidence?: number;
};

type AnomalySignal = {
  code: string;
  severity: string;
  label: string;
  detail: string;
};

type RunResult = {
  thread_id: string;
  state: {
    task_state: string;
    extraction?: Extraction;
    anomalies?: { is_anomalous?: boolean; anomaly_score?: number; signals?: AnomalySignal[] };
    risk?: { risk_level?: string; risk_score?: number; anomaly_explanation?: string | null };
    audit_trail?: { step: string }[];
  };
};

function fmtNum(n?: number | null): string {
  return n != null ? `$${n.toFixed(2)}` : "-";
}

function buildOcrFromDraft(draft: Extraction): string {
  const lines: string[] = [
    `Vendor: ${draft.vendor || "Unknown"}`,
    draft.date ? `Date: ${draft.date}` : "",
    draft.address ? `Address: ${draft.address}` : "",
    "",
    "Line Items:",
    ...(draft.line_items ?? []).map(
      (li) =>
        `- ${li.description || "Item"} | Qty: ${li.qty ?? 1} | Unit Price: ${li.unit_price ?? ""} | Amount: ${li.amount ?? ""}`
    ),
    "",
    draft.subtotal != null ? `Subtotal: ${draft.subtotal.toFixed(2)}` : "",
    draft.tax != null ? `Tax: ${draft.tax.toFixed(2)}` : "",
    `Total: ${draft.total != null ? draft.total.toFixed(2) : "0.00"}`,
  ];
  return lines.filter((l) => l !== "").join("\n");
}

export default function SubmitPage() {
  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [invoiceId, setInvoiceId] = useState("");
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<RunResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState<Extraction>({});
  const [revCount, setRevCount] = useState(1);

  useEffect(() => {
    if (!file) {
      setPreviewUrl(null);
      return;
    }
    const url = URL.createObjectURL(file);
    setPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  function syncDraft(ext?: Extraction) {
    setDraft({
      vendor: ext?.vendor ?? "",
      date: ext?.date ?? "",
      address: ext?.address ?? "",
      subtotal: ext?.subtotal ?? null,
      tax: ext?.tax ?? null,
      total: ext?.total ?? null,
      line_items: (ext?.line_items ?? []).map((li) => ({ ...li })),
    });
  }

  async function submit() {
    if (!file) {
      setError("Choose an invoice image or PDF first.");
      return;
    }
    const id = invoiceId.trim() || `upload-${Date.now()}`;
    setBusy(true);
    setError(null);
    setResult(null);
    setEditing(false);

    const form = new FormData();
    form.set("file", file);
    form.set("invoice_id", id);

    try {
      const res = await fetch("/api/runs/upload", { method: "POST", body: form });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Upload failed");
      } else {
        setResult(data);
        syncDraft(data.state?.extraction);
        setRevCount(1);
      }
    } catch (e) {
      setError(String(e));
    } finally {
      setBusy(false);
    }
  }

  async function resubmitEdited() {
    if (!result) return;
    const baseId = result.thread_id.replace(/-r\d+$/, "");
    const nextRev = revCount + 1;
    const nextId = `${baseId}-r${nextRev}`;
    setBusy(true);
    setError(null);

    try {
      const res = await fetch("/api/runs/resubmit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          invoice_id: nextId,
          ocr_text: buildOcrFromDraft(draft),
          source: "human-corrected-upload",
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Re-submit failed");
      } else {
        setResult(data);
        syncDraft(data.state?.extraction);
        setRevCount(nextRev);
        setEditing(false);
      }
    } catch (e) {
      setError(String(e));
    } finally {
      setBusy(false);
    }
  }

  function updateLineItem(idx: number, patch: Partial<LineItem>) {
    setDraft((prev) => {
      const items = [...(prev.line_items ?? [])];
      items[idx] = { ...items[idx], ...patch };
      return { ...prev, line_items: items };
    });
  }

  function addLineItem() {
    setDraft((prev) => ({
      ...prev,
      line_items: [...(prev.line_items ?? []), { description: "", qty: 1, unit_price: 0, amount: 0 }],
    }));
  }

  function removeLineItem(idx: number) {
    setDraft((prev) => ({
      ...prev,
      line_items: (prev.line_items ?? []).filter((_, i) => i !== idx),
    }));
  }

  const isPdf = file?.type === "application/pdf" || file?.name.toLowerCase().endsWith(".pdf");
  const ext = result?.state?.extraction;
  const lineItems = editing ? draft.line_items ?? [] : ext?.line_items ?? [];

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-white">Upload Invoice</h1>
        <p className="mt-1 text-sm text-slate-400">
          Upload an invoice image or PDF to run it through isolated OCR, prompt-injection screening,
          vendor risk scoring, policy authorization, and automated ledger settlement.
        </p>
      </div>

      <div className="flex flex-col gap-4 rounded-xl border border-slate-800 bg-slate-900/60 p-6">
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1.5 block text-sm font-medium text-slate-300">
              Invoice Document (PNG / JPG / PDF)
            </label>
            <input
              type="file"
              accept="image/*,application/pdf,.pdf"
              onChange={(e) => {
                setFile(e.target.files?.[0] ?? null);
                setResult(null);
                setError(null);
                setEditing(false);
              }}
              className="block w-full text-sm text-slate-300 file:mr-4 file:rounded-lg file:border-0 file:bg-slate-800 file:px-4 file:py-2 file:text-sm file:font-medium file:text-white hover:file:bg-slate-700"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-sm font-medium text-slate-300">
              Invoice ID <span className="font-normal text-slate-500">(optional)</span>
            </label>
            <input
              type="text"
              value={invoiceId}
              onChange={(e) => setInvoiceId(e.target.value)}
              placeholder="e.g. INV-2026-001"
              className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white placeholder-slate-500 focus:border-blue-500 focus:outline-none"
            />
          </div>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs text-slate-400">
            Vendor trust history is verified automatically against the payment ledger. See{" "}
            <Link href="/policies" className="text-blue-400 underline hover:text-blue-300">
              Policies
            </Link>{" "}
            for dual-approval and threshold rules.
          </p>
          <button
            disabled={busy}
            onClick={submit}
            className="rounded-lg bg-blue-600 px-6 py-2.5 text-sm font-medium text-white shadow-sm transition hover:bg-blue-500 disabled:opacity-50"
          >
            {busy ? "Processing..." : "Submit"}
          </button>
        </div>
      </div>

      {error && (
        <p className="rounded-lg border border-red-800 bg-red-950/70 px-4 py-3 text-sm text-red-200">
          {error}
        </p>
      )}

      {(previewUrl || result) && (
        <div className="grid gap-6 lg:grid-cols-2">
          {/* Left Side: Uploaded Image / PDF Preview */}
          <div className="flex flex-col gap-3 rounded-xl border border-slate-800 bg-slate-900/60 p-5">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-300">
                Uploaded Document
              </h2>
              {file && <span className="truncate text-xs text-slate-400">{file.name}</span>}
            </div>
            {previewUrl ? (
              isPdf ? (
                <iframe
                  src={previewUrl}
                  title="Uploaded Invoice PDF"
                  className="h-[560px] w-full rounded-lg border border-slate-800 bg-white"
                />
              ) : (
                <img
                  src={previewUrl}
                  alt="Uploaded invoice preview"
                  className="max-h-[560px] w-full rounded-lg border border-slate-800 bg-slate-950 object-contain"
                />
              )
            ) : (
              <div className="flex h-64 items-center justify-center rounded-lg border border-dashed border-slate-800 text-xs text-slate-500">
                No file preview available
              </div>
            )}
          </div>

          {/* Right Side: Extracted Information + Line Items Table + Edit */}
          <div className="flex flex-col gap-4 rounded-xl border border-slate-800 bg-slate-900/60 p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-300">
                  Extracted Information
                </h2>
                {result && (
                  <p className="mt-0.5 text-xs text-slate-400">
                    Run <span className="font-mono text-blue-300">{result.thread_id}</span> ·{" "}
                    <span className="rounded-full border border-slate-700 bg-slate-800 px-2 py-0.5 text-[11px] font-semibold text-white">
                      {result.state.task_state}
                    </span>
                  </p>
                )}
              </div>
              {result && !editing && (
                <button
                  onClick={() => setEditing(true)}
                  className="rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-200 transition hover:bg-slate-700"
                >
                  Edit
                </button>
              )}
            </div>

            {!result ? (
              <div className="flex h-64 items-center justify-center rounded-lg border border-dashed border-slate-800 text-sm text-slate-400">
                Click <span className="mx-1 font-semibold text-white">Submit</span> to extract fields and run governance checks.
              </div>
            ) : (
              <>
                {((result.state.anomalies?.signals && result.state.anomalies.signals.length > 0) ||
                  result.state.risk?.anomaly_explanation) && (
                  <div className="flex flex-col gap-2 rounded-lg border border-amber-800/60 bg-amber-950/30 p-3">
                    {result.state.anomalies?.signals && result.state.anomalies.signals.length > 0 && (
                      <div className="flex flex-wrap gap-1.5">
                        {result.state.anomalies.signals.map((s) => (
                          <span
                            key={s.code}
                            title={s.detail}
                            className={`rounded-full border px-2.5 py-0.5 text-xs font-medium ${
                              s.severity === "high"
                                ? "border-red-700/70 bg-red-950/70 text-red-200"
                                : "border-amber-700/70 bg-amber-950/70 text-amber-200"
                            }`}
                          >
                            {s.label}
                          </span>
                        ))}
                      </div>
                    )}
                    {result.state.risk?.anomaly_explanation && (
                      <p className="text-xs leading-relaxed text-amber-100/90">
                        <span className="font-semibold text-amber-200">AI Anomaly Explanation: </span>
                        {result.state.risk.anomaly_explanation}
                      </p>
                    )}
                  </div>
                )}

                {/* Header Fields Table */}
                <div className="overflow-hidden rounded-lg border border-slate-800 bg-slate-950/60">
                  <table className="w-full text-sm">
                    <tbody className="divide-y divide-slate-800/80">
                      <tr>
                        <td className="w-32 px-3 py-2 text-xs font-medium text-slate-400">Vendor</td>
                        <td className="px-3 py-2 text-slate-100">
                          {editing ? (
                            <input
                              value={draft.vendor ?? ""}
                              onChange={(e) => setDraft({ ...draft, vendor: e.target.value })}
                              className="w-full rounded border border-slate-700 bg-slate-900 px-2 py-1 text-sm text-white"
                            />
                          ) : (
                            ext?.vendor ?? "-"
                          )}
                        </td>
                      </tr>
                      <tr>
                        <td className="px-3 py-2 text-xs font-medium text-slate-400">Date</td>
                        <td className="px-3 py-2 text-slate-100">
                          {editing ? (
                            <input
                              value={draft.date ?? ""}
                              onChange={(e) => setDraft({ ...draft, date: e.target.value })}
                              className="w-full rounded border border-slate-700 bg-slate-900 px-2 py-1 text-sm text-white"
                            />
                          ) : (
                            ext?.date ?? "-"
                          )}
                        </td>
                      </tr>
                      <tr>
                        <td className="px-3 py-2 text-xs font-medium text-slate-400">Address</td>
                        <td className="px-3 py-2 text-slate-100">
                          {editing ? (
                            <input
                              value={draft.address ?? ""}
                              onChange={(e) => setDraft({ ...draft, address: e.target.value })}
                              className="w-full rounded border border-slate-700 bg-slate-900 px-2 py-1 text-sm text-white"
                            />
                          ) : (
                            ext?.address ?? "-"
                          )}
                        </td>
                      </tr>
                      <tr>
                        <td className="px-3 py-2 text-xs font-medium text-slate-400">Subtotal / Tax</td>
                        <td className="px-3 py-2 tabular-nums text-slate-200">
                          {editing ? (
                            <div className="flex gap-2">
                              <input
                                type="number"
                                step="0.01"
                                placeholder="Subtotal"
                                value={draft.subtotal ?? ""}
                                onChange={(e) =>
                                  setDraft({ ...draft, subtotal: e.target.value === "" ? null : Number(e.target.value) })
                                }
                                className="w-1/2 rounded border border-slate-700 bg-slate-900 px-2 py-1 text-sm text-white"
                              />
                              <input
                                type="number"
                                step="0.01"
                                placeholder="Tax"
                                value={draft.tax ?? ""}
                                onChange={(e) =>
                                  setDraft({ ...draft, tax: e.target.value === "" ? null : Number(e.target.value) })
                                }
                                className="w-1/2 rounded border border-slate-700 bg-slate-900 px-2 py-1 text-sm text-white"
                              />
                            </div>
                          ) : (
                            `${fmtNum(ext?.subtotal)} / ${fmtNum(ext?.tax)}`
                          )}
                        </td>
                      </tr>
                      <tr>
                        <td className="px-3 py-2 text-xs font-medium text-slate-400">Total</td>
                        <td className="px-3 py-2 font-semibold tabular-nums text-white">
                          {editing ? (
                            <input
                              type="number"
                              step="0.01"
                              value={draft.total ?? ""}
                              onChange={(e) =>
                                setDraft({ ...draft, total: e.target.value === "" ? null : Number(e.target.value) })
                              }
                              className="w-full rounded border border-slate-700 bg-slate-900 px-2 py-1 text-sm text-white"
                            />
                          ) : (
                            fmtNum(ext?.total)
                          )}
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>

                {/* Line Items Table */}
                <div className="flex flex-col gap-2">
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                      Line Items
                    </h3>
                    {editing && (
                      <button
                        onClick={addLineItem}
                        className="rounded border border-slate-700 px-2 py-0.5 text-xs text-blue-300 hover:bg-slate-800"
                      >
                        + Add Row
                      </button>
                    )}
                  </div>
                  <div className="overflow-x-auto rounded-lg border border-slate-800 bg-slate-950/60">
                    <table className="w-full text-xs">
                      <thead>
                        <tr className="border-b border-slate-800 bg-slate-900/80 text-left text-[11px] uppercase tracking-wider text-slate-400">
                          <th className="px-3 py-2">Description</th>
                          <th className="px-3 py-2 text-right">Qty</th>
                          <th className="px-3 py-2 text-right">Unit Price</th>
                          <th className="px-3 py-2 text-right">Amount</th>
                          {editing && <th className="px-2 py-2" />}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-800/70">
                        {lineItems.length === 0 ? (
                          <tr>
                            <td colSpan={editing ? 5 : 4} className="px-3 py-4 text-center text-slate-500">
                              No line items extracted
                            </td>
                          </tr>
                        ) : (
                          lineItems.map((li, idx) => (
                            <tr key={idx}>
                              <td className="px-3 py-2 text-slate-200">
                                {editing ? (
                                  <input
                                    value={li.description}
                                    onChange={(e) => updateLineItem(idx, { description: e.target.value })}
                                    className="w-full rounded border border-slate-700 bg-slate-900 px-2 py-1 text-xs text-white"
                                  />
                                ) : (
                                  li.description
                                )}
                              </td>
                              <td className="px-3 py-2 text-right tabular-nums text-slate-300">
                                {editing ? (
                                  <input
                                    type="number"
                                    value={li.qty ?? ""}
                                    onChange={(e) =>
                                      updateLineItem(idx, { qty: e.target.value === "" ? null : Number(e.target.value) })
                                    }
                                    className="w-16 rounded border border-slate-700 bg-slate-900 px-2 py-1 text-right text-xs text-white"
                                  />
                                ) : (
                                  li.qty ?? "-"
                                )}
                              </td>
                              <td className="px-3 py-2 text-right tabular-nums text-slate-300">
                                {editing ? (
                                  <input
                                    type="number"
                                    step="0.01"
                                    value={li.unit_price ?? ""}
                                    onChange={(e) =>
                                      updateLineItem(idx, {
                                        unit_price: e.target.value === "" ? null : Number(e.target.value),
                                      })
                                    }
                                    className="w-20 rounded border border-slate-700 bg-slate-900 px-2 py-1 text-right text-xs text-white"
                                  />
                                ) : (
                                  fmtNum(li.unit_price)
                                )}
                              </td>
                              <td className="px-3 py-2 text-right font-medium tabular-nums text-slate-100">
                                {editing ? (
                                  <input
                                    type="number"
                                    step="0.01"
                                    value={li.amount ?? ""}
                                    onChange={(e) =>
                                      updateLineItem(idx, {
                                        amount: e.target.value === "" ? null : Number(e.target.value),
                                      })
                                    }
                                    className="w-20 rounded border border-slate-700 bg-slate-900 px-2 py-1 text-right text-xs text-white"
                                  />
                                ) : (
                                  fmtNum(li.amount)
                                )}
                              </td>
                              {editing && (
                                <td className="px-2 py-2 text-right">
                                  <button
                                    onClick={() => removeLineItem(idx)}
                                    className="text-red-400 hover:text-red-300"
                                  >
                                    ×
                                  </button>
                                </td>
                              )}
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>

                {editing ? (
                  <div className="flex items-center gap-2 pt-1">
                    <button
                      disabled={busy}
                      onClick={resubmitEdited}
                      className="rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-blue-500 disabled:opacity-50"
                    >
                      {busy ? "Re-running Pipeline..." : "Submit"}
                    </button>
                    <button
                      disabled={busy}
                      onClick={() => {
                        syncDraft(result.state.extraction);
                        setEditing(false);
                      }}
                      className="rounded-lg border border-slate-700 px-4 py-2 text-xs text-slate-300 hover:bg-slate-800"
                    >
                      Cancel
                    </button>
                  </div>
                ) : (
                  <div className="flex flex-wrap gap-3 pt-1 text-xs">
                    <Link href="/" className="text-blue-400 underline hover:text-blue-300">
                      View in Pipeline →
                    </Link>
                    {result.state.task_state === "pending_human" && (
                      <Link href="/approvals" className="text-amber-300 underline hover:text-amber-200">
                        Review in Approvals →
                      </Link>
                    )}
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
