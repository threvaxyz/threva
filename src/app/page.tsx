import Link from "next/link";
import { BRAND } from "@/config/brand";
import { Framed, Ink, Kicker } from "@/components/site/Frame";
import { ArrowRight, PlusIcon } from "@/components/site/Icons";
import { LiveState } from "@/components/site/LiveState";
import { Facts } from "@/components/home/Facts";
import { Parallax } from "@/components/home/Parallax";
import { PriceCard } from "@/components/home/PriceCard";
import { TallyCard } from "@/components/home/TallyCard";
import { Steps } from "@/components/home/Steps";
import { SampleDuel } from "@/components/bench/SampleDuel";
import { JsonLd } from "@/components/JsonLd";
import { REPORTS } from "@/lib/bench/reports";
import { SAMPLES } from "@/lib/bench/samples";
import { FAQ } from "@/lib/faq";
import { appLd, faqLd, pageMeta, HOME_DESCRIPTION, HOME_TITLE } from "@/lib/seo";

export const metadata = pageMeta({ path: "/", title: HOME_TITLE, description: HOME_DESCRIPTION });

const Arr = () => (
  <span className="arr" aria-hidden="true">
    <ArrowRight size={14} />
  </span>
);

function Words({ text, serif = false }: { text: string; serif?: boolean }) {
  return (
    <>
      {text.split(" ").map((w, i) => (
        <span key={i}>
          <span className={`w ${serif ? "serif" : ""}`}>{w}</span>{" "}
        </span>
      ))}
    </>
  );
}

const FEATURES = [
  {
    no: "Feature 01",
    title: "Estimate before you spend",
    body: (
      <>
        <p className="small m-0">
          Pick two models and see <strong className="text-[var(--ink)]">what this exact report will cost each of them</strong> before anything runs: input tokens times the live prompt price, plus the maximum answer length at the completion price.
        </p>
        <p className="small m-0">You confirm the amount. After the run, the provider&apos;s own usage figure is shown next to it as the actual cost.</p>
      </>
    ),
    href: "/compare",
    cta: "Open the bench",
    art: "/art/panel-dawn.webp",
    card: <PriceCard />,
  },
  {
    no: "Feature 02",
    title: "Check the sources",
    body: (
      <>
        <p className="small m-0">
          Every quoted passage and every number in each answer is <strong className="text-[var(--ink)]">looked up in the report text by fixed code</strong>: exact, normalised, partial or not found, with the report line it came from.
        </p>
        <p className="small m-0">A cheaper model that drops a figure shows it here, and so does an expensive one that invents a quote.</p>
      </>
    ),
    href: "/method#checker",
    cta: "How the check works",
    art: "/art/panel-hills.webp",
    card: <TallyCard id={SAMPLES[0].id} />,
  },
  {
    no: "Feature 03",
    title: "Pick and keep",
    body: (
      <>
        <p className="small m-0">
          Save the model you prefer for a task label, like &quot;token supply summary&quot;, and <strong className="text-[var(--ink)]">record the pick on Robinhood Chain</strong> next to the run&apos;s hashes, costs and check counts.
        </p>
        <p className="small m-0">Change your mind later by superseding the pick with a reason; the old one stays readable. Anyone can attach an independent re-check of a run.</p>
      </>
    ),
    href: "/runs",
    cta: "See runs on chain",
    art: "/art/panel-snow.webp",
    card: (
      <div className="glass float w-full max-w-[400px]" data-rows="">
        <div className="px-4 pb-1 pt-3 text-[13.5px] font-medium">Pick history · how it reads</div>
        <div className="row"><span className="mono text-[var(--faint)]">#1</span><span className="flex-1">token supply summary → <span className="ink-b">B</span></span><span className="chip">superseded</span></div>
        <div className="row"><span className="mono text-[var(--faint)]">#2</span><span className="flex-1">token supply summary → <span className="ink-a">A</span></span><span className="chip good">current</span></div>
        <div className="row text-[12.5px] text-[var(--muted)]">reason: &quot;same quotes found, a tenth of the cost&quot;</div>
        <p className="m-0 px-4 pb-3 text-[11.5px] text-[var(--faint)]">Layout example. Real picks are listed on /runs once the contract is live.</p>
      </div>
    ),
  },
];

