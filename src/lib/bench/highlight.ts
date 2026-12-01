import type { SourceCheck } from "@/lib/check/sources";

export type Segment = { text: string; kind: "plain" | "q-ok" | "q-no" | "n-ok" | "n-no"; title?: string };

/** Splits an answer into plain text and marked spans (quotes first; numbers outside quotes). */
export function segments(answer: string, check: SourceCheck): Segment[] {
  const marks: { at: [number, number]; kind: Segment["kind"]; title: string }[] = [];
  for (const q of check.quotes)
    marks.push({ at: q.at, kind: q.status === "not-found" ? "q-no" : "q-ok", title: q.status === "not-found" ? "Quote not found in the report" : `Quote found (${q.status}) at report line ${q.line}` });
  for (const n of check.numbers) {
    if (n.inQuote) continue;
    marks.push({ at: n.at, kind: n.found ? "n-ok" : "n-no", title: n.found ? `Number found at report line ${n.line}${n.unit ? ` (with "${n.unit}")` : ""}` : `Number not found in the report${n.unit ? ` with "${n.unit}"` : ""}` });
  }
  marks.sort((x, y) => x.at[0] - y.at[0]);
  const out: Segment[] = [];
  let pos = 0;
  for (const m of marks) {
    if (m.at[0] < pos) continue;
    if (m.at[0] > pos) out.push({ text: answer.slice(pos, m.at[0]), kind: "plain" });
    out.push({ text: answer.slice(m.at[0], m.at[1]), kind: m.kind, title: m.title });
    pos = m.at[1];
  }
  if (pos < answer.length) out.push({ text: answer.slice(pos), kind: "plain" });
  return out;
}
