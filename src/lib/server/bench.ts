import "server-only";
import { countTokens } from "gpt-tokenizer/encoding/o200k_base";
import { estimatePair, inputTokens } from "@/lib/bench/estimate";
import { keccakText, sha256Text } from "@/lib/bench/hash";
import { buildMessages, injectionLines, PROMPT_VERSION } from "@/lib/bench/prompt";
import { reportMeta } from "@/lib/bench/reports";
import type { Estimate, ModelInfo, RunRecord } from "@/lib/bench/types";
import { limits, type Limits } from "@/lib/server/budget";
import { getModels } from "@/lib/server/models";
import { reportText } from "@/lib/server/reports";

/* Shared request parsing for /api/estimate and /api/run: which report, which instruction, which two models. */

export type BenchInput = { reportId?: unknown; text?: unknown; instruction?: unknown; modelA?: unknown; modelB?: unknown };

export type Prepared = {
  report: { id: string | null; title: string; text: string };
  instruction: string;
  a: ModelInfo;
  b: ModelInfo;
  messages: ReturnType<typeof buildMessages>;
  tokensIn: number;
  estimate: Estimate;
  injection: { line: number; text: string }[];
  limits: Limits;
};

export async function prepare(body: BenchInput): Promise<{ ok: true; value: Prepared } | { ok: false; error: string; status: number }> {
  const L = limits();
  let report: Prepared["report"];
  if (typeof body.reportId === "string" && body.reportId) {
    const meta = reportMeta(body.reportId);
    const text = meta ? reportText(meta.id) : null;
    if (!meta || text === null) return { ok: false, status: 400, error: "Unknown report." };
    report = { id: meta.id, title: meta.title, text };
  } else if (typeof body.text === "string") {
    const text = body.text.replace(/\r\n?/g, "\n");
    if (text.trim().length < 200) return { ok: false, status: 400, error: "Paste at least 200 characters of report text." };
    if (text.length > L.maxPasteChars) return { ok: false, status: 400, error: `Paste at most ${L.maxPasteChars.toLocaleString("en-US")} characters.` };
    report = { id: null, title: "Pasted text", text };
  } else return { ok: false, status: 400, error: "Choose a report or paste one." };

  const instruction = typeof body.instruction === "string" ? body.instruction.trim() : "";
  if (instruction.length < 8) return { ok: false, status: 400, error: "Write an instruction of at least 8 characters." };
  if (instruction.length > L.maxInstructionChars) return { ok: false, status: 400, error: `Keep the instruction under ${L.maxInstructionChars} characters.` };

  const list = await getModels();
  const find = (id: unknown) => (typeof id === "string" ? list.models.find((m) => m.id === id) ?? null : null);
  const a = find(body.modelA);
  const b = find(body.modelB);
  if (!a || !b) return { ok: false, status: 400, error: "Both models must come from the site's allowlist." };

  const messages = buildMessages(report.text, instruction);
  const tokensIn = inputTokens(messages, countTokens);
  const estimate = estimatePair(a, b, tokensIn, { maxInputTokens: L.maxInputTokens, maxOutputTokens: L.maxOutputTokens, maxRunMicro: L.maxRunMicro }, list);
  return { ok: true, value: { report, instruction, a, b, messages, tokensIn, estimate, injection: injectionLines(report.text), limits: L } };
}

export function reportSummary(p: Prepared): RunRecord["report"] {
  return { id: p.report.id, title: p.report.title, sha256: sha256Text(p.report.text), keccak: keccakText(p.report.text), chars: p.report.text.length };
}

export { PROMPT_VERSION };