export default function Home() {
  return (
    <>
      <JsonLd data={[appLd, faqLd(FAQ.map((f) => ({ q: f.q, a: f.a })))]} />
      <Parallax />
      <section className="hero" data-parallax="0.35" data-testid="hero">
        <div className="layer" style={{ "--depth": "0.15" } as React.CSSProperties} aria-hidden="true">
          { }
          <img src="/art/hero-far.webp" alt="" width={2400} height={700} />
        </div>
        <div className="layer" style={{ "--depth": "0.3" } as React.CSSProperties} aria-hidden="true">
          { }
          <img src="/art/hero-mid.webp" alt="" width={2400} height={620} />
        </div>
        <div className="layer" style={{ "--depth": "0.55" } as React.CSSProperties} aria-hidden="true">
          { }
          <img src="/art/hero-forest.webp" alt="" width={2400} height={420} />
        </div>
        <div className="fade" aria-hidden="true" />
        <div className="content frame">
          <h1 className="h1 hero-rise mx-auto max-w-[900px]">
            <Words text="Compare two AI models" /> <Words text="on the same Web3 brief." serif />
          </h1>
          <p className="lead hero-rise-late">
            {BRAND.tagline} One public report, one instruction, two models: both answers side by side with the estimated and the actual cost of each, and every quote and number checked against the report.
          </p>
          <div className="hero-ctas hero-rise-late">
            <Link className="btn btn-cta" href="/compare" data-testid="hero-cta">
              Compare two models <Arr />
            </Link>
            <Link className="btn" href="#sample">
              See a sample run
            </Link>
          </div>
          <div className="hero-rise-late">
            <LiveState />
          </div>
        </div>
      </section>
      <Facts />

      <Framed className="sec" id="sample">
        <div className="grid items-end gap-6 md:grid-cols-[1.3fr_1fr]">
          <Ink text="Two answers to one brief, [a]side[/a] by [b]side[/b]" />
          <div className="grid gap-4" data-reveal="">
            <p className="small m-0">This sample run uses a pinned ethereum.org report on ETH supply. The answers are written samples; the checks, the costs and the verdict below are computed now.</p>
            <Link className="btn w-fit" href={`/compare?sample=${SAMPLES[0].id}`}>
              Open it on the bench <Arr />
            </Link>
          </div>
        </div>
        <div className="mt-10">
          <SampleDuel id={SAMPLES[0].id} compact />
        </div>
      </Framed>

      <Framed className="sec">
        <div className="grid justify-items-center gap-4 text-center">
          <Kicker>What the bench does</Kicker>
          <Ink text="Choose a model with the receipts in front of you" />
        </div>
        <div className="mt-12 grid gap-5">
          {FEATURES.map((f) => (
            <article key={f.no} className="feature" data-reveal="">
              <div className="txt">
                <span className="feature-no">{f.no}</span>
                <h3 className="h3 text-[26px]">{f.title}</h3>
                {f.body}
                <Link className="btn w-fit" href={f.href}>
                  {f.cta} <Arr />
                </Link>
                <span className="brk" aria-hidden="true">[ ]</span>
              </div>
              <div className="scape grid min-h-[360px] place-items-center p-6 md:min-h-[420px]" data-parallax="0.08">
                { }
                <img src={f.art} alt="" loading="lazy" />
                <div className="float w-full" style={{ display: "grid", placeItems: "center" }} data-reveal="" >
                  {f.card}
                </div>
              </div>
            </article>
          ))}
        </div>
      </Framed>

      <div className="shade">
        <Framed className="sec">
          <div className="grid justify-items-center gap-4 text-center">
            <Kicker>How a run works</Kicker>
            <Ink text="Six steps from a report to a model you can defend" />
          </div>
          <div className="mt-12 grid items-start gap-10 md:grid-cols-2">
            <div className="scape grid min-h-[420px] place-items-center p-6" data-parallax="0.08">
              { }
              <img src="/art/panel-desert.webp" alt="" loading="lazy" />
              <div className="float w-full max-w-[420px]" data-reveal="">
                <TallyCard id={SAMPLES[1].id} />
              </div>
            </div>
            <Steps />
          </div>
        </Framed>
      </div>

      <Framed className="sec">
        <div className="grid items-end gap-6 md:grid-cols-[1.3fr_1fr]">
          <Ink text="The report library" />
          <div className="grid gap-4" data-reveal="">
            <p className="small m-0">Public documents fetched at a pinned commit and stored as text, each with its fetch date, licence and sha256. Paste your own when you need another.</p>
            <Link className="btn w-fit" href="/reports">
              See all reports <Arr />
            </Link>
          </div>
        </div>
        <div className="mt-10 grid gap-4 md:grid-cols-3" data-rows="">
          {REPORTS.slice(0, 3).map((r) => (
            <Link key={r.id} href={`/reports/${r.id}`} className="card card-pad grid gap-3 hover:-translate-y-[3px]">
              <div className="flex items-start justify-between gap-3">
                <h3 className="h3">{r.title}</h3>
                <span className="arr inline-grid h-8 w-8 flex-none place-items-center rounded-full border border-[var(--line-2)]">↗</span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                <span className="chip">{r.kind}</span>
                <span className="chip">{r.publisher}</span>
              </div>
              <span className="mono text-[12px] text-[var(--muted)]">sha256 {r.sha256.slice(0, 16)}…</span>
              <span className="text-[12.5px] text-[var(--faint)]">Fetched {r.fetchedAt.slice(0, 10)} · {r.license}</span>
            </Link>
          ))}
        </div>
      </Framed>

      <div className="shade">
        <Framed className="sec">
          <div className="grid justify-items-center gap-4 text-center">
            <Kicker>FAQ</Kicker>
            <Ink text="Clear answers before you run" />
          </div>
          <div className="faq mt-10" data-rows="">
            {FAQ.map((f) => (
              <details key={f.q}>
                <summary>
                  {f.q}
                  <span className="pl" aria-hidden="true">
                    <PlusIcon size={16} />
                  </span>
                </summary>
                <p className="body m-0">{f.a}</p>
              </details>
            ))}
          </div>
        </Framed>
      </div>

      <section className="cta" data-parallax="0.1" style={{ background: "#0a0a0b" }}>
        { }
        <img src="/art/cta-night.webp" alt="" loading="lazy" className="absolute inset-0 h-full w-full object-cover opacity-90" />
        <div className="glow" aria-hidden="true" />
        <div className="frame relative" data-reveal="">
          <p className="m-0 text-[18px] font-semibold tracking-tight">{BRAND.name.toLowerCase()}</p>
          <h2 className="h2 mx-auto mt-4 max-w-[640px]">
            Pick your model <span className="serif">with the sources checked.</span>
          </h2>
          <p className="lead mx-auto mt-4 max-w-[480px] text-[15px]">Estimates are free and need no wallet. Recording a pick on chain is optional.</p>
          <div className="hero-ctas">
            <Link className="btn btn-cta" href="/compare">
              Compare two models <Arr />
            </Link>
          </div>
        </div>
      </section>
    </>
  );
}
