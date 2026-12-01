import { Framed, PageHead } from "@/components/site/Frame";
import { RunsView } from "@/components/runs/RunsView";
import { pageMeta } from "@/lib/seo";

export const metadata = pageMeta({ path: "/runs", title: "Runs and picks on chain", description: "Comparison runs anchored on Robinhood Chain by hash, the researchers' picks of model with their supersede history, and independent re-checks of each run's source check." });

export default function RunsPage() {
  return (
    <>
      <PageHead kicker="On chain" title="Runs, picks and re-checks." lead="A run is anchored by hashes only: the report, the instruction and both answers, with the two model ids, costs in micro-dollars and the source-check counts. Picks point at a run and can be superseded with a reason. Anyone can recompute a run's check and attach it." />
      <Framed className="pb-24">
        <RunsView />
      </Framed>
    </>
  );
}
