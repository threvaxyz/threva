import { NextResponse } from "next/server";
import { keccakText } from "@/lib/bench/hash";
import type { RunRecord } from "@/lib/bench/types";
import { allowPublic, readBody, tooLarge, tooMany } from "@/lib/guard";
import { clientIp } from "@/lib/netkey";
import { billedMicro } from "@/lib/bench/billing";
import { prepare, PROMPT_VERSION, reportSummary, type BenchInput } from "@/lib/server/bench";
import { liveConfigured, release, reserve, settle } from "@/lib/server/budget";
import { complete } from "@/lib/server/openrouter";
import { getStore } from "@/lib/server/store";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/*
 * POST /api/run {reportId | text, instruction, modelA, modelB, confirmedMicro} — one comparison run with REAL model calls.
 * Order: rate limit -> live calls configured? -> request valid and inside the limits -> the estimate the visitor confirmed
 * still covers the current estimate -> one of the network's daily runs + estimate x 1.25 reserved from the daily budget ->
 * both models called at the same time with the same messages -> the reservation is replaced by the actual cost.
 * The answer carries both texts, the provider's usage and cost per side, timings, and the hashes the contract would store.
 */
export async function POST(request: Request) {
  if (!(await allowPublic(getStore(), request, "run", 6, 120))) return tooMany();
  if (!liveConfigured()) return NextResponse.json({ error: "Live model calls are off on this site: no OpenRouter key is configured. Sample runs and estimates still work.", state: "off" }, { status: 503 });
  const body = await readBody<BenchInput & { confirmedMicro?: unknown }>(request, 64_000);
  if (!body.ok) return body.tooLarge ? tooLarge() : NextResponse.json({ error: "Invalid JSON." }, { status: 400 });
  const p = await prepare(body.value);
  if (!p.ok) return NextResponse.json({ error: p.error }, { status: p.status });
  const v = p.value;
  if (v.estimate.overLimit.length) return NextResponse.json({ error: v.estimate.overLimit.join(" ") }, { status: 400 });
  const confirmed = typeof body.value.confirmedMicro === "number" ? body.value.confirmedMicro : -1;
  if (!(confirmed >= v.estimate.total)) {
    return NextResponse.json({ error: "Prices or text changed since you confirmed. Check the new estimate and confirm again.", estimate: v.estimate }, { status: 409 });
  }
  // clientIp() is already the typed network key (IPv4 address, IPv6 /64, or a shared key with its own small cap).
  const r = await reserve(clientIp(request), v.estimate.total);
  if (!r.ok) return NextResponse.json({ error: r.reason, state: r.code }, { status: 429 });

  const [a, b] = await Promise.all([complete(v.a, v.messages, v.limits.maxOutputTokens), complete(v.b, v.messages, v.limits.maxOutputTokens)]);
  // Refund only when neither call reached the provider; otherwise charge the returned cost, or the full estimate when unknown.
  if (!a.reached && !b.reached) await release(r);
  else await settle(r, billedMicro(a, v.estimate.a.total) + billedMicro(b, v.estimate.b.total));
  const createdAt = new Date().toISOString();
  const record: RunRecord = {
    kind: "live",
    id: keccakText(`${createdAt}|${v.a.id}|${v.b.id}|${a.text}|${b.text}`).slice(0, 18),
    createdAt,
    report: reportSummary(v),
    instruction: v.instruction,
    estimate: v.estimate,
    a,
    b,
    promptVersion: PROMPT_VERSION,
  };
  return NextResponse.json({ run: record, reportText: v.report.id ? null : v.report.text }, { headers: { "cache-control": "no-store" } });
}
