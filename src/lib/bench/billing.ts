import { DIRECT, UNPARSED } from "@/lib/netkey";
import type { SideResult } from "@/lib/bench/types";

/*
 * Spend-guard rules kept pure so they are unit tested (src/lib/bench/billing.test.ts).
 *
 * Who is counted: clientIp() already returns a typed network key (n4:<ip>, n6:<prefix>/64, or the shared "direct" /
 * "unparsed" keys). Those two shared keys stand for callers the site cannot tell apart, so they get their own small daily cap
 * instead of the per-network allowance (one unidentifiable caller must not be able to spend everyone's budget, and must not be
 * mixed with identified networks).
 *
 * What is charged: a side is free ONLY when its request provably never reached the provider (connection refused, DNS failure,
 * TLS failure before sending) or the provider refused it before generating (401/402/403: key, credit or permission). Anything
 * else (timeouts, parse errors, oversized or empty answers, 5xx) may have been billed, so it counts at the provider's returned
 * cost when there is one, else at its full estimate.
 */

export const SHARED_KEYS = new Set([DIRECT, UNPARSED]);
export const SHARED_RUNS_PER_DAY = 2;

export function runAllowance(key: string, runsPerIp: number): { key: string; shared: boolean; max: number } {
  const shared = SHARED_KEYS.has(key) || !/^n[46]:/.test(key);
  return { key: shared ? `shared:${SHARED_KEYS.has(key) ? key : UNPARSED}` : key, shared, max: shared ? Math.min(runsPerIp, SHARED_RUNS_PER_DAY) : runsPerIp };
}

/** Network error codes that mean the request was never sent. */
const NOT_SENT = new Set(["ENOTFOUND", "EAI_AGAIN", "ECONNREFUSED", "ERR_TLS_CERT_ALTNAME_INVALID", "CERT_HAS_EXPIRED", "UNABLE_TO_VERIFY_LEAF_SIGNATURE", "DEPTH_ZERO_SELF_SIGNED_CERT"]);

export function notSentError(e: unknown): boolean {
  const cause = (e as { cause?: { code?: unknown } } | null)?.cause;
  const code = typeof cause?.code === "string" ? cause.code : (e as { code?: unknown } | null)?.code;
  return typeof code === "string" && NOT_SENT.has(code);
}

/** The provider answered with a status that means no generation ran. */
export const refusedBeforeGeneration = (status: number) => status === 401 || status === 402 || status === 403;

/** micro-USD to charge for one side. */
export function billedMicro(side: Pick<SideResult, "reached" | "actualCost">, estimateMicro: number): number {
  if (!side.reached) return 0;
  return side.actualCost ?? estimateMicro;
}
