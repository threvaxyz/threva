"use client";

import { CountUp } from "@/components/site/CountUp";
import { useChain } from "@/components/site/useChain";
import { useModels } from "@/components/site/useLive";
import { REPORTS } from "@/lib/bench/reports";
import { registryLive } from "@/config/contracts";

/** The reference's client-logo strip, turned into a strip of facts read live (models and prices, chain head, contract state). */
export function Facts() {
  const { data: m } = useModels();
  const { data: c } = useChain();
  return (
    <div className="logo-strip" data-rows="" data-testid="facts">
      <span>
        <span className="mono text-[var(--ink)]"><CountUp value={m ? m.models.length : null} /></span> models on the allowlist
      </span>
      <span>
        prices {m ? (m.source === "live" ? "read live from OpenRouter" : "from the 30 Nov snapshot (live list unreachable)") : "loading"}
      </span>
      <span>
        <span className="mono text-[var(--ink)]">{REPORTS.length}</span> public reports, sha256 pinned
      </span>
      <span>
        Robinhood Chain block <span className="mono text-[var(--ink)]"><CountUp value={c?.block ?? null} /></span>
      </span>
      <span>{registryLive() ? "ThrevaRunRegistry live" : "ThrevaRunRegistry: not deployed yet"}</span>
    </div>
  );
}
