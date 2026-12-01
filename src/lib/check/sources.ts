/*
 * The source check: THREVA's honesty core. Pure, deterministic, no model involved.
 *
 * For one answer and the report it was written from:
 *   - every QUOTED passage in the answer ("…", “…”, or a "> " block line) is looked up in the report text:
 *       exact       the quote appears byte for byte;
 *       normalised  it appears after both sides are normalised (case, curly quotes, dashes, markdown marks, whitespace);
 *       partial     the quote uses an ellipsis and every piece appears, in order, after normalising;
 *       not found   none of the above.
 *   - every NUMBER in the answer is looked up among the numbers in the report, by value: "1,700", "1.7k" and "1700" are the
 *     same number; "~120.52 million" matches "120,520,000". When the answer names what the number counts (the word after it:
 *     "1,700 ETH", "5 days", "88%"), the report must give the same value with the same unit ("3 day timelock" does not
 *     match a "Phase 3" heading). A number that is not in the report is "not found" (it may be arithmetic the model did,
 *     or an invented figure: the reader decides).
 * The same code runs in the browser and on the server, so anyone can recompute a run's tallies (CHECKER_VERSION).
 */

export const CHECKER_VERSION = "threva-checker-v1";

export type QuoteStatus = "exact" | "normalised" | "partial" | "not-found";

export type QuoteCheck = {
  text: string;
  /** Offsets of the quote inside the answer. */
  at: [number, number];
  status: QuoteStatus;
  /** Where it was found in the report (original offsets), first match only. */
  span: [number, number] | null;
  /** 1-based line of the report where the match starts. */
  line: number | null;
};

export type NumberCheck = {
  text: string;
  at: [number, number];
  value: number;
  found: boolean;
  /** First place in the report where the same value appears. */
  span: [number, number] | null;
  line: number | null;
  /** True when the number sits inside a quoted passage of the answer. */
  inQuote: boolean;
  /** What the answer says the number counts ("eth", "day", "%"), or null. */
  unit: string | null;
  /** "value+unit": the report has the same value with the same unit; "value": the answer gives no unit, the value matched. */
  match: "value+unit" | "value" | null;
};

export type Tally = { quotesFound: number; quotesTotal: number; numbersFound: number; numbersTotal: number };

export type SourceCheck = { quotes: QuoteCheck[]; numbers: NumberCheck[]; tally: Tally; version: string };

const MAX_COUNT = 65_535;

// ------------------------------------------------------------------ normalising with an offset map

const SINGLE: Record<string, string> = {
  "‘": "'",
  "’": "'",
  "‚": "'",
  "′": "'",
  "“": '"',
  "”": '"',
  "„": '"',
  "″": '"',
  "‐": "-",
  "‑": "-",
  "‒": "-",
  "–": "-",
  "—": "-",
  "−": "-",
  " ": " ",
  " ": " ",
  " ": " ",
};

/** Characters dropped when normalising: markdown emphasis and code marks, heading hashes, link brackets. */
const DROP = new Set(["*", "_", "`", "#", "[", "]", "\\"]);

export type Normalised = { text: string; map: number[] };

/**
 * Lower case, unified quotes and dashes, markdown marks dropped, every whitespace run collapsed to one space. `map[i]` is the
 * offset in the original string of normalised character i, so a match can be highlighted in the original.
 */
export function normalise(input: string): Normalised {
  let text = "";
  const map: number[] = [];
  let space = true; // collapse leading whitespace too
  for (let i = 0; i < input.length; i++) {
    let c = input[i];
    if (SINGLE[c] !== undefined) c = SINGLE[c];
    if (c === "…") {
      // ellipsis character: keep as three dots so "..." and "…" agree
      for (let k = 0; k < 3; k++) {
        text += ".";
        map.push(i);
      }
      space = false;
      continue;
    }
    if (DROP.has(c)) continue;
    // markdown link target "(http…)" right after "]": skipped as a whole
    if (c === "(" && i > 0 && input[i - 1] === "]") {
      const close = input.indexOf(")", i);
      if (close !== -1 && close - i < 400) {
        i = close;
        continue;
      }
    }
    if (/\s/.test(c)) {
      if (!space) {
        text += " ";
        map.push(i);
        space = true;
      }
      continue;
    }
    const lower = c.toLowerCase();
    // only keep single-code-unit lowercases so the map stays one to one
    text += lower.length === 1 ? lower : c;
    map.push(i);
    space = false;
  }
  if (text.endsWith(" ")) {
    text = text.slice(0, -1);
    map.pop();
  }
  return { text, map };
}

const lineOf = (text: string, offset: number) => {
  let n = 1;
  for (let i = 0; i < offset && i < text.length; i++) if (text.charCodeAt(i) === 10) n++;
  return n;
};

// ------------------------------------------------------------------ quotes

/** Shortest passage treated as a quotation (shorter quoted words are usually terms, not citations). */
const MIN_QUOTE = 12;
const MAX_QUOTE = 800;

