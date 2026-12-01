"use client";

import { useState } from "react";
import { encodeFunctionData, decodeFunctionResult } from "viem";
import { CHAIN, explorerAddress, explorerTx, shortAddress } from "@/config/brand";
import { CONTRACTS, registryLive } from "@/config/contracts";
import { TxStatus } from "@/components/chain/TxStatus";
import { useTx } from "@/components/chain/useTx";
import { useWallet } from "@/components/wallet/WalletProvider";
import { useWalletModal } from "@/components/wallet/WalletButton";
import { REGISTRY_ABI } from "@/lib/abi";
import { usd } from "@/lib/bench/estimate";
import { keccakText, versionHash } from "@/lib/bench/hash";
import { reportTextUrl } from "@/lib/bench/reports";
import { SAMPLES } from "@/lib/bench/samples";
import type { RunRecord } from "@/lib/bench/types";
import { reasonsOf, VERDICT } from "@/lib/chain/reasons";
import { CHECKER_VERSION, checkAnswer, packTally, type Tally } from "@/lib/check/sources";
import { rpcCall } from "@/lib/client";
import { useJson } from "@/lib/useJson";
import type { RegistryView } from "@/lib/server/registry";

const t = (x: Tally) => `${x.quotesFound}/${x.quotesTotal} quotes · ${x.numbersFound}/${x.numbersTotal} numbers`;
const same = (a: Tally, b: Tally) => a.quotesFound === b.quotesFound && a.quotesTotal === b.quotesTotal && a.numbersFound === b.numbersFound && a.numbersTotal === b.numbersTotal;

/** Recompute a run's tallies from its texts (a downloaded run JSON or a sample) and compare them with what is anchored. */
function Recheck({ runs }: { runs: RegistryView["runs"] }) {
  const wallet = useWallet();
  const { open } = useWalletModal();
  const tx = useTx();
  const [raw, setRaw] = useState("");
  const [runId, setRunId] = useState(runs[0] ? String(runs[0].id) : "");
  const [out, setOut] = useState<null | { a: Tally; b: Tally; hashes: { report: boolean | null; outA: boolean | null; outB: boolean | null }; anchored: RegistryView["runs"][number] | null; bits: bigint | null; data: string }>(null);
  const [err, setErr] = useState<string | null>(null);

  async function load(source: "json" | string) {
    setErr(null);
    setOut(null);
    try {
      let run: RunRecord;
      let report: string;
      if (source === "json") {
        const j = JSON.parse(raw) as { run?: RunRecord; reportText?: string | null };
        if (!j.run?.a?.text || !j.run?.b?.text) throw new Error("This JSON has no run in it (download one from the bench).");
        run = j.run;
        report = j.reportText ?? (run.report.id ? await (await fetch(reportTextUrl(run.report.id))).text() : "");
        if (!report) throw new Error("The run's report text is missing.");
      } else {
        const s = SAMPLES.find((x) => x.id === source)!;
        report = await (await fetch(reportTextUrl(s.reportId))).text();
        run = { kind: "sample", id: s.id, createdAt: "", report: { id: s.reportId, title: s.title, sha256: "", keccak: "", chars: report.length }, instruction: s.instruction, estimate: null as never, a: { text: s.answerA, model: s.modelA } as never, b: { text: s.answerB, model: s.modelB } as never, promptVersion: "sample" };
      }
      const a = checkAnswer(run.a.text, report).tally;
      const b = checkAnswer(run.b.text, report).tally;
      const anchored = runs.find((r) => String(r.id) === runId) ?? null;
      const hashes = anchored
        ? { report: keccakText(report) === anchored.reportHash, outA: keccakText(run.a.text) === anchored.outputAHash, outB: keccakText(run.b.text) === anchored.outputBHash }
        : { report: null, outA: null, outB: null };
      const data = encodeFunctionData({ abi: REGISTRY_ABI, functionName: "attachRecheck", args: [BigInt(runId || "1"), packTally(a), packTally(b), versionHash(CHECKER_VERSION)] });
      let bits: bigint | null = null;
      if (registryLive() && runId) {
        const from = wallet.address ?? "0x0000000000000000000000000000000000000001";
        try {
          const r = await rpcCall<`0x${string}`>("eth_call", [{ to: CONTRACTS.registry, data: encodeFunctionData({ abi: REGISTRY_ABI, functionName: "checkRecheck", args: [from, BigInt(runId), packTally(a), packTally(b), versionHash(CHECKER_VERSION)] }) }, "latest"]);
          bits = decodeFunctionResult({ abi: REGISTRY_ABI, functionName: "checkRecheck", data: r }) as bigint;
        } catch {
          bits = null;
        }
      }
      setOut({ a, b, hashes, anchored, bits, data });
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Could not read that.");
    }
  }

  const mark = (v: boolean | null) => (v === null ? "no anchored run selected" : v ? "matches" : "DIFFERS");

  return (
    <div className="card card-pad grid gap-4" data-testid="recheck">
      <div className="grid gap-1">
        <span className="feature-no">Independent re-check</span>
        <h2 className="h3">Recompute a run&apos;s source check yourself</h2>
        <p className="small m-0">Paste a run JSON downloaded from the bench (or use a sample). The checker ({CHECKER_VERSION}) runs in this browser; the texts are hashed and compared with what the run anchored; the new tallies can be attached next to the run by anyone except its author.</p>
      </div>
      <div className="grid gap-3 md:grid-cols-[1fr_160px]">
        <textarea className="textarea min-h-[90px] mono text-[12px]" placeholder='{"run": {...}, "reportText": null}' value={raw} onChange={(e) => setRaw(e.target.value)} data-testid="recheck-json" />
        <label className="field">
          <span>Run id on chain</span>
          <input className="input mono" value={runId} onChange={(e) => setRunId(e.target.value.replace(/\D/g, ""))} placeholder="e.g. 1" data-testid="recheck-id" />
        </label>
      </div>
      <div className="flex flex-wrap gap-2">
        <button type="button" className="btn btn-sm" onClick={() => load("json")} disabled={!raw.trim()}>Re-check the pasted run</button>
        {SAMPLES.map((s) => (
          <button key={s.id} type="button" className="btn btn-sm" onClick={() => load(s.id)} data-testid={`recheck-${s.id}`}>
            Re-check sample: {s.title}
          </button>
        ))}
      </div>
      {err ? <p className="note bad m-0">{err}</p> : null}
      {out ? (
        <div className="grid gap-2" data-testid="recheck-result">
          <div className="kv">
            <span>Recomputed A</span><span>{t(out.a)}</span>
            <span>Recomputed B</span><span>{t(out.b)}</span>
            <span>Anchored tallies</span>
            <span>{out.anchored ? `${same(out.a, out.anchored.tallyA) && same(out.b, out.anchored.tallyB) ? "agree" : "DIFFER"} (A ${t(out.anchored.tallyA)}; B ${t(out.anchored.tallyB)})` : "no anchored run selected"}</span>
            <span>Report / answer hashes</span><span>report {mark(out.hashes.report)} · A {mark(out.hashes.outA)} · B {mark(out.hashes.outB)}</span>
            <span>attachRecheck check</span>
            <span>{out.bits === null ? (registryLive() ? "not readable right now" : "contract not deployed yet") : out.bits === 0n ? "would pass" : reasonsOf(out.bits).map((r) => r.text).join("; ")}</span>
          </div>
          <pre className="code max-h-[110px] overflow-auto">{out.data}</pre>
          {registryLive() && runId ? (
            wallet.address ? (
              <button type="button" className="btn btn-sm btn-cta w-fit" onClick={() => tx.send(CONTRACTS.registry, out.data)} data-testid="recheck-send">Attach this re-check on chain</button>
            ) : (
              <button type="button" className="btn btn-sm w-fit" onClick={open}>Connect a wallet to attach it</button>
            )
          ) : null}
          <TxStatus s={tx.state} />
        </div>
      ) : null}
    </div>
  );
}

