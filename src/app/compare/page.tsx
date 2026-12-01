import { Suspense } from "react";
import { Framed, PageHead } from "@/components/site/Frame";
import { Bench } from "@/components/bench/Bench";
import { Parallax } from "@/components/home/Parallax";
import { pageMeta } from "@/lib/seo";

export const metadata = pageMeta({
  path: "/compare",
  title: "Compare two AI models on one report",
  description: "Pick a public Web3 report, write one instruction, choose two models: see the cost estimate first, then both answers side by side with actual cost and every quote and number checked against the report.",
});

export default function ComparePage() {
  return (
    <>
      <Parallax />
      <PageHead kicker="The bench" title="One report. One instruction. Two models." lead="The estimate is computed live for any pair. The run itself spends real model credit, so it only works when the site has a key, inside the limits on the method page. Sample runs are always here and are labelled as samples." />
      <Framed className="pb-24">
        <Suspense fallback={<div className="card card-pad small">Loading the bench…</div>}>
          <Bench />
        </Suspense>
      </Framed>
    </>
  );
}
