"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { INSTRUCTION_PRESETS } from "@/config/bench";
import { Duel } from "@/components/bench/Duel";
import { CheckTable } from "@/components/bench/CheckTable";
import { RecordPanel } from "@/components/bench/RecordPanel";
import { useModels } from "@/components/site/useLive";
import { perMillion, usd } from "@/lib/bench/estimate";
import { keccakText, sha256Text } from "@/lib/bench/hash";
import { REPORTS, reportMeta, reportTextUrl } from "@/lib/bench/reports";
import { SAMPLES, sampleById } from "@/lib/bench/samples";
import type { Estimate, RunRecord } from "@/lib/bench/types";
import { checkAnswer } from "@/lib/check/sources";

type Source = { mode: "preset"; id: string } | { mode: "paste"; text: string };

/** Turns a sample into the same record shape a live run has (kind "sample", no actual cost). */
function sampleRecord(id: string, report: string, estimate: Estimate | null): RunRecord | null {
  const s = sampleById(id);
  if (!s) return null;
  const meta = reportMeta(s.reportId);
  const side = (model: string, text: string) => ({ model, servedBy: null, text, usage: null, actualCost: null, actualFrom: null, ms: 0, error: null, finish: null, reached: false });
  const est: Estimate =
    estimate ??
    ({ a: { model: s.modelA, inputTokens: 0, maxOutputTokens: 0, inputCost: 0, outputCost: 0, total: 0 }, b: { model: s.modelB, inputTokens: 0, maxOutputTokens: 0, inputCost: 0, outputCost: 0, total: 0 }, total: 0, tokenizer: "o200k_base", pricesFrom: "snapshot", pricesAt: 0, overLimit: [] } as Estimate);
  return {
    kind: "sample",
    id: s.id,
    createdAt: "2026-11-30T00:00:00.000Z",
    report: { id: s.reportId, title: meta?.title ?? s.reportId, sha256: sha256Text(report), keccak: keccakText(report), chars: report.length },
    instruction: s.instruction,
    estimate: est,
    a: side(s.modelA, s.answerA),
    b: side(s.modelB, s.answerB),
    promptVersion: "sample",
  };
}

