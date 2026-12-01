import Link from "next/link";
import { BRAND, CHAIN, hasGithub } from "@/config/brand";
import { CONTRACTS, registryLive } from "@/config/contracts";
import { Mark } from "@/components/site/Mark";
import { BlockChip } from "@/components/site/BlockChip";
import { CaBox } from "@/components/site/CaCopy";
import { GithubIcon, XIcon } from "@/components/site/Icons";

export function SiteFooter() {
  return (
    <footer className="t-footer">
      <div className="frame">
        <div className="inner">
          <div className="cols">
            <div className="grid content-start gap-4">
              <Link href="/" className="t-logo">
                <Mark size={26} />
                <span>{BRAND.name.toLowerCase()}</span>
              </Link>
              <p className="small m-0 max-w-[360px]">
                {BRAND.slogan} {BRAND.tagline}
              </p>
              <CaBox testid="footer-ca" className="max-w-[380px]" />
              <div className="flex flex-wrap items-center gap-2">
                <BlockChip />
                {BRAND.hasX ? (
                  <a className="bl-chip" href={BRAND.x} target="_blank" rel="noreferrer" aria-label="X">
                    <XIcon size={12} /> {BRAND.xHandle}
                  </a>
                ) : null}
                {hasGithub ? (
                  <a className="bl-chip" href={BRAND.github} target="_blank" rel="noreferrer" aria-label="Source code">
                    <GithubIcon size={12} /> Source
                  </a>
                ) : null}
              </div>
            </div>
            <div>
              <h4>Product</h4>
              <ul>
                <li><Link href="/compare">Compare two models</Link></li>
                <li><Link href="/runs">Runs on chain</Link></li>
                <li><Link href="/reports">Report library</Link></li>
                <li><Link href="/method">Method and limits</Link></li>
              </ul>
            </div>
            <div>
              <h4>Check it</h4>
              <ul>
                <li><a href="/api/proof">/api/proof</a></li>
                <li><a href="/api/health">/api/health</a></li>
                <li><a href="/api/models">/api/models</a></li>
                <li><a href="/llms.txt">llms.txt</a></li>
              </ul>
            </div>
            <div>
              <h4>Chain</h4>
              <ul>
                <li><Link href="/token">{BRAND.symbol}</Link></li>
                <li>
                  {registryLive() ? (
                    <a href={`${CHAIN.explorer}/address/${CONTRACTS.registry}?tab=logs`} target="_blank" rel="noreferrer">ThrevaRunRegistry</a>
                  ) : (
                    <Link href="/method#contract">ThrevaRunRegistry (not deployed yet)</Link>
                  )}
                </li>
                <li><a href={CHAIN.explorer} target="_blank" rel="noreferrer">{CHAIN.name} explorer</a></li>
              </ul>
            </div>
          </div>
          <div className="mt-10 flex flex-wrap justify-between gap-3 border-t border-[var(--line)] pt-5 text-[12px] text-[var(--faint)]">
            <span>© 2026 {BRAND.name}. Model answers can be wrong; the source check shows what the report supports. Not financial advice. Not affiliated with Robinhood.</span>
            <span>{CHAIN.name} · chain {CHAIN.id}</span>
          </div>
        </div>
      </div>
    </footer>
  );
}
