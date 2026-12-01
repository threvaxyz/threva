"use client";

import { useJson } from "@/lib/useJson";
import { usd } from "@/lib/bench/estimate";
import type { BudgetStatus } from "@/lib/server/budget";

/** The bench limits and today's spend, read from the server (/api/budget). */
export function LimitsLive() {
  const { data, error } = useJson<BudgetStatus>("/api/budget", 30_000);
  if (!data) return <p className="small">{error ?? "Reading the limits…"}</p>;
  const L = data.limits;
  return (
    <div className="grid gap-4" data-testid="limits">
      <div className="kv">
        <span>Live model calls</span><span>{data.live ? "on (the owner's OpenRouter key is set)" : "off (no key configured): estimates and sample runs only"}</span>
        <span>Models</span><span>allowlist only (see the bench)</span>
        <span>Max input per model</span><span>{L.maxInputTokens.toLocaleString("en-US")} tokens</span>
        <span>Max output per model</span><span>{L.maxOutputTokens.toLocaleString("en-US")} tokens</span>
        <span>Max estimated cost per run</span><span>{usd(L.maxRunMicro)}</span>
        <span>Runs per network per day (UTC)</span><span>{L.runsPerIp}{data.sharedKey ? " (your network could not be identified: a small shared allowance applies)" : ""}{data.runsLeft !== null ? ` · ${data.runsLeft} left for you today` : ""}</span>
        <span>Daily budget for the whole site</span><span>{usd(data.usedMicro)} used of {usd(data.budgetMicro)} on {data.day}{data.usedUp ? " · used up for today" : ""}</span>
        <span>Where the counters live</span><span>{data.storage === "kv" ? "shared store" : "this server process only (no shared store configured)"}</span>
      </div>
      <div className="meter" aria-hidden="true">
        <i style={{ "--k": Math.min(1, data.budgetMicro ? data.usedMicro / data.budgetMicro : 0) } as React.CSSProperties} />
      </div>
    </div>
  );
}
