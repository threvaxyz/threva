import { BRAND, CHAIN, TOKEN, hasGithub } from "@/config/brand";
import { CONTRACTS, CONTRACT_NAME, registryLive } from "@/config/contracts";
import { REPORTS } from "@/lib/bench/reports";
import { CHECKER_VERSION } from "@/lib/check/sources";
import { PROMPT_VERSION } from "@/lib/bench/prompt";
import { allowPublic, tooMany } from "@/lib/guard";
import { liveConfigured, limits } from "@/lib/server/budget";
import { headBlock, rpcBatch } from "@/lib/server/chainread";
import { getModels } from "@/lib/server/models";
import { registryView } from "@/lib/server/registry";
import { ok } from "@/lib/server/respond";
import { getStore } from "@/lib/server/store";

export const dynamic = "force-dynamic";
export const maxDuration = 30;

/*
 * GET /api/proof — what anyone can check about this deployment in one request: chain id answered by the RPC, latest block,
 * the contract with whether code is there, run / pick / re-check counts from its own events, whether live model calls are
 * configured, where model prices come from, the report library hashes, the build's commit and the source repository.
 * Linked from llms.txt and the footer.
 */
export async function GET(request: Request) {
  if (!(await allowPublic(getStore(), request, "proof", 20, 600))) return tooMany();
  let chainId: number | null = null;
  let latest: number | null = null;
  let code: boolean | null = null;
  try {
    latest = await headBlock();
    const r = await rpcBatch<string>([
      { method: "eth_chainId", params: [] },
      { method: "eth_getCode", params: [registryLive() ? CONTRACTS.registry : "0x0000000000000000000000000000000000000000", "latest"] },
    ]);
    chainId = typeof r[0] === "string" ? Number(BigInt(r[0])) : null;
    code = registryLive() ? typeof r[1] === "string" && r[1].length > 2 : null;
  } catch {
    // reported as null below
  }
  let events: Record<string, number> | null = null;
  let runs: number | null = null;
  let picks: number | null = null;
  let rechecks: number | null = null;
  let scanned: unknown = null;
  try {
    const v = await registryView();
    if (v.deployed) {
      events = v.counts;
      runs = v.runs.length;
      picks = v.picks.length;
      rechecks = v.runs.reduce((s, r) => s + r.rechecks.length, 0);
      scanned = v.scanned;
    }
  } catch {
    // left null
  }
  const models = await getModels().catch(() => null);
  return ok(
    {
      site: BRAND.url,
      chain: { name: CHAIN.name, expectedChainId: CHAIN.id, chainIdFromRpc: chainId, latestBlock: latest, explorer: CHAIN.explorer },
      contracts: {
        [CONTRACT_NAME]: registryLive()
          ? { address: CONTRACTS.registry, deployBlock: CONTRACTS.block, deployTx: CONTRACTS.tx || null, hasCode: code, explorer: `${CHAIN.explorer}/address/${CONTRACTS.registry}?tab=logs` }
          : { address: null, status: "not deployed yet" },
      },
      counts: { runs, picks, rechecks },
      events,
      logScan: scanned,
      modelCalls: { live: liveConfigured(), provider: "OpenRouter", limits: limits() },
      modelPrices: models ? { source: models.source, url: models.url, fetchedAt: models.fetchedAt, allowlisted: models.models.length } : null,
      reports: REPORTS.map((r) => ({ id: r.id, sha256: r.sha256, fetchedAt: r.fetchedAt, source: r.raw })),
      checker: CHECKER_VERSION,
      prompt: PROMPT_VERSION,
      token: { symbol: BRAND.symbol, address: TOKEN.isLive ? BRAND.ca : null, status: TOKEN.isLive ? "live" : "TBA" },
      commit: process.env.VERCEL_GIT_COMMIT_SHA ?? process.env.NEXT_PUBLIC_COMMIT ?? null,
      source: { repository: hasGithub ? BRAND.github : null },
      readAt: Date.now(),
    },
    10,
  );
}
