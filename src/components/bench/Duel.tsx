"use client";

import { segments } from "@/lib/bench/highlight";
import { usd } from "@/lib/bench/estimate";
import { scoreBps, verdict, type SourceCheck } from "@/lib/check/sources";
import { VERDICT } from "@/lib/chain/reasons";

export type LaneData = {
  model: string;
  text: string;
  check: SourceCheck;
  /** micro-USD */
  estimate: number | null;
  /** micro-USD from the provider, null when unknown */
  actual: number | null;
  actualFrom?: "returned" | "computed" | null;
  usage?: { promptTokens: number; completionTokens: number } | null;
  ms?: number | null;
  error?: string | null;
  sample?: boolean;
};

function Tally({ c }: { c: SourceCheck }) {
  const t = c.tally;
  return (
    <div className="flex flex-wrap gap-1.5" data-pop="">
      <span className={`chip pop ${t.quotesTotal && t.quotesFound === t.quotesTotal ? "good" : t.quotesTotal ? "bad" : ""}`}>
        Quotes {t.quotesFound}/{t.quotesTotal} found
      </span>
      <span className={`chip pop ${t.numbersTotal && t.numbersFound === t.numbersTotal ? "good" : t.numbersTotal ? "bad" : ""}`}>
        Numbers {t.numbersFound}/{t.numbersTotal} found
      </span>
    </div>
  );
}

function Lane({ side, d, maxCost, compact }: { side: "a" | "b"; d: LaneData; maxCost: number; compact?: boolean }) {
  const segs = segments(d.text, d.check);
  return (
    <div className={`lane ${side}`} data-testid={`lane-${side}`}>
      <div className="lane-head">
        <span className="lane-tag">{side.toUpperCase()}</span>
        <span className="mono min-w-0 truncate text-[13px]" title={d.model}>
          {d.model}
        </span>
      </div>
      {d.sample ? <span className="badge-sample w-fit">Sample run · not a live model output</span> : null}
      <div className="grid gap-1.5" data-meter="">
        <div className="flex items-baseline justify-between gap-2 text-[12.5px]">
          <span className="text-[var(--muted)]">Estimated cost</span>
          <span className="mono tnum">{d.estimate === null ? "…" : usd(d.estimate)}</span>
        </div>
        <div className="meter">
          <i style={{ "--k": d.estimate && maxCost ? Math.max(0.03, d.estimate / maxCost) : 0 } as React.CSSProperties} />
          {d.actual !== null && maxCost ? <i className="actual" style={{ "--k": Math.max(0.02, d.actual / maxCost) } as React.CSSProperties} /> : null}
        </div>
        <div className="flex items-baseline justify-between gap-2 text-[12.5px]">
          <span className="text-[var(--muted)]">Actual cost</span>
          <span className="mono tnum" data-testid={`actual-${side}`}>
            {d.sample ? "none (sample)" : d.actual === null ? "not returned" : `${usd(d.actual)}${d.actualFrom === "computed" ? " (from returned tokens)" : ""}`}
          </span>
        </div>
        {d.usage ? (
          <span className="small mono text-[11.5px]">
            {d.usage.promptTokens.toLocaleString("en-US")} in · {d.usage.completionTokens.toLocaleString("en-US")} out{d.ms ? ` · ${(d.ms / 1000).toFixed(1)} s` : ""}
          </span>
        ) : null}
      </div>
      <Tally c={d.check} />
      {d.error ? <p className="note bad m-0">{d.error}</p> : null}
      <div className={`answer ${compact ? "max-h-[260px] overflow-hidden" : ""}`} data-testid={`answer-${side}`}>
        {segs.map((s, i) =>
          s.kind === "plain" ? (
            <span key={i}>{s.text}</span>
          ) : (
            <mark key={i} className={s.kind} title={s.title}>
              {s.text}
            </mark>
          ),
        )}
      </div>
    </div>
  );
}

/** Two answers side by side, cost meters under each model, and the verdict bar across the bottom. */
export function Duel({ a, b, compact = false, caption }: { a: LaneData; b: LaneData; compact?: boolean; caption?: React.ReactNode }) {
  const maxCost = Math.max(a.estimate ?? 0, b.estimate ?? 0, a.actual ?? 0, b.actual ?? 0);
  const sa = scoreBps(a.check.tally);
  const sb = scoreBps(b.check.tally);
  const v = verdict(a.check.tally, b.check.tally);
  return (
    <div className="card overflow-hidden p-0" data-reveal="">
      <div className="duel">
        <Lane side="a" d={a} maxCost={maxCost} compact={compact} />
        <div className="seam" aria-hidden="true">
          <span>same report · same instruction</span>
        </div>
        <Lane side="b" d={b} maxCost={maxCost} compact={compact} />
      </div>
      <div className="verdict" data-testid="verdict">
        <div className="flex flex-wrap items-baseline justify-between gap-2 text-[13px]">
          <span>
            <span className="ink-a mono">{(sa / 100).toFixed(1)}%</span> <span className="text-[var(--muted)]">of A&apos;s claims found</span>
          </span>
          <strong className="font-medium" data-testid="verdict-text">
            {VERDICT[v]}
          </strong>
          <span>
            <span className="text-[var(--muted)]">of B&apos;s claims found</span> <span className="ink-b mono">{(sb / 100).toFixed(1)}%</span>
          </span>
        </div>
        <div className="bar" aria-hidden="true">
          <span className="sa" style={{ flexGrow: Math.max(1, sa) }} />
          <span className="gap" />
          <span className="sb" style={{ flexGrow: Math.max(1, sb) }} />
        </div>
        {caption ? <div className="small text-[12px]">{caption}</div> : null}
      </div>
    </div>
  );
}
