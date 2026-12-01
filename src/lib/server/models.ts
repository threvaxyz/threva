import "server-only";
import { DEFAULTS, DEFAULT_ALLOWLIST } from "@/config/bench";
import snapshot from "@/data/models-snapshot.json";
import { readCappedResponse } from "@/lib/server/capped";
import type { ModelInfo, ModelList } from "@/lib/bench/types";

/*
 * Model ids and per-token prices from OpenRouter's public model list (GET https://openrouter.ai/api/v1/models, no key).
 * Cached for 30 minutes, one fetch at a time, a failed fetch never replaces a good list. If the live list has never been
 * read, the 30 Nov 2026 snapshot in src/data/models-snapshot.json is served and labelled as such.
 */

const URL_MODELS = "https://openrouter.ai/api/v1/models";
const MAX_BYTES = 6_000_000;

/** The allowlist in force: THREVA_MODEL_ALLOWLIST when set (comma separated), else the default. */
export function allowlist(): string[] {
  const raw = process.env.THREVA_MODEL_ALLOWLIST;
  const list = raw
    ? raw
        .split(",")
        .map((s) => s.trim())
        .filter((s) => /^[a-z0-9._~:/-]{3,96}$/i.test(s))
    : [...DEFAULT_ALLOWLIST];
  return [...new Set(list)].slice(0, 24);
}

type Raw = { id?: unknown; name?: unknown; context_length?: unknown; pricing?: { prompt?: unknown; completion?: unknown }; top_provider?: { max_completion_tokens?: unknown } };

const num = (v: unknown) => {
  const n = typeof v === "string" ? Number(v) : typeof v === "number" ? v : NaN;
  return Number.isFinite(n) && n >= 0 ? n : null;
};

export function toModel(r: Raw): ModelInfo | null {
  if (typeof r.id !== "string") return null;
  const prompt = num(r.pricing?.prompt);
  const completion = num(r.pricing?.completion);
  if (prompt === null || completion === null) return null;
  return {
    id: r.id,
    name: typeof r.name === "string" ? r.name.slice(0, 80) : r.id,
    promptUsd: prompt,
    completionUsd: completion,
    contextLength: num(r.context_length) ?? 0,
    maxCompletion: num(r.top_provider?.max_completion_tokens),
  };
}

let cache: { at: number; list: ModelList } | null = null;
let flying: Promise<ModelList> | null = null;

async function fetchLive(): Promise<ModelList> {
  const res = await fetch(URL_MODELS, { headers: { accept: "application/json" }, signal: AbortSignal.timeout(12_000), cache: "no-store" });
  if (!res.ok) throw new Error(`model list ${res.status}`);
  const text = await readCappedResponse(res, MAX_BYTES);
  if (text === null) throw new Error("model list too large");
  const body = JSON.parse(text) as { data?: Raw[] };
  if (!Array.isArray(body.data)) throw new Error("model list malformed");
  const allow = allowlist();
  const byId = new Map(body.data.map((r) => [r.id, r] as const));
  const models = allow.map((id) => byId.get(id)).map((r) => (r ? toModel(r) : null)).filter((m): m is ModelInfo => m !== null);
  return {
    source: "live",
    url: URL_MODELS,
    fetchedAt: Date.now(),
    listed: body.data.length,
    models,
    missing: allow.filter((id) => !models.some((m) => m.id === id)),
  };
}

function fromSnapshot(): ModelList {
  const allow = allowlist();
  const models = snapshot.models
    .filter((m) => allow.includes(m.id))
    .map((m) => toModel({ id: m.id, name: m.name, context_length: m.contextLength, pricing: { prompt: m.prompt, completion: m.completion }, top_provider: { max_completion_tokens: m.maxCompletion } }))
    .filter((m): m is ModelInfo => m !== null);
  return { source: "snapshot", url: URL_MODELS, fetchedAt: Date.parse(snapshot.fetchedAt), listed: null, models, missing: allow.filter((id) => !models.some((m) => m.id === id)) };
}

export async function getModels(): Promise<ModelList> {
  if (cache && Date.now() - cache.at < DEFAULTS.modelsTtlMs) return cache.list;
  flying ??= fetchLive()
    .then((list) => {
      if (list.models.length > 0) cache = { at: Date.now(), list };
      return list;
    })
    .catch(() => cache?.list ?? fromSnapshot())
    .finally(() => {
      flying = null;
    });
  return flying;
}
