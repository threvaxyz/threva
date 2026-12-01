/*
 * Limits of the comparison bench. Visitors spend the site owner's OpenRouter credits, so every run is bounded here and
 * enforced on the server (src/lib/server/budget.ts). The owner may change each value with an env variable (README "Deploy your own").
 */

/**
 * Default model allowlist: low-priced instruction models without mandatory reasoning, picked from OpenRouter's public model
 * list on 30 Nov 2026 (prices are read live, never from here). THREVA_MODEL_ALLOWLIST (comma separated ids) replaces it.
 */
export const DEFAULT_ALLOWLIST = [
  "meta-llama/llama-3.1-8b-instruct",
  "mistralai/mistral-nemo",
  "google/gemma-3-27b-it",
  "mistralai/mistral-small-3.2-24b-instruct",
  "amazon/nova-lite-v1",
  "openai/gpt-4.1-nano",
  "openai/gpt-4o-mini",
  "qwen/qwen-2.5-72b-instruct",
  "meta-llama/llama-3.3-70b-instruct",
  "openai/gpt-4.1-mini",
] as const;

export const DEFAULTS = {
  /** Most input tokens one model may receive (system prompt + report + instruction), counted with the o200k tokenizer. */
  maxInputTokens: 9_000,
  /** max_tokens sent to each model. */
  maxOutputTokens: 700,
  /** Runs (one run = two model calls) per visitor network per UTC day. */
  runsPerIp: 3,
  /** Spend ceiling for the whole site per UTC day, in USD. */
  dailyBudgetUsd: 1,
  /** Highest estimated cost of one run (both models), in USD; anything above is refused before calling. */
  maxRunUsd: 0.05,
  /** Longest pasted report, in characters. */
  maxPasteChars: 40_000,
  /** Longest instruction, in characters. */
  maxInstructionChars: 600,
  /** Model list cache, ms. */
  modelsTtlMs: 30 * 60_000,
} as const;

/** The estimate reserves this much more than the computed estimate against the daily budget until the actual cost is known. */
export const RESERVE_FACTOR = 1.25;

export const INSTRUCTION_PRESETS = [
  "Summarise the supply changes and quote the source lines you rely on.",
  "List every number that matters and quote the sentence each comes from.",
  "Explain the main rule in three bullet points, each with a quote.",
  "What does this report NOT say? Quote what it does say on the topic.",
] as const;

/** Micro-USD (1e-6 USD) from USD, rounded up so an estimate never understates. */
export const toMicroUsd = (usd: number) => Math.ceil(usd * 1_000_000 - 1e-9);
export const fromMicroUsd = (micro: number) => micro / 1_000_000;
