import { NextResponse } from "next/server";
import { allowPublic, readBody, tooLarge, tooMany } from "@/lib/guard";
import { prepare, type BenchInput } from "@/lib/server/bench";
import { getStore } from "@/lib/server/store";

export const dynamic = "force-dynamic";

/*
 * POST /api/estimate {reportId | text, instruction, modelA, modelB} — the cost estimate for this exact pair before anything
 * runs: input tokens (o200k) x prompt price + max output tokens x completion price, per model, in micro-USD. Calls no model.
 */
export async function POST(request: Request) {
  if (!(await allowPublic(getStore(), request, "estimate", 40, 1500))) return tooMany();
  const body = await readBody<BenchInput>(request, 64_000);
  if (!body.ok) return body.tooLarge ? tooLarge() : NextResponse.json({ error: "Invalid JSON." }, { status: 400 });
  const p = await prepare(body.value);
  if (!p.ok) return NextResponse.json({ error: p.error }, { status: p.status });
  const v = p.value;
  return NextResponse.json(
    { estimate: v.estimate, inputTokens: v.tokensIn, injection: v.injection, report: { id: v.report.id, title: v.report.title, chars: v.report.text.length } },
    { headers: { "cache-control": "no-store" } },
  );
}
