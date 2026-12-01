import type { SourceCheck } from "@/lib/check/sources";

export type ModelInfo = {
  id: string;
  name: string;
  /** USD per input token. */
  promptUsd: number;
  /** USD per output token. */
  completionUsd: number;
  contextLength: number;
  maxCompletion: number | null;
};

export type ModelList = {
  source: "live" | "snapshot";
  url: string;
  /** ms since epoch of the fetch (live) or of the stored snapshot. */
  fetchedAt: number;
  /** How many models the live list had in total (null for the snapshot). */
  listed: number | null;
  models: ModelInfo[];
  /** Allowlisted ids the list did not contain. */
  missing: string[];
};

export type SideEstimate = {
  model: string;
  inputTokens: number;
  maxOutputTokens: number;
  /** micro-USD */
  inputCost: number;
  outputCost: number;
  total: number;
};

export type Estimate = {
  a: SideEstimate;
  b: SideEstimate;
  /** micro-USD, both sides */
  total: number;
  tokenizer: string;
  pricesFrom: ModelList["source"];
  pricesAt: number;
  overLimit: string[];
};

export type SideResult = {
  model: string;
  /** The model id the provider says answered (may be a dated variant). */
  servedBy: string | null;
  text: string;
  /** From the provider's returned usage. */
  usage: { promptTokens: number; completionTokens: number } | null;
  /** micro-USD from the provider's returned cost; null when not returned. */
  actualCost: number | null;
  /** "returned" = the provider's usage.cost; "computed" = returned token counts x list prices; null = unknown. */
  actualFrom: "returned" | "computed" | null;
  ms: number;
  error: string | null;
  finish: string | null;
  /** False only when the request provably never reached the provider or was refused before any generation (not billed). */
  reached: boolean;
};

export type RunRecord = {
  kind: "live" | "sample";
  id: string;
  createdAt: string;
  report: { id: string | null; title: string; sha256: string; keccak: string; chars: number };
  instruction: string;
  estimate: Estimate;
  a: SideResult;
  b: SideResult;
  promptVersion: string;
};

export type CheckedRun = RunRecord & { checkA: SourceCheck; checkB: SourceCheck };
