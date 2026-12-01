"use client";

import { useEffect, useMemo, useState } from "react";
import { encodeFunctionData, keccak256, stringToBytes } from "viem";
import { CHAIN, explorerAddress } from "@/config/brand";
import { CONTRACTS, registryLive } from "@/config/contracts";
import { storageKey } from "@/config/storage";
import { TxStatus } from "@/components/chain/TxStatus";
import { useTx } from "@/components/chain/useTx";
import { useWallet } from "@/components/wallet/WalletProvider";
import { useWalletModal } from "@/components/wallet/WalletButton";
import { REGISTRY_ABI } from "@/lib/abi";
import { usd } from "@/lib/bench/estimate";
import type { RunRecord } from "@/lib/bench/types";
import { localCheckAnchor, normaliseTask, runInput } from "@/lib/chain/anchor";
import { reasonsOf } from "@/lib/chain/reasons";
import { rpcCall } from "@/lib/client";
import { scoreBps, type SourceCheck } from "@/lib/check/sources";
import { decodeFunctionResult } from "viem";

const DRY_FROM = "0x0000000000000000000000000000000000000001";

type LocalPick = { at: string; task: string; side: 1 | 2; model: string; runId: string; reportTitle: string; scoreBps: number; costMicro: number; kind: string };

/** Save the pick in this browser, and (optionally) anchor the run and record the pick on Robinhood Chain. Dry runs need no wallet. */
export function RecordPanel({ run, report, checkA, checkB }: { run: RunRecord; report: string; checkA: SourceCheck; checkB: SourceCheck }) {
  const wallet = useWallet();
  const { open } = useWalletModal();
  const anchorTx = useTx();
  const pickTx = useTx();
  const [task, setTask] = useState("token supply summary");
  const [side, setSide] = useState<1 | 2>(scoreBps(checkB.tally) > scoreBps(checkA.tally) ? 2 : 1);
  // Mounted only in the browser (after the run loads), so local storage can be read on first render.
  const [saved, setSaved] = useState<LocalPick[]>(() => {
    try {
      return typeof window === "undefined" ? [] : (JSON.parse(localStorage.getItem(storageKey("picks")) ?? "[]") as LocalPick[]);
    } catch {
      return [];
    }
  });
  const [runId, setRunId] = useState("");
  const [dry, setDry] = useState<{ kind: string; bits: bigint; data: string; source: string } | null>(null);

  const input = useMemo(() => runInput(run, report, checkA, checkB), [run, report, checkA, checkB]);
  const anchorData = useMemo(() => encodeFunctionData({ abi: REGISTRY_ABI, functionName: "anchorRun", args: [input, run.a.model, run.b.model] }), [input, run]);
  const label = normaliseTask(task);
  const pickData = encodeFunctionData({ abi: REGISTRY_ABI, functionName: "recordPick", args: [BigInt(runId || "1"), label, side, keccak256(stringToBytes(`${run.id}|${side}`))] });

  // When the registry is live, look the run up by its key: if it is already anchored, picks can point at it.
  useEffect(() => {
    if (!registryLive()) return;
    (async () => {
      try {
        const key = (await rpcCall<string>("eth_call", [{ to: CONTRACTS.registry, data: encodeFunctionData({ abi: REGISTRY_ABI, functionName: "runKey", args: [input, keccak256(stringToBytes(run.a.model)), keccak256(stringToBytes(run.b.model))] }) }, "latest"])) as `0x${string}`;
        const raw = await rpcCall<`0x${string}`>("eth_call", [{ to: CONTRACTS.registry, data: encodeFunctionData({ abi: REGISTRY_ABI, functionName: "runByKey", args: [key] }) }, "latest"]);
        const id = decodeFunctionResult({ abi: REGISTRY_ABI, functionName: "runByKey", data: raw }) as bigint;
        if (id > 0n) setRunId(id.toString());
      } catch {
        // not readable right now
      }
    })();
  }, [input, run]);

  function savePick() {
    const c = side === 1 ? checkA : checkB;
    const p: LocalPick = { at: new Date().toISOString(), task: label, side, model: side === 1 ? run.a.model : run.b.model, runId: run.id, reportTitle: run.report.title, scoreBps: scoreBps(c.tally), costMicro: (side === 1 ? run.a.actualCost ?? run.estimate.a.total : run.b.actualCost ?? run.estimate.b.total) || 0, kind: run.kind };
    const next = [p, ...saved].slice(0, 50);
    setSaved(next);
    try {
      localStorage.setItem(storageKey("picks"), JSON.stringify(next));
    } catch {
      // storage refused; the pick stays on screen
    }
  }

  async function dryAnchor() {
    if (registryLive()) {
      try {
        const raw = await rpcCall<`0x${string}`>("eth_call", [{ from: DRY_FROM, to: CONTRACTS.registry, data: encodeFunctionData({ abi: REGISTRY_ABI, functionName: "checkAnchor", args: [input, run.a.model, run.b.model] }) }, "latest"]);
        setDry({ kind: "anchorRun", bits: decodeFunctionResult({ abi: REGISTRY_ABI, functionName: "checkAnchor", data: raw }) as bigint, data: anchorData, source: `checkAnchor eth_call on ${CHAIN.name}` });
        return;
      } catch {
        // fall through to the local mirror
      }
    }
    setDry({ kind: "anchorRun", bits: localCheckAnchor(input, run.a.model, run.b.model), data: anchorData, source: registryLive() ? "local mirror (chain not reachable)" : "local mirror of checkAnchor (contract not deployed yet)" });
  }

  async function dryPick() {
    const from = wallet.address ?? DRY_FROM;
    if (registryLive() && runId) {
      try {
        const raw = await rpcCall<`0x${string}`>("eth_call", [{ from, to: CONTRACTS.registry, data: encodeFunctionData({ abi: REGISTRY_ABI, functionName: "checkPick", args: [from, BigInt(runId), label, side] }) }, "latest"]);
        setDry({ kind: "recordPick", bits: decodeFunctionResult({ abi: REGISTRY_ABI, functionName: "checkPick", data: raw }) as bigint, data: pickData, source: `checkPick eth_call on ${CHAIN.name}` });
        return;
      } catch {
        // local below
      }
    }
    let bits = 0n;
    if (!runId) bits |= 1n << 7n;
    const n = new TextEncoder().encode(label).length;
    if (n === 0 || n > 64) bits |= 1n << 9n;
    setDry({ kind: "recordPick", bits, data: pickData, source: runId ? "local check" : "local check (anchor the run first to get a run id)" });
  }

  async function anchor() {
    const r = await anchorTx.send(CONTRACTS.registry, anchorData);
    const log = r?.logs.find((l) => l.address.toLowerCase() === CONTRACTS.registry.toLowerCase());
    if (log?.topics[1]) setRunId(BigInt(log.topics[1]).toString());
  }

  const bitsText = (b: bigint) => (b === 0n ? "Would pass: no refusal." : reasonsOf(b).map((x) => x.text).join("; "));

  return (
    <div className="card card-pad grid gap-5" data-testid="record-panel">
      <div className="grid gap-1">
        <span className="feature-no">05 · Pick and keep</span>
        <h3 className="h3">Which model do you keep for this kind of task?</h3>
      </div>
      <div className="grid gap-3 md:grid-cols-[1fr_auto]">
        <label className="field">
          <span>Task label (lower case, up to 64 bytes)</span>
          <input className="input" value={task} maxLength={64} onChange={(e) => setTask(e.target.value)} data-testid="task" />
        </label>
        <div className="field">
          <span>Pick</span>
          <div className="flex gap-1.5">
            {([1, 2] as const).map((s) => (
              <button key={s} type="button" className={`btn btn-sm ${side === s ? "btn-cta" : ""}`} onClick={() => setSide(s)} data-testid={`pick-${s}`}>
                {s === 1 ? "A" : "B"} · {(scoreBps(s === 1 ? checkA.tally : checkB.tally) / 100).toFixed(0)}% found
              </button>
            ))}
          </div>
        </div>
      </div>
      <div className="flex flex-wrap gap-2">
        <button type="button" className="btn btn-sm" onClick={savePick} data-testid="save-local">
          Save in this browser
        </button>
        <button type="button" className="btn btn-sm" onClick={dryAnchor} data-testid="dry-anchor">
          Dry run: anchor this run
        </button>
        <button type="button" className="btn btn-sm" onClick={dryPick} data-testid="dry-pick">
          Dry run: record the pick
        </button>
      </div>
      {dry ? (
        <div className="grid gap-2" data-testid="dry-result">
          <p className={`note ${dry.bits === 0n ? "good" : "bad"} m-0`}>
            {dry.kind}: {bitsText(dry.bits)} <span className="text-[11.5px] opacity-80">({dry.source})</span>
          </p>
          {dry.kind === "anchorRun" ? (
            <div className="kv mono text-[11.5px]">
              <span>reportHash</span><span>{input.reportHash}</span>
              <span>instructionHash</span><span>{input.instructionHash}</span>
              <span>outputAHash / outputBHash</span><span>{input.outputAHash.slice(0, 18)}… / {input.outputBHash.slice(0, 18)}…</span>
              <span>models</span><span>{run.a.model} / {run.b.model}</span>
              <span>estimated cost A / B</span><span>{usd(Number(input.estCostA))} / {usd(Number(input.estCostB))} ({input.estCostA.toString()} / {input.estCostB.toString()} micro-USD)</span>
              <span>actual cost A / B</span><span>{input.actualCostA.toString()} / {input.actualCostB.toString()} micro-USD</span>
              <span>tally A / B (packed)</span><span>{input.tallyA.toString()} / {input.tallyB.toString()}</span>
              <span>flags</span><span>{input.flags} ({input.flags === 2 ? "sample" : input.flags === 1 ? "actual cost from provider" : "no actual cost"})</span>
            </div>
          ) : null}
          <pre className="code max-h-[140px] overflow-auto">{dry.data}</pre>
        </div>
      ) : null}
      <div className="grid gap-2 border-t border-[var(--line)] pt-4">
        {!registryLive() ? (
          <p className="note m-0 text-[13px]">ThrevaRunRegistry is not deployed yet, so on-chain writes are off. The dry runs above show exactly what would be sent.</p>
        ) : !wallet.address ? (
          <button type="button" className="btn btn-sm w-fit" onClick={open}>
            Connect a wallet to write on chain
          </button>
        ) : (
          <div className="flex flex-wrap gap-2">
            <button type="button" className="btn btn-sm btn-cta" onClick={anchor} disabled={anchorTx.state.phase === "wallet" || anchorTx.state.phase === "mining" || Boolean(runId)} data-testid="anchor">
              {runId ? `Anchored as run #${runId}` : "Anchor this run"}
            </button>
            <button type="button" className="btn btn-sm" onClick={() => pickTx.send(CONTRACTS.registry, pickData)} disabled={!runId || pickTx.state.phase === "wallet" || pickTx.state.phase === "mining"} data-testid="record-pick">
              Record the pick on chain
            </button>
            <a className="btn btn-sm" href={`${explorerAddress(CONTRACTS.registry)}?tab=logs`} target="_blank" rel="noreferrer">
              Registry events
            </a>
          </div>
        )}
        <TxStatus s={anchorTx.state} />
        <TxStatus s={pickTx.state} />
      </div>
      {saved.length ? (
        <div className="grid gap-1" data-testid="local-picks">
          <span className="text-[12px] text-[var(--faint)]">Picks saved in this browser</span>
          {saved.slice(0, 6).map((p) => (
            <div key={p.at} className="flex flex-wrap justify-between gap-2 border-t border-[var(--line)] py-1.5 text-[12.5px]">
              <span>{p.task} → <span className="mono">{p.model}</span></span>
              <span className="text-[var(--muted)]">{(p.scoreBps / 100).toFixed(0)}% found · {usd(p.costMicro)}{p.kind === "sample" ? " est. (sample)" : ""} · {p.at.slice(0, 10)}</span>
            </div>
          ))}
        </div>
      ) : null}
    </div>
  );
}
