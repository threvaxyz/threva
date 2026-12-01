import Link from "next/link";
import { notFound } from "next/navigation";
import { Framed, PageHead } from "@/components/site/Frame";
import { REPORTS, reportMeta, reportTextUrl } from "@/lib/bench/reports";
import { injectionLines } from "@/lib/bench/prompt";
import { reportText } from "@/lib/server/reports";
import { pageMeta } from "@/lib/seo";

export function generateStaticParams() {
  return REPORTS.map((r) => ({ id: r.id }));
}

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const r = reportMeta(id);
  return pageMeta({ path: `/reports/${id}`, title: r ? r.title : "Report", description: r ? `${r.title} (${r.publisher}): stored snapshot with sha256, fetch date and licence, used as a shared brief for model comparisons.` : "Report" });
}

export default async function ReportPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const r = reportMeta(id);
  const text = r ? reportText(id) : null;
  if (!r || text === null) notFound();
  const inj = injectionLines(text);
  return (
    <>
      <PageHead kicker={`${r.kind} · ${r.publisher}`} title={r.title}>
        <div className="kv mt-2 max-w-[820px]">
          <span>Source</span>
          <a className="linkx" href={r.page} target="_blank" rel="noreferrer">{r.page}</a>
          <span>Snapshot taken from</span>
          <a className="linkx break-all" href={r.raw} target="_blank" rel="noreferrer">{r.repo} @ {r.commit.slice(0, 10)}</a>
          <span>Fetched</span>
          <span>{r.fetchedAt.replace("T", " ").slice(0, 19)} UTC</span>
          <span>sha256 (stored bytes)</span>
          <span className="mono break-all text-[12px]">{r.sha256}</span>
          <span>Licence</span>
          <span>{r.license}</span>
          <span>Instruction-like lines</span>
          <span>{inj.length === 0 ? "none found" : inj.map((x) => `line ${x.line}`).join(", ")}</span>
        </div>
        <div className="mt-2 flex flex-wrap gap-2">
          <Link className="btn btn-cta" href={`/compare?report=${r.id}`}>Use it on the bench</Link>
          <a className="btn" href={reportTextUrl(r.id)}>Raw text</a>
        </div>
      </PageHead>
      <Framed className="pb-24">
        <pre className="report-text" data-testid="report-text">{text}</pre>
      </Framed>
    </>
  );
}
