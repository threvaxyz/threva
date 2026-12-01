import { test } from "node:test";
import assert from "node:assert/strict";
import { billedMicro, notSentError, refusedBeforeGeneration, runAllowance, SHARED_RUNS_PER_DAY } from "./billing";

test("identified networks keep their own allowance; shared keys get a small separate cap", () => {
  assert.deepEqual(runAllowance("n4:203.0.113.7", 3), { key: "n4:203.0.113.7", shared: false, max: 3 });
  assert.deepEqual(runAllowance("n6:2001:db8:1:2/64", 3), { key: "n6:2001:db8:1:2/64", shared: false, max: 3 });
  const d = runAllowance("direct", 3);
  assert.equal(d.shared, true);
  assert.equal(d.key, "shared:direct");
  assert.equal(d.max, Math.min(3, SHARED_RUNS_PER_DAY));
  assert.equal(runAllowance("unparsed", 3).key, "shared:unparsed");
  // anything that is not a typed network key never becomes its own bucket
  assert.equal(runAllowance("whatever", 10).key, "shared:unparsed");
  assert.equal(runAllowance("direct", 1).max, 1);
});

test("only provable never-sent errors are free", () => {
  assert.equal(notSentError(Object.assign(new TypeError("fetch failed"), { cause: { code: "ENOTFOUND" } })), true);
  assert.equal(notSentError(Object.assign(new TypeError("fetch failed"), { cause: { code: "ECONNREFUSED" } })), true);
  assert.equal(notSentError(Object.assign(new TypeError("fetch failed"), { cause: { code: "ECONNRESET" } })), false, "a reset can come after the body was sent");
  assert.equal(notSentError(new DOMException("timed out", "TimeoutError")), false);
  assert.equal(notSentError(new SyntaxError("bad json")), false);
  assert.equal(refusedBeforeGeneration(401) && refusedBeforeGeneration(402) && refusedBeforeGeneration(403), true);
  assert.equal(refusedBeforeGeneration(500) || refusedBeforeGeneration(200) || refusedBeforeGeneration(408), false);
});

test("billing: returned cost, else full estimate; zero only when not reached", () => {
  assert.equal(billedMicro({ reached: true, actualCost: 120 }, 900), 120);
  assert.equal(billedMicro({ reached: true, actualCost: null }, 900), 900);
  assert.equal(billedMicro({ reached: false, actualCost: null }, 900), 0);
});
