import Link from "next/link";
import { BRAND, CHAIN, LAUNCHPAD, TOKEN, buyUrl } from "@/config/brand";
import { Framed, PageHead } from "@/components/site/Frame";
import { CaBox } from "@/components/site/CaCopy";
import { pageMeta } from "@/lib/seo";

export const metadata = pageMeta({ path: "/token", title: `${BRAND.symbol} token`, description: `${BRAND.symbol} is the community token of ${BRAND.name} on ${BRAND.chainName}. Nothing on the site needs it; token features are concepts until built.` });

export default function TokenPage() {
  return (
    <>
      <PageHead kicker="Community token" title={`${BRAND.symbol}`} lead={`The community token of ${BRAND.name} on ${CHAIN.name}. Every comparison, estimate, source check and on-chain record on this site works without it.`} />
      <Framed className="pb-24">
        <div className="grid max-w-[760px] gap-6">
          <div className="card card-pad grid gap-4">
            <div className="flex items-center gap-3">
              { }
              <img src="/brand/mark-tile.webp?v=0107c664" alt={`${BRAND.symbol} logo`} width={48} height={48} className="rounded-[14px]" />
              <div>
                <div className="h3">{BRAND.tokenName}</div>
                <div className="mono text-[12px] text-[var(--muted)]">{BRAND.symbol} · {CHAIN.name} · gas ETH</div>
              </div>
            </div>
            <CaBox testid="token-ca" />
            <p className="small m-0">{TOKEN.isLive ? "This is the only contract address of the token. The team never sends direct messages first." : "Not launched yet: the contract address is published here at launch, and only here. Any address shared before that is not ours."}</p>
            <a className="btn btn-cta w-fit" href={buyUrl()} target="_blank" rel="noreferrer">
              {TOKEN.isLive ? `Open on ${LAUNCHPAD.name}` : "At launch"}
            </a>
          </div>
          <div className="card card-pad grid gap-3">
            <span className="feature-no">Token features · Concept</span>
            <p className="small m-0">Ideas under consideration, none built: credits for batch comparisons over many reports, team workspaces with shared picks. They will be listed here as built when they are, with the code that runs them. No value, return or price is promised.</p>
          </div>
          <p className="small">Not financial advice. Not affiliated with Robinhood. <Link className="linkx" href="/compare">Back to the bench</Link>.</p>
        </div>
      </Framed>
    </>
  );
}
