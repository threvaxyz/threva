import Link from "next/link";
import { Framed, PageHead } from "@/components/site/Frame";
import { REPORTS } from "@/lib/bench/reports";
import { pageMeta } from "@/lib/seo";

export const metadata = pageMeta({ path: "/reports", title: "Report library", description: "Public Web3 documents stored as text snapshots at a pinned commit, each with its fetch date, licence and sha256, used as the shared brief for model comparisons." });

export default function ReportsPage() {
  return (
    <>
      <PageHead kicker="Report library" title="Public reports, pinned and hashed." lead="Each document was fetched from its public source at a pinned commit and stored exactly as served. The sha256 below is over those bytes; the raw text is linked so anyone can hash it again." />
      <Framed className="pb-24">
        <div className="grid gap-4 md:grid-cols-2" data-rows="">
          {REPORTS.map((r) => (
            <Link key={r.id} href={`/reports/${r.id}`} className="card card-pad grid gap-3" data-testid="report-card">
              <div className="flex flex-wrap gap-1.5">
                <span className="chip">{r.kind}</span>
                <span className="chip">{r.publisher}</span>
                <span className="chip">{r.license}</span>
              </div>
              <h2 className="h3">{r.title}</h2>
              <span className="mono break-all text-[11.5px] text-[var(--muted)]">sha256 {r.sha256}</span>
              <span className="text-[12.5px] text-[var(--faint)]">{r.bytes.toLocaleString("en-US")} bytes · fetched {r.fetchedAt.slice(0, 16).replace("T", " ")} UTC · commit {r.commit.slice(0, 10)}</span>
            </Link>
          ))}
        </div>
        <p className="small mt-8">Refresh with <code>npm run reports:fetch</code> (rewrites the snapshots and this list). A pasted report on the bench is never stored by the site.</p>
      </Framed>
    </>
  );
}
