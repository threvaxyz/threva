import { encodeFunctionData, keccak256, stringToBytes, type Abi } from "viem";
import { packTally, type SourceCheck } from "@/lib/check/sources";
import { keccakText } from "@/lib/bench/hash";
import type { RunRecord } from "@/lib/bench/types";
import { FLAG_ACTUAL_COST, FLAG_SAMPLE } from "@/lib/chain/reasons";

/*
 * Turns a checked run into exactly what ThrevaRunRegistry.anchorRun receives. Texts never go on chain: only keccak256 of the
 * report text, the instruction and each answer. Costs in micro-USD; actual costs only for live runs where both sides
 * returned one (FLAG_ACTUAL_COST), sample runs carry FLAG_SAMPLE and no actual cost.
 */

export type RunInput = {
  reportHash: `0x${string}`;
  instructionHash: `0x${string}`;
  outputAHash: `0x${string}`;
  outputBHash: `0x${string}`;
  estCostA: bigint;
  estCostB: bigint;
  actualCostA: bigint;
  actualCostB: bigint;
  tallyA: bigint;
  tallyB: bigint;
  flags: number;
};

export function runInput(run: RunRecord, reportText: string, checkA: SourceCheck, checkB: SourceCheck): RunInput {
  const actualKnown = run.kind === "live" && run.a.actualCost !== null && run.b.actualCost !== null;
  return {
    reportHash: keccakText(reportText),
    instructionHash: keccakText(run.instruction),
    outputAHash: keccakText(run.a.text),
    outputBHash: keccakText(run.b.text),
    estCostA: BigInt(run.estimate.a.total),
    estCostB: BigInt(run.estimate.b.total),
    actualCostA: actualKnown ? BigInt(run.a.actualCost!) : 0n,
    actualCostB: actualKnown ? BigInt(run.b.actualCost!) : 0n,
    tallyA: packTally(checkA.tally),
    tallyB: packTally(checkB.tally),
    flags: run.kind === "sample" ? FLAG_SAMPLE : actualKnown ? FLAG_ACTUAL_COST : 0,
  };
}

export const anchorCalldata = (abi: Abi, input: RunInput, modelA: string, modelB: string) =>
  encodeFunctionData({ abi, functionName: "anchorRun", args: [input, modelA, modelB] });

/** Task labels are compared by hash on chain: the site trims and lower-cases them first so "Supply summary " = "supply summary". */
export const normaliseTask = (task: string) => task.trim().replace(/\s+/g, " ").toLowerCase().slice(0, 64);
export const taskHash = (task: string) => keccak256(stringToBytes(normaliseTask(task)));

/** The contract's checkAnchor rules, mirrored for the dry run when no contract is reachable (tested against the .sol bits). */
export function localCheckAnchor(input: RunInput, modelA: string, modelB: string): bigint {
  let x = 0n;
  const zero = (h: string) => /^0x0{64}$/.test(h);
  if ([input.reportHash, input.instructionHash, input.outputAHash, input.outputBHash].some(zero)) x |= 1n << 0n;
  const printable = (s: string) => {
    const b = new TextEncoder().encode(s);
    return b.length > 0 && b.length <= 96 && b.every((c) => c >= 0x21 && c <= 0x7e);
  };
  if (!printable(modelA) || !printable(modelB)) x |= 1n << 1n;
  if (modelA === modelB) x |= 1n << 2n;
  const valid = (t: bigint) => ((t >> 48n) & 0xffffn) <= ((t >> 32n) & 0xffffn) && ((t >> 16n) & 0xffffn) <= (t & 0xffffn);
  if (!valid(input.tallyA) || !valid(input.tallyB)) x |= 1n << 3n;
  const f = input.flags;
  if ((f & ~3) !== 0) x |= 1n << 4n;
  else if ((f & 2) !== 0 && ((f & 1) !== 0 || input.actualCostA !== 0n || input.actualCostB !== 0n)) x |= 1n << 4n;
  else if ((f & 1) === 0 && (input.actualCostA !== 0n || input.actualCostB !== 0n)) x |= 1n << 4n;
  const cap = 1_000_000_000n;
  if ([input.estCostA, input.estCostB, input.actualCostA, input.actualCostB].some((c) => c > cap)) x |= 1n << 5n;
  return x;
}
