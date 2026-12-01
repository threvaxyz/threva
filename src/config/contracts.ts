import { isAddress } from "@/config/brand";

/*
 * THREVA's own contract on Robinhood Chain (chain 4663).
 *   registry  ThrevaRunRegistry (+ internal library ThrevaScore, inlined): anchors comparison runs by hash (report, instruction,
 *             both answers), with model ids, estimated and actual cost in micro-USD and source-check tallies; records each
 *             researcher's pick per task label, supersedable with a reason; stores independent re-checks next to a run.
 *             No funds, no admin, no upgrade.
 * Not deployed yet: the owner deploys it from the local /deploy page, then fills DEPLOYED below and runs
 * `npm run verify-deployment`. Every comparison, estimate and source check works without it.
 */
const DEPLOYED = {
  registry: "",
  /** Block of the deployment transaction (log scans start here). */
  block: 0,
  /** Creation transaction. */
  tx: "",
};

/**
 * Local tests only: NEXT_PUBLIC_THREVA_TEST_CONTRACTS='{"registry":"0x…","block":1}' at build time points a second build at a
 * contract on an anvil chain. Never set it on Vercel.
 */
function testOverride(): typeof DEPLOYED | null {
  const raw = process.env.NEXT_PUBLIC_THREVA_TEST_CONTRACTS;
  if (!raw) return null;
  try {
    const v = { ...DEPLOYED, ...(JSON.parse(raw) as Partial<typeof DEPLOYED>) };
    return isAddress(v.registry) ? v : null;
  } catch {
    return null;
  }
}

export const CONTRACTS = testOverride() ?? DEPLOYED;
export const registryLive = () => isAddress(CONTRACTS.registry);
export const CONTRACT_NAME = "ThrevaRunRegistry" as const;
