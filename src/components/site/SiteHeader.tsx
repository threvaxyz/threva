"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { BRAND } from "@/config/brand";
import { NAV } from "@/config/nav";
import { Mark } from "@/components/site/Mark";
import { LiveState } from "@/components/site/LiveState";
import { CloseIcon, MenuIcon } from "@/components/site/Icons";
import { NavWallet } from "@/components/wallet/WalletButton";

export function SiteHeader() {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  return (
    <>
      <div className="t-bar">
        <LiveState />
        <Link className="pill" href="/method#limits">
          How the limits work ›
        </Link>
      </div>
      <header className="t-header">
        <div className="in">
          <Link href="/" className="t-logo" aria-label={`${BRAND.name} home`}>
            <Mark size={26} />
            <span>{BRAND.name.toLowerCase()}</span>
          </Link>
          <nav className="t-nav" aria-label="Main">
            {NAV.map((n) => (
              <Link key={n.href} href={n.href} aria-current={path === n.href || path.startsWith(`${n.href}/`) ? "page" : undefined}>
                {n.label}
              </Link>
            ))}
          </nav>
          <div className="right">
            <NavWallet label="Connect" />
            <button type="button" className="t-burger" aria-label={open ? "Close menu" : "Open menu"} aria-expanded={open} onClick={() => setOpen((v) => !v)} data-testid="burger">
              {open ? <CloseIcon size={16} /> : <MenuIcon size={16} />}
            </button>
          </div>
        </div>
        {open ? (
          <nav className="t-drawer" aria-label="Menu">
            {NAV.map((n) => (
              <Link key={n.href} href={n.href} onClick={() => setOpen(false)}>
                {n.label}
              </Link>
            ))}
          </nav>
        ) : null}
      </header>
    </>
  );
}
