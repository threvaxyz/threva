import "server-only";
import { toMicroUsd } from "@/config/bench";
import { BRAND } from "@/config/brand";
import type { Messages } from "@/lib/bench/prompt";
import type { ModelInfo, SideResult } from "@/lib/bench/types";
import { notSentError, refusedBeforeGeneration } from "@/lib/bench/billing";
import { readCappedResponse } from "@/lib/server/capped";

/*
 * One chat completion through OpenRouter (POST https://openrouter.ai/api/v1/chat/completions) with the server's key.
 * temperature 0, max_tokens from the limits, usage accounting on, no tools, no streaming. The ACTUAL cost is the
 * provider's returned usage.cost (USD); when it is missing, returned token counts x list prices ("computed"), labelled.
 */

const ENDPOINT = "https://openrouter.ai/api/v1/chat/completions";
const MAX_BYTES = 400_000;
/** Per call; both run in parallel, well under the route's 60 s platform limit. */
export const CALL_TIMEOUT_MS = 45_000;

type Raw = {
  model?: unknown;
  choices?: { message?: { content?: unknown }; finish_reason?: unknown }[];
  usage?: { prompt_tokens?: unknown; completion_tokens?: unknown; cost?: unknown };
  error?: { message?: unknown };
};

const n = (v: unknown) => (typeof v === "number" && Number.isFinite(v) && v >= 0 ? v : null);

export function readCompletion(body: Raw, model: ModelInfo, ms: number): SideResult {
  const text = typeof body.choices?.[0]?.message?.content === "string" ? (body.choices[0].message!.content as string) : "";
  const pt = n(body.usage?.prompt_tokens);
  const ct = n(body.usage?.completion_tokens);
  const cost = n(body.usage?.cost);
  const usage = pt !== null && ct !== null ? { promptTokens: pt, completionTokens: ct } : null;
  let actualCost: number | null = null;
  let actualFrom: SideResult["actualFrom"] = null;
  if (cost !== null) {
    actualCost = toMicroUsd(cost);
    actualFrom = "returned";
  } else if (usage) {
    actualCost = toMicroUsd(usage.promptTokens * model.promptUsd + usage.completionTokens * model.completionUsd);
    actualFrom = "computed";
  }
  const error = body.error && typeof body.error.message === "string" ? body.error.message.slice(0, 200) : !text ? "The model returned no text." : null;
  return {
    model: model.id,
    servedBy: typeof body.model === "string" ? body.model.slice(0, 96) : null,
    text: text.slice(0, 20_000),
    usage,
    actualCost,
    actualFrom,
    ms,
    error,
    finish: typeof body.choices?.[0]?.finish_reason === "string" ? (body.choices[0].finish_reason as string) : null,
    reached: true,
  };
}

export async function complete(model: ModelInfo, messages: Messages, maxTokens: number, fetcher: typeof fetch = fetch): Promise<SideResult> {
  const key = process.env.OPENROUTER_API_KEY ?? "";
  const t0 = Date.now();
  try {
    const res = await fetcher(ENDPOINT, {
      method: "POST",
      headers: {
        authorization: `Bearer ${key.trim()}`,
        "content-type": "application/json",
        "http-referer": BRAND.url,
        "x-title": BRAND.name,
      },
      body: JSON.stringify({ model: model.id, messages, max_tokens: maxTokens, temperature: 0, usage: { include: true } }),
      signal: AbortSignal.timeout(CALL_TIMEOUT_MS),
      cache: "no-store",
    });
    if (refusedBeforeGeneration(res.status)) {
      return { model: model.id, servedBy: null, text: "", usage: null, actualCost: null, actualFrom: null, ms: Date.now() - t0, error: `The provider refused the call (${res.status}): check the key and its credit.`, finish: null, reached: false };
    }
    // From here on the provider may have generated (and billed) text, even if what comes back is unusable.
    const text = await readCappedResponse(res, MAX_BYTES).catch(() => null);
    let body: Raw = {};
    try {
      body = (text ? JSON.parse(text) : {}) as Raw;
    } catch {
      body = {};
    }
    const out = readCompletion(body, model, Date.now() - t0);
    if (text === null) out.error = "The answer was too large to read.";
    else if (!res.ok && !out.error) out.error = `The provider answered ${res.status}.`;
    return out;
  } catch (e) {
    const reached = !notSentError(e);
    const msg = e instanceof Error && e.name === "TimeoutError" ? `The model did not answer within ${CALL_TIMEOUT_MS / 1000} s.` : reached ? "The connection to the provider broke." : "The provider could not be reached.";
    return { model: model.id, servedBy: null, text: "", usage: null, actualCost: null, actualFrom: null, ms: Date.now() - t0, error: msg, finish: null, reached };
  }
}