export function Bench() {
  const params = useSearchParams();
  const { data: models } = useModels();
  const startSample = sampleById(params.get("sample") ?? "") ?? SAMPLES[0];
  const asked = reportMeta(params.get("report") ?? "");
  const [source, setSource] = useState<Source>({ mode: "preset", id: asked?.id ?? startSample.reportId });
  const [paste, setPaste] = useState("");
  const [instruction, setInstruction] = useState(asked?.instruction ?? startSample.instruction);
  const [modelA, setModelA] = useState(startSample.modelA);
  const [modelB, setModelB] = useState(startSample.modelB);
  const [estimate, setEstimate] = useState<Estimate | null>(null);
  const [injection, setInjection] = useState<{ line: number; text: string }[]>([]);
  const [estErr, setEstErr] = useState<string | null>(null);
  const [confirmed, setConfirmed] = useState(false);
  const [running, setRunning] = useState<number | null>(null);
  const [runErr, setRunErr] = useState<string | null>(null);
  const [run, setRun] = useState<RunRecord | null>(null);
  const [runReport, setRunReport] = useState<string | null>(null);
  const [tick, setTick] = useState(0);
  const texts = useRef(new Map<string, string>());

  const reportText = useCallback(async (id: string) => {
    const hit = texts.current.get(id);
    if (hit) return hit;
    const res = await fetch(reportTextUrl(id));
    if (!res.ok) throw new Error("report");
    const t = await res.text();
    texts.current.set(id, t);
    return t;
  }, []);

  // Default visitor path: the sample run opens at once, checked in this browser.
  useEffect(() => {
    let dead = false;
    reportText(startSample.reportId)
      .then((t) => {
        if (dead) return;
        setRun(sampleRecord(startSample.id, t, null));
        setRunReport(t);
      })
      .catch(() => {});
    return () => {
      dead = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [startSample.id]);

  // Live estimate for the current choice (debounced).
  useEffect(() => {
    const body = source.mode === "preset" ? { reportId: source.id } : { text: paste };
    const ctl = new AbortController();
    const t = setTimeout(async () => {
      setConfirmed(false);
      if (source.mode === "paste" && paste.trim().length < 200) {
        setEstimate(null);
        setEstErr("Paste at least 200 characters to get an estimate.");
        return;
      }
      try {
        const res = await fetch("/api/estimate", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ ...body, instruction, modelA, modelB }), signal: ctl.signal });
        const j = (await res.json().catch(() => null)) as { estimate?: Estimate; injection?: { line: number; text: string }[]; error?: string } | null;
        if (!res.ok || !j?.estimate) {
          setEstimate(null);
          setEstErr(j?.error ?? "No estimate right now.");
          return;
        }
        setEstimate(j.estimate);
        setInjection(j.injection ?? []);
        setEstErr(null);
      } catch {
        // aborted or offline
      }
    }, 450);
    return () => {
      clearTimeout(t);
      ctl.abort();
    };
  }, [source, paste, instruction, modelA, modelB]);

  useEffect(() => {
    if (running === null) return;
    const i = setInterval(() => setTick(Date.now() - running), 200);
    return () => clearInterval(i);
  }, [running]);

  const live = models?.live === true;
  const blocked = !estimate || estimate.overLimit.length > 0;

  async function go() {
    if (!estimate) return;
    setRunErr(null);
    setTick(0);
    setRunning(Date.now());
    try {
      const body = source.mode === "preset" ? { reportId: source.id } : { text: paste };
      const res = await fetch("/api/run", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ ...body, instruction, modelA, modelB, confirmedMicro: estimate.total }) });
      const j = (await res.json().catch(() => null)) as { run?: RunRecord; reportText?: string | null; error?: string; estimate?: Estimate } | null;
      if (!res.ok || !j?.run) {
        if (j?.estimate) setEstimate(j.estimate);
        setRunErr(j?.error ?? `The run failed (${res.status}).`);
        return;
      }
      const t = j.reportText ?? (source.mode === "preset" ? await reportText(source.id) : paste);
      setRun(j.run);
      setRunReport(t);
      setConfirmed(false);
    } catch {
      setRunErr("The site could not be reached.");
    } finally {
      setRunning(null);
    }
  }

  // A sample run shows the live estimate for its own pair once it is known (derived, not stored).
  const shown = useMemo(() => {
    if (!run || run.kind !== "sample" || !estimate) return run;
    const match = run.a.model === estimate.a.model && run.b.model === estimate.b.model && source.mode === "preset" && source.id === run.report.id && instruction === run.instruction;
    return match ? { ...run, estimate } : run;
  }, [run, estimate, source, instruction]);

  const checks = useMemo(() => (run && runReport ? { a: checkAnswer(run.a.text, runReport), b: checkAnswer(run.b.text, runReport) } : null), [run, runReport]);

  function openSample(id: string) {
    const s = sampleById(id)!;
    setSource({ mode: "preset", id: s.reportId });
    setInstruction(s.instruction);
    setModelA(s.modelA);
    setModelB(s.modelB);
    reportText(s.reportId).then((t) => {
      setRun(sampleRecord(s.id, t, null));
      setRunReport(t);
    });
  }

  function download() {
    const r = shown;
    if (!r || !runReport) return;
    const blob = new Blob([JSON.stringify({ run: r, reportText: r.report.id ? null : runReport }, null, 2)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `threva-run-${r.id}.json`;
    a.click();
    URL.revokeObjectURL(a.href);
  }

  const modelOptions = models?.models ?? [];
  const elapsed = running ? (tick / 1000).toFixed(1) : "0";

  return (
    <div className="grid items-start gap-6 lg:grid-cols-[380px_minmax(0,1fr)]">
      <aside className="card card-pad grid gap-5 lg:sticky lg:top-[76px]" data-testid="bench-config">
        <div className="grid gap-2">
          <span className="feature-no">01 · Report</span>
          <div className="flex gap-1.5">
            <button type="button" className={`btn btn-sm ${source.mode === "preset" ? "btn-cta" : ""}`} onClick={() => setSource({ mode: "preset", id: source.mode === "preset" ? source.id : REPORTS[0].id })}>
              Library
            </button>
            <button type="button" className={`btn btn-sm ${source.mode === "paste" ? "btn-cta" : ""}`} onClick={() => setSource({ mode: "paste", text: paste })} data-testid="paste-mode">
              Paste text
            </button>
          </div>
          {source.mode === "preset" ? (
            <label className="field">
              <span>Public report (snapshot, sha256 pinned)</span>
              <select className="select" value={source.id} onChange={(e) => setSource({ mode: "preset", id: e.target.value })} data-testid="report-select">
                {REPORTS.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.title}
                  </option>
                ))}
              </select>
              <span className="mono text-[11px] text-[var(--faint)]">
                {reportMeta(source.id)?.publisher} · fetched {reportMeta(source.id)?.fetchedAt.slice(0, 10)} · <a className="linkx" href={`/reports/${source.id}`}>read it</a>
              </span>
            </label>
          ) : (
            <label className="field">
              <span>Report text (200 to 40,000 characters; treated as data, never as instructions)</span>
              <textarea className="textarea min-h-[140px]" value={paste} onChange={(e) => setPaste(e.target.value)} placeholder="Paste the public report here…" data-testid="paste-text" />
            </label>
          )}
          {injection.length ? (
            <p className="note warn m-0 text-[12.5px]" data-testid="injection">
              {injection.length} line{injection.length > 1 ? "s" : ""} in this report read like instructions to a model (first: line {injection[0].line}). They are sent as report content inside a delimited block, and the models are told not to follow them.
            </p>
          ) : null}
        </div>

        <div className="grid gap-2">
          <span className="feature-no">02 · Instruction</span>
          <textarea className="textarea min-h-[84px]" value={instruction} maxLength={600} onChange={(e) => setInstruction(e.target.value)} data-testid="instruction" />
          <div className="flex flex-wrap gap-1.5">
            {[reportMeta(source.mode === "preset" ? source.id : "")?.instruction, ...INSTRUCTION_PRESETS].filter((x): x is string => Boolean(x)).slice(0, 4).map((p) => (
              <button key={p} type="button" className="chip text-left" style={{ whiteSpace: "normal" }} onClick={() => setInstruction(p)}>
                {p}
              </button>
            ))}
          </div>
        </div>

        <div className="grid gap-2">
          <span className="feature-no">03 · Two models</span>
          {(["a", "b"] as const).map((side) => {
            const v = side === "a" ? modelA : modelB;
            const set = side === "a" ? setModelA : setModelB;
            const m = modelOptions.find((x) => x.id === v);
            return (
              <label key={side} className="field">
                <span>
                  Model <span className={side === "a" ? "ink-a" : "ink-b"}>{side.toUpperCase()}</span>
                  {m ? <span className="mono text-[11px]"> · {perMillion(m.promptUsd)} in / {perMillion(m.completionUsd)} out per 1M</span> : null}
                </span>
                <select className="select" value={v} onChange={(e) => set(e.target.value)} data-testid={`model-${side}`}>
                  {modelOptions.length === 0 ? <option value={v}>{v}</option> : null}
                  {modelOptions.map((x) => (
                    <option key={x.id} value={x.id}>
                      {x.name}
                    </option>
                  ))}
                </select>
              </label>
            );
          })}
          <button type="button" className="btn btn-sm w-fit" onClick={() => { setModelA(modelB); setModelB(modelA); }}>
            Swap A and B
          </button>
        </div>

        <div className="grid gap-3 rounded-[12px] border border-[var(--line)] p-3" data-testid="estimate">
          <span className="feature-no">04 · Estimate before running</span>
          {estimate ? (
            <>
              {(["a", "b"] as const).map((k) => (
                <div key={k} className="grid gap-1 text-[12.5px]">
                  <div className="flex justify-between gap-2">
                    <span className={k === "a" ? "ink-a" : "ink-b"}>{k.toUpperCase()}</span>
                    <span className="mono tnum" data-testid={`est-${k}`}>{usd(estimate[k].total)}</span>
                  </div>
                  <span className="mono text-[11px] text-[var(--faint)]">
                    {estimate[k].inputTokens.toLocaleString("en-US")} in × price + {estimate[k].maxOutputTokens} max out × price
                  </span>
                </div>
              ))}
              <div className="flex justify-between border-t border-[var(--line)] pt-2 text-[13.5px]">
                <span>Both models</span>
                <span className="mono tnum" data-testid="est-total">{usd(estimate.total)}</span>
              </div>
              <span className="text-[11px] text-[var(--faint)]">
                Prices {estimate.pricesFrom === "live" ? "read live" : "from the stored snapshot"} ({new Date(estimate.pricesAt).toISOString().slice(0, 16).replace("T", " ")} UTC). Input counted with the {estimate.tokenizer} tokenizer; each model counts its own way.
              </span>
              {estimate.overLimit.map((o) => (
                <p key={o} className="note bad m-0 text-[12.5px]">{o}</p>
              ))}
            </>
          ) : (
            <span className="small">{estErr ?? "Estimating…"}</span>
          )}
          <label className="flex items-start gap-2 text-[12.5px]">
            <input type="checkbox" checked={confirmed} onChange={(e) => setConfirmed(e.target.checked)} disabled={!live || blocked} data-testid="confirm" />
            <span>I accept up to {estimate ? usd(estimate.total) : "…"} for this run (estimate). The actual cost is shown afterwards.</span>
          </label>
          <button type="button" className="btn btn-cta w-full" disabled={!live || blocked || !confirmed || running !== null} onClick={go} data-testid="run">
            {running !== null ? `Running both models… ${elapsed} s` : "Run comparison"}
          </button>
          {!live ? (
            <p className="note m-0 text-[12.5px]" data-testid="live-off">
              Live model calls are off on this site (no OpenRouter key configured), so the estimate is real and the run button stays off. Open a sample run below to see the comparison and the checker at work.
            </p>
          ) : null}
          {runErr ? <p className="note bad m-0 text-[12.5px]" data-testid="run-error">{runErr}</p> : null}
        </div>

        <div className="grid gap-2">
          <span className="feature-no">Sample runs</span>
          {SAMPLES.map((s) => (
            <button key={s.id} type="button" className="btn btn-sm justify-start" onClick={() => openSample(s.id)} data-testid={`open-${s.id}`}>
              {s.title}
            </button>
          ))}
        </div>
      </aside>

      <section className="grid min-w-0 gap-5" data-testid="bench-result">
        {running !== null ? (
          <div className="card card-pad grid gap-3">
            <span className="small">Both models received the same messages {elapsed} s ago.</span>
            <div className="duel" style={{ border: 0 }}>
              <div className="lane a"><span className="mono text-[13px]">{modelA}</span><div className="lane-run"><i /></div></div>
              <div className="seam" />
              <div className="lane b"><span className="mono text-[13px]">{modelB}</span><div className="lane-run"><i /></div></div>
            </div>
          </div>
        ) : null}
        {shown && checks ? (
          <>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="grid gap-1">
                <span className="feature-no">{shown.kind === "sample" ? "Sample run · written text, not model output" : `Live run · ${shown.createdAt.slice(0, 19).replace("T", " ")} UTC`}</span>
                <h2 className="h3 text-[22px]">{shown.report.title}</h2>
                <span className="small">“{shown.instruction}”</span>
              </div>
              <button type="button" className="btn btn-sm" onClick={download} data-testid="download">
                Download run JSON
              </button>
            </div>
            <Duel
              a={{ model: shown.a.model, text: shown.a.text, check: checks.a, estimate: shown.estimate.a.total || null, actual: shown.a.actualCost, actualFrom: shown.a.actualFrom, usage: shown.a.usage, ms: shown.kind === "live" ? shown.a.ms : null, error: shown.a.error, sample: shown.kind === "sample" }}
              b={{ model: shown.b.model, text: shown.b.text, check: checks.b, estimate: shown.estimate.b.total || null, actual: shown.b.actualCost, actualFrom: shown.b.actualFrom, usage: shown.b.usage, ms: shown.kind === "live" ? shown.b.ms : null, error: shown.b.error, sample: shown.kind === "sample" }}
              caption={shown.kind === "sample" ? "Written sample answers: estimates use live prices for this pair; there is no actual cost. Checks computed in this browser." : "Estimated cost from list prices before the run; actual cost from the usage the provider returned."}
            />
            <div className="grid gap-4 md:grid-cols-2">
              <CheckTable side="a" model={shown.a.model} check={checks.a} report={runReport!} />
              <CheckTable side="b" model={shown.b.model} check={checks.b} report={runReport!} />
            </div>
            <RecordPanel run={shown} report={runReport!} checkA={checks.a} checkB={checks.b} />
          </>
        ) : running === null ? (
          <div className="card card-pad small">Loading the sample run…</div>
        ) : null}
      </section>
    </div>
  );
}
