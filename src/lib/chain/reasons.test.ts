import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { REASONS } from "./reasons";
import { localCheckAnchor, runInput, taskHash, normaliseTask } from "./anchor";
import { checkAnswer } from "../check/sources";
import type { RunRecord } from "../bench/types";

test("reason bits mirror ThrevaRunRegistry.sol in order", () => {
  const sol = readFileSync(join(process.cwd(), "contracts/src/ThrevaRunRegistry.sol"), "utf8");
  const found = [...sol.matchAll(/uint256 public constant (R_[A-Z_]+) = 1 << (\d+);/g)].map((m) => [m[1], Number(m[2])] as const);
  assert.equal(found.length, REASONS.length);
  found.forEach(([name, i]) => assert.equal(REASONS[i].name, name));
});

const run: RunRecord = {
  kind: "sample",
  id: "x",
  createdAt: "2026-11-30T00:00:00Z",
  report: { id: "r", title: "r", sha256: "", keccak: "", chars: 10 },
  instruction: "Summarise the report.",
  estimate: { a: { model: "m/a", inputTokens: 1, maxOutputTokens: 1, inputCost: 1, outputCost: 1, total: 410 }, b: { model: "m/b", inputTokens: 1, maxOutputTokens: 1, inputCost: 1, outputCost: 1, total: 4180 }, total: 4590, tokenizer: "o200k_base", pricesFrom: "live", pricesAt: 0, overLimit: [] },
  a: { model: "m/a", servedBy: null, text: 'It says "issuance on the execution layer is now zero".', usage: null, actualCost: null, actualFrom: null, ms: 0, error: null, finish: null, reached: true },
  b: { model: "m/b", servedBy: null, text: "About 1,700 ETH per day.", usage: null, actualCost: null, actualFrom: null, ms: 0, error: null, finish: null, reached: true },
  promptVersion: "p",
};

test("a sample run builds a valid anchor input; the local check mirrors the contract's refusals", () => {
  const report = readFileSync(join(process.cwd(), "src/data/reports/eth-supply-merge.txt"), "utf8");
  const input = runInput(run, report, checkAnswer(run.a.text, report), checkAnswer(run.b.text, report));
  assert.equal(input.flags, 2);
  assert.equal(input.actualCostA, 0n);
  assert.equal(localCheckAnchor(input, "m/a", "m/b"), 0n);
  assert.equal(localCheckAnchor(input, "m/a", "m/a"), 1n << 2n);
  assert.equal(localCheckAnchor({ ...input, actualCostA: 5n }, "m/a", "m/b"), 1n << 4n);
  assert.equal(localCheckAnchor({ ...input, tallyA: (5n << 48n) | (1n << 32n) }, "m/a", "m/b"), 1n << 3n);
  assert.equal(localCheckAnchor(input, "m a", "m/b"), 1n << 1n);
});

test("task labels are normalised before hashing", () => {
  assert.equal(normaliseTask("  Token   Supply Summary "), "token supply summary");
  assert.equal(taskHash("Token supply summary"), taskHash("token  supply summary"));
});
