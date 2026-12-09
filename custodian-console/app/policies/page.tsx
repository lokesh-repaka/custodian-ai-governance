"use client";

import { useEffect, useState } from "react";

type History = { hash: string; author: string; date: string; message: string };
type FileDetail = { path: string; content: string; history: History[] };

export default function PoliciesPage() {
  const [files, setFiles] = useState<string[]>([]);
  const [selected, setSelected] = useState<string | null>(null);
  const [detail, setDetail] = useState<FileDetail | null>(null);

  useEffect(() => {
    fetch("/api/policies")
      .then((r) => r.json())
      .then((d) => setFiles(d.files ?? []));
  }, []);

  useEffect(() => {
    if (!selected) return;
    setDetail(null);
    fetch(`/api/policies/${selected}`)
      .then((r) => r.json())
      .then(setDetail);
  }, [selected]);

  return (
    <div className="flex flex-col gap-6 md:flex-row">
      <div className="w-full shrink-0 md:w-64">
        <h1 className="text-2xl font-semibold tracking-tight text-white">Governance Policies</h1>
        <p className="mt-1 text-xs text-slate-400">Cedar static rules &amp; Dogwood temporal rate limits.</p>
        <ul className="mt-4 flex flex-col gap-1">
          {files.map((f) => (
            <li key={f}>
              <button
                onClick={() => setSelected(f)}
                className={`w-full truncate rounded-lg px-3 py-2 text-left font-mono text-xs transition ${
                  selected === f
                    ? "bg-blue-600/20 font-medium text-blue-200 border border-blue-500/40"
                    : "text-slate-300 hover:bg-slate-900"
                }`}
              >
                {f}
              </button>
            </li>
          ))}
        </ul>
      </div>

      <div className="flex-1">
        {!selected && (
          <div className="rounded-xl border border-dashed border-slate-800 p-8 text-center text-sm text-slate-400">
            Select a policy file on the left to inspect its rules and change history.
          </div>
        )}
        {selected && !detail && <p className="text-sm text-slate-400">Loading policy...</p>}
        {detail && (
          <div className="flex flex-col gap-4">
            <pre className="overflow-x-auto rounded-xl border border-slate-800 bg-slate-950 p-4 text-xs text-slate-200">
              {detail.content}
            </pre>
            <div className="rounded-xl border border-slate-800 bg-slate-900/40 p-4">
              <h2 className="text-sm font-semibold text-slate-300">Git Change History</h2>
              {detail.history.length === 0 ? (
                <p className="mt-1 text-xs text-slate-500">No commits yet for this file.</p>
              ) : (
                <ul className="mt-2 flex flex-col gap-2">
                  {detail.history.map((h) => (
                    <li key={h.hash} className="rounded-lg border border-slate-800/80 bg-slate-950/60 p-2.5 text-xs">
                      <div className="font-mono text-blue-400">{h.hash.slice(0, 8)}</div>
                      <div className="mt-0.5 text-slate-200">{h.message}</div>
                      <div className="mt-0.5 text-slate-500">
                        {h.author} · {new Date(h.date).toLocaleString()}
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
