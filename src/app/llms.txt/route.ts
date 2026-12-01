import { BRAND, CHAIN, hasGithub } from "@/config/brand";
import { CONTRACTS, registryLive } from "@/config/contracts";
import { REPORTS } from "@/lib/bench/reports";

export const dynamic = "force-static";

export function GET() {
  const lines = [
    `# ${BRAND.name}`,
    "",
    `> ${BRAND.slogan} ${BRAND.tagline} One public Web3 report and one instruction go to two AI models (through OpenRouter, from an allowlist of low-priced models). The site shows the cost ESTIMATE before the run (input tokens x prompt price + max output x completion price, prices read from OpenRouter's public model list) and the ACTUAL cost after it (the usage the provider returns), both answers side by side, and a deterministic source check: every quoted passage and every number in each answer is looked up in the report text (exact, normalised, partial or not found). The researcher's pick of model per task can be recorded on ${CHAIN.name}. Live model calls only run when the site owner has configured a key; otherwise the site says so and shows labelled sample runs (written samples, not model output) whose source checks are still computed live. No token needed. Not affiliated with Robinhood.`,
    "",
    `Network: ${CHAIN.name} (chain ${CHAIN.id}), gas ETH`,
    `Bench: ${BRAND.url}/compare`,
    `Runs on chain: ${BRAND.url}/runs (JSON: ${BRAND.url}/api/runs)`,
    `Report library: ${BRAND.url}/reports (${REPORTS.length} snapshots, sha256 listed; raw text at /reports/<id>/text)`,
    `Models and prices: ${BRAND.url}/api/models`,
    `Estimate: POST ${BRAND.url}/api/estimate {"reportId":"eth-supply-merge","instruction":"…","modelA":"…","modelB":"…"}`,
    `Run (needs the owner's key; limits per network and per day): POST ${BRAND.url}/api/run`,
    `Budget and live-call state: ${BRAND.url}/api/budget`,
    `Proof of deployment: ${BRAND.url}/api/proof`,
    `Health: ${BRAND.url}/api/health`,
    `Method: ${BRAND.url}/method`,
    `ThrevaRunRegistry: ${registryLive() ? CONTRACTS.registry : "not deployed yet"}`,
    ...(hasGithub ? [`Source: ${BRAND.github}`] : []),
    ...(BRAND.hasX ? [`X: ${BRAND.x}`] : []),
  ];
  return new Response(lines.join("\n") + "\n", { headers: { "content-type": "text/plain; charset=utf-8" } });
}
