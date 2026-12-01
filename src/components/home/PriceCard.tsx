"use client";

import { useModels } from "@/components/site/useLive";
import { perMillion } from "@/lib/bench/estimate";

/** Floating card in feature 01: allowlisted models with their live price per 1M input and output tokens. */
export function PriceCard() {
  const { data, error } = useModels();
  const list = data ? [...data.models].sort((a, b) => a.promptUsd - b.promptUsd) : [];
  return (
    <div className="glass float w-full max-w-[400px]" data-testid="price-card">
      <div className="flex items-center justify-between px-4 pb-1 pt-3 text-[13.5px]">
        <span className="font-medium">Price per 1M tokens · in / out</span>
        <span className="mono text-[11px] text-[var(--faint)]">{data ? (data.source === "live" ? "live" : "snapshot") : ""}</span>
      </div>
      <div data-rows="" className="pb-1.5">
        {error && !data ? <div className="row">Prices could not be read right now.</div> : null}
        {(data ? list.slice(0, 5) : [0, 1, 2, 3, 4]).map((m, i) =>
          typeof m === "number" ? (
            <div key={i} className="row text-[var(--faint)]">Loading…</div>
          ) : (
            <div key={m.id} className="row">
              <span className="min-w-0 flex-1 truncate" title={m.id}>{m.name}</span>
              <span className="mono tnum text-[12px] text-[var(--muted)]">
                {perMillion(m.promptUsd)} / {perMillion(m.completionUsd)}
              </span>
            </div>
          ),
        )}
      </div>
      {data ? <p className="m-0 px-4 pb-3 text-[11.5px] text-[var(--faint)]">Fetched {new Date(data.fetchedAt).toISOString().slice(0, 16).replace("T", " ")} UTC from openrouter.ai/api/v1/models</p> : null}
    </div>
  );
}