export function RunsView() {
  const { data, error } = useJson<RegistryView>("/api/runs", 30_000);
  const runs = data?.runs ?? [];
  return (
    <div className="grid gap-6">
      {!registryLive() ? (
        <p className="note m-0" data-testid="registry-off">
          ThrevaRunRegistry is not deployed yet. Once the owner deploys it, every anchored run, pick and re-check is read here from its events. Until then the bench and the re-check below work with dry runs.
        </p>
      ) : (
        <p className="small m-0">
          Read from <a className="linkx" href={`${explorerAddress(CONTRACTS.registry)}?tab=logs`} target="_blank" rel="noreferrer">ThrevaRunRegistry events</a> on {CHAIN.name}
          {data?.scanned ? ` (blocks ${data.scanned.from.toLocaleString("en-US")} to ${data.scanned.to.toLocaleString("en-US")}${data.scanned.gaps.length ? `, ${data.scanned.gaps.length} unread ranges` : ""})` : ""}.
        </p>
      )}
      {error && !data ? <p className="note bad m-0">{error}</p> : null}
      {registryLive() ? (
        <div className="grid gap-3" data-rows="" data-testid="runs-list">
          {runs.length === 0 ? <p className="small">No runs anchored yet.</p> : null}
          {runs.map((r) => (
            <div key={r.id} className="card card-pad grid gap-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="mono">Run #{r.id}{r.flags & 2 ? " · sample" : ""}</span>
                <a className="linkx text-[12.5px]" href={explorerTx(r.tx)} target="_blank" rel="noreferrer">block {r.chainBlock.toLocaleString("en-US")}</a>
              </div>
              <div className="grid gap-1 text-[13px] md:grid-cols-2">
                <span><span className="ink-a mono">A</span> {r.modelA} · est {usd(r.costs.estA)}{r.flags & 1 ? ` · actual ${usd(r.costs.actA)}` : ""} · {t(r.tallyA)}</span>
                <span><span className="ink-b mono">B</span> {r.modelB} · est {usd(r.costs.estB)}{r.flags & 1 ? ` · actual ${usd(r.costs.actB)}` : ""} · {t(r.tallyB)}</span>
              </div>
              <span className="small">{VERDICT[r.verdict]} · by {shortAddress(r.author)} · {r.rechecks.length} re-check{r.rechecks.length === 1 ? "" : "s"}{r.rechecks.length ? ` (${r.rechecks.filter((x) => x.agrees).length} agree)` : ""}</span>
            </div>
          ))}
          {data?.picks.length ? (
            <div className="card card-pad grid gap-2">
              <span className="feature-no">Picks</span>
              {data.picks.map((p) => (
                <div key={p.id} className="flex flex-wrap justify-between gap-2 border-t border-[var(--line)] pt-2 text-[13px]">
                  <span>#{p.id} {p.task || "(task by hash)"} → run #{p.runId} side {p.side === 1 ? "A" : "B"}{p.reason ? ` · replaced #${p.previous}: “${p.reason}”` : ""}</span>
                  <span className={`chip ${p.supersededBy ? "" : "good"}`}>{p.supersededBy ? `superseded by #${p.supersededBy}` : "current"}</span>
                </div>
              ))}
            </div>
          ) : null}
        </div>
      ) : null}
      <Recheck runs={runs} />
    </div>
  );
}
