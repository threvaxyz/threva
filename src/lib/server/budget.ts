import "server-only";
import { DEFAULTS, RESERVE_FACTOR, toMicroUsd } from "@/config/bench";
import { getStore, type Store } from "@/lib/server/store";
import { runAllowance } from "@/lib/bench/billing";

/*
 * The spend guard. Visitors spend the owner's OpenRouter credits, so before any model is called:
 *   1. live calls must be configured (OPENROUTER_API_KEY present on the server; its value is never read into a response);
 *   2. the visitor's network has runs left today (THREVA_RUNS_PER_IP per UTC day);
 *   3. the site's daily budget (THREVA_DAILY_BUDGET_USD) still covers the estimate x 1.25, which is reserved up front;
 * after the run the reservation is replaced by the actual cost when the provider returned one. Counters live in the shared
 * store (kv-gateway) when configured; otherwise in this server process only, which the site states (a serverless platform
 * may run several processes, so set the store in production).
 */

export type Limits = {
  maxInputTokens: number;
  maxOutputTokens: number;
  runsPerIp: number;
  dailyBudgetMicro: number;
  maxRunMicro: number;
  maxPasteChars: number;
  maxInstructionChars: number;
};

const int = (raw: string | undefined, def: number, min: number, max: number) => {
  const n = raw === undefined || raw === "" ? NaN : Number(raw);
  return Number.isFinite(n) ? Math.min(max, Math.max(min, Math.floor(n))) : def;
};
const usdEnv = (raw: string | undefined, def: number, max: number) => {
  const n = raw === undefined || raw === "" ? NaN : Number(raw);
  return toMicroUsd(Number.isFinite(n) && n >= 0 ? Math.min(n, max) : def);
};

export function limits(): Limits {
  const e = process.env;
  return {
    maxInputTokens: int(e.THREVA_MAX_INPUT_TOKENS, DEFAULTS.maxInputTokens, 500, 60_000),
    maxOutputTokens: int(e.THREVA_MAX_OUTPUT_TOKENS, DEFAULTS.maxOutputTokens, 64, 4_000),
    runsPerIp: int(e.THREVA_RUNS_PER_IP, DEFAULTS.runsPerIp, 0, 1_000),
    dailyBudgetMicro: usdEnv(e.THREVA_DAILY_BUDGET_USD, DEFAULTS.dailyBudgetUsd, 500),
    maxRunMicro: usdEnv(e.THREVA_MAX_RUN_USD, DEFAULTS.maxRunUsd, 5),
    maxPasteChars: DEFAULTS.maxPasteChars,
    maxInstructionChars: DEFAULTS.maxInstructionChars,
  };
}

/** True when the server holds an OpenRouter key (presence and shape only). */
export function liveConfigured(): boolean {
  const k = process.env.OPENROUTER_API_KEY;
  return typeof k === "string" && k.trim().length >= 20;
}

export const utcDay = (now = Date.now()) => new Date(now).toISOString().slice(0, 10);
const TTL = 2 * 86_400;

// ------------------------------------------------------------------ counters (shared store or this process)

const local = new Map<string, { v: number; exp: number }>();
const localAdd = (key: string, by: number) => {
  const now = Date.now();
  const e = local.get(key);
  const v = (e && e.exp > now ? e.v : 0) + by;
  if (local.size > 20_000) for (const [k, x] of local) if (x.exp <= now) local.delete(k);
  local.set(key, { v, exp: e && e.exp > now ? e.exp : now + TTL * 1000 });
  return v;
};
const localGet = (key: string) => {
  const e = local.get(key);
  return e && e.exp > Date.now() ? e.v : 0;
};

type Counter = { add(key: string, by: number): Promise<number>; read(key: string): Promise<number>; kind: "kv" | "memory" };

export function counter(store: Store | null = getStore()): Counter {
  if (!store) return { kind: "memory", add: async (k, by) => localAdd(k, by), read: async (k) => localGet(k) };
  return {
    kind: "kv",
    add: async (k, by) => {
      try {
        return await store.incrByEx(k, by, TTL);
      } catch {
        // the store failed: count here instead, never open
        return localAdd(k, by);
      }
    },
    read: async (k) => {
      try {
        return Number((await store.get(k)) ?? 0) || 0;
      } catch {
        return localGet(k);
      }
    },
  };
}

export type BudgetStatus = {
  live: boolean;
  storage: "kv" | "memory";
  day: string;
  usedMicro: number;
  budgetMicro: number;
  usedUp: boolean;
  runsPerIp: number;
  runsLeft: number | null;
  /** True when the caller's network could not be identified and the small shared allowance applies. */
  sharedKey: boolean | null;
  limits: Limits;
};

export async function status(ipKey: string | null, c: Counter = counter()): Promise<BudgetStatus> {
  const L = limits();
  const day = utcDay();
  const used = Math.max(0, await c.read(`budget:${day}`));
  const allow = ipKey ? runAllowance(ipKey, L.runsPerIp) : null;
  const mine = allow ? await c.read(`runs:${day}:${allow.key}`) : null;
  return {
    live: liveConfigured(),
    storage: c.kind,
    day,
    usedMicro: used,
    budgetMicro: L.dailyBudgetMicro,
    usedUp: used >= L.dailyBudgetMicro,
    runsPerIp: L.runsPerIp,
    runsLeft: mine === null || !allow ? null : Math.max(0, allow.max - mine),
    sharedKey: allow ? allow.shared : null,
    limits: L,
  };
}

export type Reservation = { ok: true; reserved: number; day: string; runKey: string } | { ok: false; reason: string; code: "ip" | "budget" };

/** Takes one run from the visitor's daily allowance and reserves estimate x 1.25 against the daily budget, or refuses. */
export async function reserve(ipKey: string, estimateMicro: number, c: Counter = counter(), L: Limits = limits()): Promise<Reservation> {
  const day = utcDay();
  const allow = runAllowance(ipKey, L.runsPerIp);
  const runs = await c.add(`runs:${day}:${allow.key}`, 1);
  if (runs > allow.max) {
    await c.add(`runs:${day}:${allow.key}`, -1);
    return {
      ok: false,
      code: "ip",
      reason: allow.shared
        ? "Live runs from unidentified networks share a small daily allowance, and it is used up for today (UTC). Sample runs and estimates still work."
        : `Your network has used its ${allow.max} runs for today (UTC). Sample runs and estimates still work.`,
    };
  }
  const reserved = Math.ceil(estimateMicro * RESERVE_FACTOR);
  const total = await c.add(`budget:${day}`, reserved);
  if (total > L.dailyBudgetMicro) {
    await c.add(`budget:${day}`, -reserved);
    await c.add(`runs:${day}:${allow.key}`, -1);
    return { ok: false, code: "budget", reason: "Today's model budget for this site is used up. It resets at 00:00 UTC; sample runs and estimates still work." };
  }
  return { ok: true, reserved, day, runKey: allow.key };
}

/** Replaces the reservation with the actual cost when it is known (both sides); otherwise the reservation stands. */
export async function settle(r: { reserved: number; day: string }, actualMicro: number | null, c: Counter = counter()) {
  if (actualMicro === null) return;
  await c.add(`budget:${r.day}`, actualMicro - r.reserved);
}

/** Gives the run back. Only for runs where no side reached the provider (billing.ts decides). */
export async function release(r: { reserved: number; day: string; runKey: string }, c: Counter = counter()) {
  await c.add(`budget:${r.day}`, -r.reserved);
  await c.add(`runs:${r.day}:${r.runKey}`, -1);
}
