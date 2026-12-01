"use client";

import { useModels } from "@/components/site/useLive";

/** "Live model calls: on / off": read from the server, never assumed. */
export function LiveState({ className = "" }: { className?: string }) {
  const { data } = useModels();
  const live = data?.live;
  return (
    <span className={`state ${live ? "on" : ""} ${className}`} data-testid="live-state">
      <i aria-hidden="true" />
      {live === undefined ? "Live model calls: checking" : live ? "Live model calls: on" : "Live model calls: off"}
      {live === false ? <span className="more"> · sample runs and live estimates</span> : null}
    </span>
  );
}