/** Quoted passages in an answer, in order, with their offsets. */
export function extractQuotes(answer: string): { text: string; at: [number, number] }[] {
  const out: { text: string; at: [number, number] }[] = [];
  const taken: [number, number][] = [];
  const push = (text: string, start: number, end: number) => {
    const t = text.trim();
    if (t.length < MIN_QUOTE || t.length > MAX_QUOTE) return;
    if (taken.some(([a, b]) => start < b && end > a)) return;
    taken.push([start, end]);
    out.push({ text: t, at: [start, end] });
  };
  // “curly” and "straight" double quotes on one paragraph
  const re = /“([^“”\n]{1,900})”|"([^"\n]{1,900})"/g;
  for (const m of answer.matchAll(re)) {
    const inner = m[1] ?? m[2] ?? "";
    const start = (m.index ?? 0) + 1;
    push(inner, start, start + inner.length);
  }
  // markdown block quotes: one quote per line
  const block = /^[ \t]*>[ \t]?(.+)$/gm;
  for (const m of answer.matchAll(block)) {
    const inner = m[1].replace(/^["“]|["”]$/g, "");
    const start = (m.index ?? 0) + m[0].indexOf(m[1]);
    push(inner, start, start + inner.length);
  }
  return out.sort((a, b) => a.at[0] - b.at[0]);
}

function findNormalised(report: Normalised, needle: string, from = 0): number {
  return needle ? report.text.indexOf(needle, from) : -1;
}

/** Looks one quote up in the report. */
export function matchQuote(quote: string, reportText: string, report: Normalised = normalise(reportText)): Omit<QuoteCheck, "at" | "text"> {
  const exact = reportText.indexOf(quote);
  if (exact !== -1) return { status: "exact", span: [exact, exact + quote.length], line: lineOf(reportText, exact) };
  // a leading or trailing ellipsis only marks a cut: dropped before the lookup
  const nq = normalise(quote).text.replace(/^\.{3}\s*|\s*\.{3}$/g, "");
  const pos = findNormalised(report, nq);
  if (nq.length >= MIN_QUOTE && pos !== -1) {
    const start = report.map[pos];
    const end = report.map[pos + nq.length - 1] + 1;
    return { status: "normalised", span: [start, end], line: lineOf(reportText, start) };
  }
  // ellipsis: every piece of at least 8 characters must appear, in order
  if (nq.includes("...")) {
    const pieces = nq
      .split("...")
      .map((p) => p.trim())
      .filter((p) => p.length > 0);
    if (pieces.length >= 1 && pieces.every((p) => p.length >= 8)) {
      let from = 0;
      let first = -1;
      let lastEnd = -1;
      for (const p of pieces) {
        const at = findNormalised(report, p, from);
        if (at === -1) return { status: "not-found", span: null, line: null };
        if (first === -1) first = at;
        from = at + p.length;
        lastEnd = at + p.length - 1;
      }
      const start = report.map[first];
      return { status: "partial", span: [start, report.map[lastEnd] + 1], line: lineOf(reportText, start) };
    }
  }
  return { status: "not-found", span: null, line: null };
}

// ------------------------------------------------------------------ numbers

const SCALES: Record<string, number> = {
  k: 1e3,
  thousand: 1e3,
  m: 1e6,
  mm: 1e6,
  mn: 1e6,
  million: 1e6,
  millions: 1e6,
  b: 1e9,
  bn: 1e9,
  billion: 1e9,
  billions: 1e9,
  t: 1e12,
  trillion: 1e12,
};

// A number: optional sign, grouped thousands or plain digits, optional decimals; then an optional scale word or letter.
const NUM = /(?<![\w.,])(?:[-+−])?\d{1,3}(?:,\d{3})+(?:\.\d+)?(?![\d,]*\d)|(?<![\w.,])(?:[-+−])?\d+(?:\.\d+)?(?![\d])/g;
const SCALE_AFTER = /^\s?(thousand|millions?|billions?|trillion|bn|mn|mm|[kmbt])(?![a-z])/i;

export type FoundNumber = { text: string; at: [number, number]; value: number; listMarker: boolean; unit: string | null };

/** Words after a number that say nothing about what it counts. */
const NOT_UNITS = new Set(["the", "a", "an", "of", "and", "or", "to", "in", "on", "at", "for", "with", "by", "from", "is", "are", "was", "were", "per", "as", "that", "this", "it", "be", "if", "than", "over", "into", "after", "before", "about"]);

/** The unit after a number: "%", or the next word (markdown marks and one space or hyphen skipped), singular, lower case. */
export function unitAfter(text: string, end: number): string | null {
  let i = end;
  while (i < text.length && "*_`~".includes(text[i])) i++;
  if (text[i] === "%") return "%";
  if (text[i] === " " || text[i] === "-" || text[i] === "\u00a0") i++;
  while (i < text.length && "*_`~".includes(text[i])) i++;
  const m = text.slice(i, i + 24).match(/^[A-Za-z]{1,16}/);
  if (!m) return null;
  let w = m[0].toLowerCase();
  if (w === "percent") return "%";
  if (NOT_UNITS.has(w)) return null;
  if (w.length > 3 && w.endsWith("s") && !w.endsWith("ss")) w = w.slice(0, -1);
  return w;
}

