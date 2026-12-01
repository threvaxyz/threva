"use client";

import { useEffect, useState } from "react";
import { reportTextUrl } from "@/lib/bench/reports";
import { sampleById, type SampleRun } from "@/lib/bench/samples";
import { checkAnswer, type SourceCheck } from "@/lib/check/sources";
import type { Estimate } from "@/lib/bench/types";

export type LoadedSample = { sample: SampleRun; report: string; checkA: SourceCheck; checkB: SourceCheck; estimate: Estimate | null };

/** Fetches a sample run's report snapshot, runs the source checker on both answers in this browser, and asks for a live estimate. */
export function useSample(id: string) {
  const [state, setState] = useState<LoadedSample | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    const s = sampleById(id);
    if (!s) return;
    let dead = false;
    (async () => {
      try {
        const res = await fetch(reportTextUrl(s.reportId));
        if (!res.ok) throw new Error(`report ${res.status}`);
        const report = await res.text();
        const base = { sample: s, report, checkA: checkAnswer(s.answerA, report), checkB: checkAnswer(s.answerB, report), estimate: null as Estimate | null };
        if (!dead) setState(base);
        const e = await fetch("/api/estimate", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ reportId: s.reportId, instruction: s.instruction, modelA: s.modelA, modelB: s.modelB }),
        });
        const body = (await e.json().catch(() => null)) as { estimate?: Estimate } | null;
        if (!dead && body?.estimate) setState({ ...base, estimate: body.estimate });
      } catch {
        if (!dead) setError("The sample could not be loaded.");
      }
    })();
    return () => {
      dead = true;
    };
  }, [id]);
  return { data: state, error };
}
