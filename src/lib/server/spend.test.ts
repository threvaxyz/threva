import { test } from "node:test";
import assert from "node:assert/strict";
import { counter, reserve, release, settle, status, type Limits } from "./budget";
import { complete } from "./openrouter";

const L: Limits = { maxInputTokens: 9000, maxOutputTokens: 700, runsPerIp: 3, dailyBudgetMicro: 10_000, maxRunMicro: 50_000, maxPasteChars: 40_000, maxInstructionChars: 600 };

test("reserve: per network allowance, shared cap for unidentified callers, daily budget", async () => {
  const c = counter(null);
  for (let i = 0; i < 3; i++) assert.equal((await reserve("n4:198.51.100.1", 100, c, L)).ok, true);
  const fourth = await reserve("n4:198.51.100.1", 100, c, L);
  assert.equal(fourth.ok, false);
  // another network is not affected
  assert.equal((await reserve("n4:198.51.100.2", 100, c, L)).ok, true);
  // unidentified callers share a small cap of their own
  assert.equal((await reserve("direct", 100, c, L)).ok, true);
  assert.equal((await reserve("direct", 100, c, L)).ok, true);
  const third = await reserve("direct", 100, c, L);
  assert.equal(third.ok, false);
  // budget: an estimate that does not fit is refused and leaves nothing reserved
  const big = await reserve("n4:198.51.100.9", 100_000, c, L);
  assert.equal(big.ok, false);
  if (!big.ok) assert.equal(big.code, "budget");
});

test("settle replaces the reservation; release only gives back a run that never reached the provider", async () => {
  const c = counter(null);
  const r = await reserve("n4:192.0.2.1", 1000, c, L);
  assert.ok(r.ok);
  if (!r.ok) return;
  const s0 = await status("n4:192.0.2.1", c);
  const before = s0.usedMicro;
  await settle(r, 400, c);
  assert.equal((await status("n4:192.0.2.1", c)).usedMicro, before - r.reserved + 400);
  const r2 = await reserve("n4:192.0.2.1", 1000, c, L);
  assert.ok(r2.ok);
  if (!r2.ok) return;
  const left = (await status("n4:192.0.2.1", c)).runsLeft;
  await release(r2, c);
  assert.equal((await status("n4:192.0.2.1", c)).runsLeft, (left ?? 0) + 1);
});

const model = { id: "m/x", name: "x", promptUsd: 1e-7, completionUsd: 4e-7, contextLength: 100_000, maxCompletion: null };
const msgs = [{ role: "user" as const, content: "hi" }];
const fake = (impl: () => Promise<Response>) => impl as unknown as typeof fetch;

test("complete: what counts as reached", async () => {
  const ok = await complete(model, msgs, 10, fake(async () => new Response(JSON.stringify({ choices: [{ message: { content: "answer" } }], usage: { prompt_tokens: 10, completion_tokens: 5, cost: 0.000002 } }), { status: 200 })));
  assert.equal(ok.reached, true);
  assert.equal(ok.actualCost, 2);
  assert.equal(ok.actualFrom, "returned");
  const credit = await complete(model, msgs, 10, fake(async () => new Response(JSON.stringify({ error: { message: "no credit" } }), { status: 402 })));
  assert.equal(credit.reached, false);
  const dns = await complete(model, msgs, 10, fake(async () => { throw Object.assign(new TypeError("fetch failed"), { cause: { code: "ENOTFOUND" } }); }));
  assert.equal(dns.reached, false);
  const timeout = await complete(model, msgs, 10, fake(async () => { throw new DOMException("t", "TimeoutError"); }));
  assert.equal(timeout.reached, true, "a timeout may still be billed");
  const garbage = await complete(model, msgs, 10, fake(async () => new Response("<html>oops", { status: 200 })));
  assert.equal(garbage.reached, true);
  assert.equal(garbage.actualCost, null);
  const server = await complete(model, msgs, 10, fake(async () => new Response("{}", { status: 502 })));
  assert.equal(server.reached, true);
});
