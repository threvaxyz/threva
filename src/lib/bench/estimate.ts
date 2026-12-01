import { toMicroUsd } from "@/config/bench";
import type { Messages } from "@/lib/bench/prompt";
import type { Estimate, ModelInfo, ModelList, SideEstimate } from "@/lib/bench/types";

/*
 * Cost ESTIMATE before a run, per model:
 *   input tokens  (the exact messages, counted with the o200k tokenizer, + 4 tokens of chat framing per message)
 *     x prompt price per token
 *   + max output tokens (the max_tokens sent) x completion price per token.
 * Every model has its own tokenizer, so the input count is an estimate; the output part is the most the model can be
 * billed for, so a real run usually costs less. The ACTUAL cost comes later from the provider's usage.
 */

export const TOKENIZER = "o200k_base";
export const FRAMING_TOKENS_PER_MESSAGE = 4;

export function inputTokens(messages: Messages, count: (s: string) => number): number {
  return messages.reduce((n, m) => n + count(m.content) + FRAMING_TOKENS_PER_MESSAGE, 2);
}

export function sideEstimate(model: ModelInfo, tokensIn: number, maxOut: number): SideEstimate {
  const inputCost = toMicroUsd(tokensIn * model.promptUsd);
  const outputCost = toMicroUsd(maxOut * model.completionUsd);
  return { model: model.id, inputTokens: tokensIn, maxOutputTokens: maxOut, inputCost, outputCost, total: inputCost + outputCost };
}

export function estimatePair(
  a: ModelInfo,
  b: ModelInfo,
  tokensIn: number,
  limits: { maxInputTokens: number; maxOutputTokens: number; maxRunMicro: number },
  list: Pick<ModelList, "source" | "fetchedAt">,
): Estimate {
  const ea = sideEstimate(a, tokensIn, limits.maxOutputTokens);
  const eb = sideEstimate(b, tokensIn, limits.maxOutputTokens);
  const overLimit: string[] = [];
  if (tokensIn > limits.maxInputTokens) overLimit.push(`The input is ${tokensIn.toLocaleString("en-US")} tokens; the limit is ${limits.maxInputTokens.toLocaleString("en-US")}.`);
  for (const m of [a, b]) if (m.contextLength > 0 && tokensIn + limits.maxOutputTokens > m.contextLength) overLimit.push(`${m.id} has a ${m.contextLength.toLocaleString("en-US")}-token context.`);
  if (ea.total + eb.total > limits.maxRunMicro) overLimit.push(`This pair is estimated above the per-run cap of $${(limits.maxRunMicro / 1e6).toFixed(4)}.`);
  if (a.id === b.id) overLimit.push("Pick two different models.");
  return { a: ea, b: eb, total: ea.total + eb.total, tokenizer: TOKENIZER, pricesFrom: list.source, pricesAt: list.fetchedAt, overLimit };
}

/** micro-USD as dollars for display: at least 4 decimals, up to 6 for tiny amounts. */
export function usd(micro: number): string {
  const v = micro / 1e6;
  if (v === 0) return "$0";
  if (v < 0.0001) return `$${v.toFixed(6)}`;
  if (v < 1) return `$${v.toFixed(4)}`;
  return `$${v.toFixed(2)}`;
}

/** USD per token as USD per 1M tokens. */
export const perMillion = (perToken: number) => `$${(perToken * 1e6).toFixed(perToken * 1e6 < 1 ? 3 : 2)}`;
