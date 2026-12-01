import { isAddress } from "@/config/brand";

/*
 * THREVA's own contract on Robinhood Chain (chain 4663).
 *   registry  ThrevaRunRegistry (+ internal library ThrevaScore, inlined): anchors comparison runs by hash (report, instruction,
 *             both answers), with model ids, estimated and actual cost in micro-USD and source-check tallies; records each
 *             researcher's pick per task label, supersedable with a reason; stores independent re-checks next to a run.
 *             No funds, no admin, no upgrade.
 * Live on Robinhood Chain mainnet since block 127316923 (deployed 1 Dec 2026). `npm run verify-deployment -- --registry <addr>
 * --registry-tx <tx>` proves the runtime and creation code match this repository's build.
 */
const DEPLOYED = {
  registry: "0xd529411d0c7cd9b87e889e91a0e6a07eaa5e52f7",
  /** Block of the deployment transaction (log scans start here). */
  block: 127316923,
  /** Creation transaction. */
  tx: "0x879b041e7a6ae997605539a49802546e8b794db0ab255d704b37677421c45372",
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
