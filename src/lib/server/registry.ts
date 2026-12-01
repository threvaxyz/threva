import "server-only";
import { decodeEventLog } from "viem";
import { CONTRACTS, registryLive } from "@/config/contracts";
import { REGISTRY_ABI } from "@/lib/abi";
import { unpackTally, type Tally } from "@/lib/check/sources";
import { scanBack } from "@/lib/logscan";
import { headBlock, logReader } from "@/lib/server/chainread";

/*
 * The public record on chain: every ThrevaRunRegistry event since deployment (whole history, gaps reported), folded into
 * runs with their re-checks and picks with their supersede chains. Cached 15 s, one scan at a time.
 */

export type RunView = {
  id: number;
  author: string;
  reportHash: string;
  instructionHash: string;
  modelA: string;
  modelB: string;
  outputAHash: string;
  outputBHash: string;
  costs: { estA: number; estB: number; actA: number; actB: number };
  tallyA: Tally;
  tallyB: Tally;
  flags: number;
  verdict: number;
  chainBlock: number;
  tx: string;
  block: number;
  rechecks: { index: number; checker: string; tallyA: Tally; tallyB: Tally; agrees: boolean; tx: string }[];
};

export type PickView = {
  id: number;
  researcher: string;
  taskHash: string;
  task: string;
  runId: number;
  side: number;
  modelHash: string;
  supersededBy: number | null;
  previous: number | null;
  reason: string | null;
  tx: string;
  block: number;
};

export type RegistryView = {
  deployed: boolean;
  address: string;
  runs: RunView[];
  picks: PickView[];
  counts: Record<string, number>;
  scanned: { from: number; to: number; gaps: [number, number][]; stopped: boolean } | null;
  readAt: number;
};

type Log = { data: string; topics: string[]; transactionHash: string; blockNumber: string };

let cache: { at: number; value: RegistryView } | null = null;
let flying: Promise<RegistryView> | null = null;

export async function registryView(): Promise<RegistryView> {
  if (cache && Date.now() - cache.at < 15_000) return cache.value;
  flying ??= build()
    .then((v) => {
      cache = { at: Date.now(), value: v };
      return v;
    })
    .finally(() => {
      flying = null;
    });
  return flying;
}

const n = (v: unknown) => Number(v as bigint);
const s = (v: unknown) => String(v).toLowerCase();

async function build(): Promise<RegistryView> {
  const empty: RegistryView = { deployed: false, address: CONTRACTS.registry, runs: [], picks: [], counts: {}, scanned: null, readAt: Date.now() };
  if (!registryLive()) return empty;
  const head = await headBlock();
  const read = logReader({ address: CONTRACTS.registry, topics: [] });
  const scan = await scanBack<Log>(read as never, Math.max(0, CONTRACTS.block), head, { maxCalls: 40 });
  const events = scan.logs
    .map((l) => {
      try {
        const ev = decodeEventLog({ abi: REGISTRY_ABI, data: l.data as `0x${string}`, topics: l.topics as [`0x${string}`, ...`0x${string}`[]] });
        return { name: String(ev.eventName), args: ev.args as unknown as Record<string, unknown>, tx: l.transactionHash, block: Number(BigInt(l.blockNumber)) };
      } catch {
        return null;
      }
    })
    .filter((x): x is NonNullable<typeof x> => x !== null)
    .sort((a, b) => a.block - b.block);
  const counts: Record<string, number> = {};
  const runs = new Map<number, RunView>();
  const picks = new Map<number, PickView>();
  const pendingReasons = new Map<number, { previous: number; reason: string }>();
  for (const e of events) {
    counts[e.name] = (counts[e.name] ?? 0) + 1;
    const a = e.args;
    if (e.name === "RunAnchored") {
      const r = a.run as Record<string, unknown>;
      runs.set(n(a.runId), {
        id: n(a.runId),
        author: s(a.author),
        reportHash: String(a.reportHash),
        instructionHash: String(r.instructionHash),
        modelA: String(a.modelA),
        modelB: String(a.modelB),
        outputAHash: String(r.outputAHash),
        outputBHash: String(r.outputBHash),
        costs: { estA: n(r.estCostA), estB: n(r.estCostB), actA: n(r.actualCostA), actB: n(r.actualCostB) },
        tallyA: unpackTally(BigInt(r.tallyA as bigint)),
        tallyB: unpackTally(BigInt(r.tallyB as bigint)),
        flags: Number(r.flags),
        verdict: Number(a.verdict),
        chainBlock: n(a.chainBlock),
        tx: e.tx,
        block: e.block,
        rechecks: [],
      });
    } else if (e.name === "RecheckAttached") {
      runs.get(n(a.runId))?.rechecks.push({
        index: Number(a.index),
        checker: s(a.checker),
        tallyA: unpackTally(BigInt(a.tallyA as bigint)),
        tallyB: unpackTally(BigInt(a.tallyB as bigint)),
        agrees: Boolean(a.agrees),
        tx: e.tx,
      });
    } else if (e.name === "PickRecorded") {
      picks.set(n(a.pickId), {
        id: n(a.pickId),
        researcher: s(a.researcher),
        taskHash: String(a.taskHash),
        task: String(a.task ?? ""),
        runId: n(a.runId),
        side: Number(a.side),
        modelHash: String(a.modelHash),
        supersededBy: null,
        previous: null,
        reason: null,
        tx: e.tx,
        block: e.block,
      });
    } else if (e.name === "PickSuperseded") {
      const old = picks.get(n(a.oldPickId));
      if (old) old.supersededBy = n(a.newPickId);
      // PickRecorded for the new pick is emitted after this event in the same transaction
      const reason = String(a.reason);
      pendingReasons.set(n(a.newPickId), { previous: n(a.oldPickId), reason });
    }
  }
  for (const [id, x] of [...pendingReasons].sort((p1, p2) => p1[0] - p2[0])) {
    const p = picks.get(id);
    if (!p) continue;
    p.previous = x.previous;
    p.reason = x.reason;
    // a superseding pick has an empty task in its event: carry the label over from the pick it replaced
    if (!p.task) p.task = picks.get(x.previous)?.task ?? "";
  }
  return {
    deployed: true,
    address: CONTRACTS.registry,
    runs: [...runs.values()].sort((x, y) => y.id - x.id),
    picks: [...picks.values()].sort((x, y) => y.id - x.id),
    counts,
    scanned: { from: scan.fromBlock, to: scan.toBlock, gaps: scan.gaps, stopped: scan.stopped },
    readAt: Date.now(),
  };
}
