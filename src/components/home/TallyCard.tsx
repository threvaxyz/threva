"use client";

import { useSample } from "@/components/bench/useSample";
import { scoreBps } from "@/lib/check/sources";

/** Floating card in feature 02: the source-check tally of a sample run, computed in this browser. */
export function TallyCard({ id }: { id: string }) {
  const { data } = useSample(id);
  const rows = data
    ? [
        { side: "A", model: data.sample.modelA, t: data.checkA.tally, cls: "ink-a" },
        { side: "B", model: data.sample.modelB, t: data.checkB.tally, cls: "ink-b" },
      ]
    : [];
  return (
    <div className="glass float w-full max-w-[420px]" data-testid="tally-card">
      <div className="flex items-center justify-between px-4 pb-1 pt-3 text-[13.5px]">
        <span className="font-medium">Source check</span>
        <span className="badge-sample text-[11px]">Sample run</span>
      </div>
      <div data-meter="" className="pb-2">
        {!data ? <div className="row text-[var(--faint)]">Checking…</div> : null}
        {rows.map((r) => {
          const s = scoreBps(r.t);
          return (
            <div key={r.side} className="row grid gap-1.5" style={{ display: "grid" }}>
              <div className="flex items-center justify-between gap-2">
                <span className="min-w-0 truncate"><span className={`mono ${r.cls}`}>{r.side}</span> · {r.model}</span>
                <span className="mono tnum text-[12px]">{(s / 100).toFixed(1)}%</span>
              </div>
              <div className={`meter ${r.side === "B" ? "b" : ""}`}><i style={{ "--k": s / 10_000 } as React.CSSProperties} /></div>
              <span className="text-[11.5px] text-[var(--muted)]">
                quotes {r.t.quotesFound}/{r.t.quotesTotal} · numbers {r.t.numbersFound}/{r.t.numbersTotal} found in the report
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