/** Numbers in a text with their values (scale words applied). List markers ("1." at line start) are flagged. */
export function extractNumbers(text: string): FoundNumber[] {
  const out: FoundNumber[] = [];
  for (const m of text.matchAll(NUM)) {
    const start = m.index ?? 0;
    let raw = m[0].replace("−", "-");
    let end = start + m[0].length;
    let value = Number(raw.replace(/,/g, ""));
    if (!Number.isFinite(value)) continue;
    const rest = text.slice(end, end + 12);
    const sc = rest.match(SCALE_AFTER);
    if (sc) {
      const mult = SCALES[sc[1].toLowerCase()];
      if (mult) {
        value = value * mult;
        end += sc[0].length;
        raw = text.slice(start, end);
      }
    }
    if (text[end] === "%") {
      end += 1;
      raw = text.slice(start, end);
    }
    const unit = raw.endsWith("%") ? "%" : unitAfter(text, end);
    const lineStart = text.lastIndexOf("\n", start - 1) + 1;
    const before = text.slice(lineStart, start);
    const listMarker = /^\s*$/.test(before) && /^\d{1,2}[.)]\s/.test(text.slice(start, start + 4));
    out.push({ text: raw, at: [start, end], value, listMarker, unit });
  }
  return out;
}

/** Same value, with a relative tolerance for floating-point noise only (not for rounding). */
const sameValue = (a: number, b: number) => a === b || Math.abs(a - b) <= Math.abs(b) * 1e-9;

// ------------------------------------------------------------------ the whole check

export function checkAnswer(answer: string, reportText: string): SourceCheck {
  const report = normalise(reportText);
  const quotes: QuoteCheck[] = extractQuotes(answer).map((q) => ({ ...q, ...matchQuote(q.text, reportText, report) }));
  const reportNumbers = extractNumbers(reportText);
  const numbers: NumberCheck[] = extractNumbers(answer)
    .filter((n) => !n.listMarker)
    .map((n) => {
      const same = reportNumbers.filter((r) => sameValue(Math.abs(r.value), Math.abs(n.value)));
      // With a unit in the answer, the report must state the same value with the same unit; without one, the value is enough.
      const hit = n.unit ? same.find((r) => r.unit === n.unit) : same[0];
      return {
        text: n.text,
        at: n.at,
        value: n.value,
        found: Boolean(hit),
        span: hit ? hit.at : null,
        line: hit ? lineOf(reportText, hit.at[0]) : null,
        inQuote: quotes.some((q) => n.at[0] >= q.at[0] && n.at[1] <= q.at[1]),
        unit: n.unit,
        match: hit ? (n.unit ? "value+unit" : "value") : null,
      };
    });
  const tally: Tally = {
    quotesFound: Math.min(MAX_COUNT, quotes.filter((q) => q.status !== "not-found").length),
    quotesTotal: Math.min(MAX_COUNT, quotes.length),
    numbersFound: Math.min(MAX_COUNT, numbers.filter((n) => n.found).length),
    numbersTotal: Math.min(MAX_COUNT, numbers.length),
  };
  return { quotes, numbers, tally, version: CHECKER_VERSION };
}

// ------------------------------------------------------------------ tallies as the contract stores them

/** ThrevaScore.pack: quotesFound << 48 | quotesTotal << 32 | numbersFound << 16 | numbersTotal. */
export function packTally(t: Tally): bigint {
  return (BigInt(t.quotesFound) << 48n) | (BigInt(t.quotesTotal) << 32n) | (BigInt(t.numbersFound) << 16n) | BigInt(t.numbersTotal);
}

export function unpackTally(v: bigint): Tally {
  return {
    quotesFound: Number((v >> 48n) & 0xffffn),
    quotesTotal: Number((v >> 32n) & 0xffffn),
    numbersFound: Number((v >> 16n) & 0xffffn),
    numbersTotal: Number(v & 0xffffn),
  };
}

/** ThrevaScore.scoreBps: share of checked claims found, in basis points (integer division, as on chain). */
export function scoreBps(t: Tally): number {
  const total = t.quotesTotal + t.numbersTotal;
  if (total === 0) return 0;
  return Math.floor(((t.quotesFound + t.numbersFound) * 10_000) / total);
}

/** ThrevaScore.verdict: 0 nothing checked, 1 A, 2 B, 3 tie. */
export function verdict(a: Tally, b: Tally): 0 | 1 | 2 | 3 {
  if (a.quotesTotal + a.numbersTotal === 0 && b.quotesTotal + b.numbersTotal === 0) return 0;
  const sa = scoreBps(a);
  const sb = scoreBps(b);
  if (sa > sb) return 1;
  if (sb > sa) return 2;
  return 3;
}
