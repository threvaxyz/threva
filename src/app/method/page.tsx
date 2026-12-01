import Link from "next/link";
import { CHAIN, explorerAddress } from "@/config/brand";
import { CONTRACTS, registryLive } from "@/config/contracts";
import { DEFAULT_ALLOWLIST } from "@/config/bench";
import { Framed, PageHead } from "@/components/site/Frame";
import { LimitsLive } from "@/components/site/LimitsLive";
import { CHECKER_VERSION } from "@/lib/check/sources";
import { PROMPT_VERSION, SYSTEM_PROMPT } from "@/lib/bench/prompt";
import { pageMeta } from "@/lib/seo";

export const metadata = pageMeta({ path: "/method", title: "Method and limits", description: "How THREVA estimates cost, reads the actual cost, checks quotes and numbers against the report, guards against prompt injection and spend abuse, and what its contract stores." });

const H = ({ id, children }: { id: string; children: React.ReactNode }) => (
  <h2 id={id} className="h2 scroll-mt-28 text-[28px]">
    {children}
  </h2>
);

const STATUS = [
  ["Side-by-side bench with live estimates", "Prototype, runs now"],
  ["Live model calls (OpenRouter)", "Prototype; needs the owner's key on the server"],
  ["Deterministic source check of quotes and numbers", "Prototype, runs in your browser"],
  ["Pick saved in this browser", "Prototype, runs now"],
  ["Run anchoring, picks and re-checks on Robinhood Chain", registryLive() ? "Prototype, live on Robinhood Chain" : "Contract built and tested; not deployed yet"],
  ["Batch runs over many reports, team workspaces", "Concept"],
  ["Token features", "Concept: nothing on this site needs the token"],
];

export default function MethodPage() {
  return (
    <>
      <PageHead kicker="Method" title="How the numbers are made." lead="Everything the bench shows is computed by code you can read, except the two answers, which come from the models. This page says how each part works and where it stops." />
      <Framed className="pb-24">
        <div className="grid max-w-[860px] gap-12">
          <section className="grid gap-3">
            <H id="status">What runs and what does not</H>
            <table className="tbl">
              <tbody>
                {STATUS.map(([a, b]) => (
                  <tr key={a}><td>{a}</td><td className="text-[var(--muted)]">{b}</td></tr>
                ))}
              </tbody>
            </table>
          </section>
          <section className="grid gap-3">
            <H id="estimate">Estimated and actual cost</H>
            <p className="small m-0">Model prices are read from OpenRouter&apos;s public model list (no key needed) and cached for 30 minutes; the fetch time is shown next to every estimate. If the list cannot be read, the 30 Nov 2026 snapshot stored with the site is used and labelled.</p>
            <pre className="code">{`estimate (per model) = input_tokens x prompt_price + max_output_tokens x completion_price
input_tokens = o200k tokens of the exact system + user messages + 4 per message + 2`}</pre>
            <p className="small m-0">Each model has its own tokenizer, so the input count is an estimate. The output part is the most a model can bill, so real runs usually cost less. The ACTUAL cost is the cost the provider returns with each answer; if it returns token counts but no cost, the site multiplies them by the list prices and says so.</p>
          </section>
          <section className="grid gap-3">
            <H id="checker">The source check ({CHECKER_VERSION})</H>
            <p className="small m-0">Quotes: any passage of at least 12 characters in double quotes (straight or curly) or on a &quot;&gt;&quot; line. Looked up exactly first, then after normalising both texts (case, curly quotes, dashes, markdown marks, whitespace), then in parts around an ellipsis (each part at least 8 characters, in order). Otherwise: not found.</p>
            <p className="small m-0">Numbers: every number in the answer (list markers skipped), read with its scale (k, million, billion) and percent sign. It counts as found when the report has the same value; when the answer names what the number counts (the next word, like ETH, days or UNI), the report must use the same value with the same word. A number that is not found may be arithmetic the model did, or invented: the check cannot tell which.</p>
            <p className="small m-0">The check never decides whether an answer is right. It shows what the report supports. Share of claims found = (quotes found + numbers found) / (quotes + numbers), the same integer formula the contract uses.</p>
          </section>
          <section className="grid gap-3">
            <H id="prompt">What the models receive ({PROMPT_VERSION})</H>
            <pre className="code">{SYSTEM_PROMPT}</pre>
            <p className="small m-0">The report is cleaned of control and bidirectional characters, placed between delimiters that cannot appear inside it, and lines that read like instructions to a model are listed for you. Both models get the same messages, temperature 0.</p>
          </section>
          <section className="grid gap-3">
            <H id="limits">Limits (live values)</H>
            <p className="small m-0">Live runs spend the site owner&apos;s model credit. Default allowlist: {DEFAULT_ALLOWLIST.join(", ")}. A run is refused before any call when it is over a limit; one run of your network&apos;s daily allowance and the estimate x 1.25 are reserved first, then replaced by the actual cost. A run is only given back when neither call reached the provider.</p>
            <LimitsLive />
          </section>
          <section className="grid gap-3">
            <H id="contract">The contract: ThrevaRunRegistry</H>
            <p className="small m-0">
              {registryLive() ? (
                <>Live at <a className="linkx" href={`${explorerAddress(CONTRACTS.registry)}?tab=logs`} target="_blank" rel="noreferrer">{CONTRACTS.registry}</a> on {CHAIN.name}.</>
              ) : (
                <>Not deployed yet. Built and tested (unit, fuzz, invariant and fork tests); the owner deploys it.</>
              )}{" "}
              No funds, no owner or admin, no upgrade, nothing payable.
            </p>
            <ul className="small m-0 grid gap-1 pl-5">
              <li><code>anchorRun</code>: any wallet anchors a run: keccak256 of the report, the instruction and both answers, the two model ids, estimated and actual cost in micro-USD, the two packed tallies, flags (sample / actual cost) and the Robinhood Chain block. The same run cannot be anchored twice.</li>
              <li><code>recordPick</code> / <code>supersedePick</code>: a researcher&apos;s preferred model for a task label, pointing at one side of a run; one current pick per researcher and task; a new pick replaces it only with a written reason, and the old pick stays readable.</li>
              <li><code>attachRecheck</code>: anyone but the run&apos;s author stores recomputed tallies next to the run (one per wallet, up to 32); the contract records whether they agree with the anchored ones.</li>
              <li><code>checkAnchor</code>, <code>checkPick</code>, <code>checkSupersede</code>, <code>checkRecheck</code>: the refusal reasons as a bitmask, shown before any wallet opens (the dry runs on the bench).</li>
            </ul>
          </section>
          <section className="grid gap-3">
            <H id="api">Public endpoints</H>
            <ul className="small m-0 grid gap-1 pl-5">
              <li><a className="linkx" href="/api/proof">/api/proof</a>: chain id, head block, contract and event counts, model-call state, report hashes, commit</li>
              <li><a className="linkx" href="/api/health">/api/health</a> · <a className="linkx" href="/api/models">/api/models</a> · <a className="linkx" href="/api/budget">/api/budget</a> · <a className="linkx" href="/api/runs">/api/runs</a> · <a className="linkx" href="/llms.txt">/llms.txt</a></li>
              <li>POST /api/estimate and POST /api/run (see llms.txt for the body)</li>
            </ul>
            <p className="small m-0">Not financial advice. Not affiliated with Robinhood. <Link className="linkx" href="/compare">Open the bench</Link>.</p>
          </section>
        </div>
      </Framed>
    </>
  );
}
