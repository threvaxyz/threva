"use client";

import { useState } from "react";
import type { SourceCheck } from "@/lib/check/sources";

const STATUS: Record<string, { t: string; c: string }> = {
  exact: { t: "found, exact", c: "good" },
  normalised: { t: "found, normalised", c: "good" },
  partial: { t: "found in parts", c: "warn" },
  "not-found": { t: "not in the report", c: "bad" },
};

/** Every quote and number of one answer with where it was (or was not) found in the report. */
export function CheckTable({ side, model, check, report }: { side: "a" | "b"; model: string; check: SourceCheck; report: string }) {
  const [open, setOpen] = useState<number | null>(null);
  const excerpt = (span: [number, number] | null) => {
    if (!span) return null;
    const s = Math.max(0, span[0] - 60);
    const e = Math.min(report.length, span[1] + 60);
    return (
      <span className="mono block whitespace-pre-wrap break-words text-[11.5px] text-[var(--muted)]">
        …{report.slice(s, span[0])}
        <mark style={{ background: "rgba(99,211,161,.18)", color: "inherit" }}>{report.slice(span[0], span[1])}</mark>
        {report.slice(span[1], e)}…
      </span>
    );
  };
  return (
    <div className="card card-pad grid content-start gap-3" data-testid={`checks-${side}`}>
      <div className="flex items-center gap-2">
        <span className="lane-tag" style={side === "b" ? { background: "var(--b)", color: "#2a0e05" } : undefined}>{side.toUpperCase()}</span>
        <span className="mono min-w-0 truncate text-[12.5px]">{model}</span>
      </div>
      <div className="grid gap-1" data-rows="">
        <span className="text-[12px] text-[var(--faint)]">Quotes ({check.tally.quotesFound}/{check.tally.quotesTotal} found)</span>
        {check.quotes.length === 0 ? <span className="small">No quoted passage in this answer.</span> : null}
        {check.quotes.map((q, i) => (
          <button key={`q${i}`} type="button" className="grid gap-1 rounded-[10px] border border-[var(--line)] bg-transparent p-2 text-left" onClick={() => setOpen(open === i ? null : i)}>
            <span className={`chip ${STATUS[q.status].c} w-fit`}>{STATUS[q.status].t}{q.line ? ` · line ${q.line}` : ""}</span>
            <span className="min-w-0 text-[12.5px]">“{q.text.length > 160 ? `${q.text.slice(0, 160)}…` : q.text}”</span>
            {open === i ? excerpt(q.span) : null}
          </button>
        ))}
      </div>
      <div className="grid gap-1">
        <span className="text-[12px] text-[var(--faint)]">Numbers ({check.tally.numbersFound}/{check.tally.numbersTotal} found)</span>
        <div className="flex flex-wrap gap-1.5" data-pop="">
          {check.numbers.length === 0 ? <span className="small">No numbers in this answer.</span> : null}
          {check.numbers.map((n, i) => (
            <span key={`n${i}`} className={`chip pop mono ${n.found ? "good" : "bad"}`} title={n.found ? `report line ${n.line}${n.match === "value+unit" ? `, same unit "${n.unit}"` : ""}` : n.unit ? `no "${n.text}" with "${n.unit}" in the report` : "value not in the report"}>
              {n.text}
              {n.unit && n.unit !== "%" ? ` ${n.unit}` : ""} {n.found ? "✓" : "✗"}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}
