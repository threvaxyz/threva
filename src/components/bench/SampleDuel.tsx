"use client";

import { Duel } from "@/components/bench/Duel";
import { useSample } from "@/components/bench/useSample";

/** A sample run as a duel: checks computed in this browser, estimates from live prices. */
export function SampleDuel({ id, compact = false }: { id: string; compact?: boolean }) {
  const { data, error } = useSample(id);
  if (error) return <p className="note bad">{error}</p>;
  if (!data) return <div className="card card-pad small">Loading the sample run and checking its sources…</div>;
  const { sample, checkA, checkB, estimate } = data;
  return (
    <Duel
      compact={compact}
      a={{ model: sample.modelA, text: sample.answerA, check: checkA, estimate: estimate?.a.total ?? null, actual: null, sample: true }}
      b={{ model: sample.modelB, text: sample.answerB, check: checkB, estimate: estimate?.b.total ?? null, actual: null, sample: true }}
      caption={
        <>
          {sample.note} Source checks were computed just now in your browser against the stored report; estimates use live
          OpenRouter prices{estimate ? ` (${estimate.a.inputTokens.toLocaleString("en-US")} input tokens, ${estimate.a.maxOutputTokens} max output per model)` : ""}.
        </>
      }
    />
  );
}
