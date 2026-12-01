"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";

/*
 * Site-wide motion (referensi/recon-ui/MOTION.txt). Loops (wire dot, glow, arcs, pings) are CSS keyframes in globals.css; this
 * adds what needs the viewport:
 *   [data-reveal]  rises once in view; --delay staggers siblings
 *   [data-ink]     words (.w) run the cool colour sweep once
 *   [data-rows]    children rise in sequence      [data-pop] .pop children pop      [data-type] .type lines type
 *   [data-meter]   .meter bars fill to --k         [data-draw] SVG strokes draw
 *   .statement .w  words light up as the statement scrolls through the view (scrubbed both ways)
 * Hidden start states apply only under html.motion (set by MOTION_BOOT before paint, removed if this never runs). With reduced
 * motion nothing moves. A hidden tab shows everything at once.
 */

const SEL = "[data-reveal],[data-ink],[data-rows],[data-pop],[data-type],[data-meter],[data-draw]";

function index(el: HTMLElement) {
  el.querySelectorAll<HTMLElement>(":scope[data-rows] > *").forEach((c, i) => c.style.setProperty("--i", String(i)));
  el.querySelectorAll<HTMLElement>(".pop").forEach((c, i) => c.style.setProperty("--i", String(i)));
  el.querySelectorAll<HTMLElement>(".w").forEach((c, i) => c.style.setProperty("--i", String(i)));
  el.querySelectorAll<HTMLElement>(".type").forEach((c, i) => c.style.setProperty("--i", String(i)));
}

export function Motion() {
  const path = usePathname();

  useEffect(() => {
    (window as unknown as { __tMotion?: boolean }).__tMotion = true;
    const root = document.documentElement;
    const header = document.querySelector<HTMLElement>(".t-header");
    const onHeader = () => header?.classList.toggle("scrolled", window.scrollY > 8);
    window.addEventListener("scroll", onHeader, { passive: true });
    onHeader();
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      root.classList.remove("motion");
      document.querySelectorAll<HTMLElement>(".statement .w").forEach((w) => w.classList.add("on"));
      return () => window.removeEventListener("scroll", onHeader);
    }
    root.classList.add("motion");
    document.querySelectorAll<HTMLElement>(".hero-rise").forEach(index);

    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (!e.isIntersecting) continue;
          io.unobserve(e.target);
          e.target.classList.add("in");
        }
      },
      { rootMargin: "0px 0px -6% 0px", threshold: 0.06 },
    );
    const watched = new WeakSet<Element>();
    const observe = (scope: ParentNode) => {
      const list = [...scope.querySelectorAll<HTMLElement>(SEL)];
      if (scope instanceof HTMLElement && scope.matches(SEL)) list.push(scope);
      for (const el of list) {
        if (watched.has(el)) continue;
        watched.add(el);
        index(el);
        io.observe(el);
      }
    };
    observe(document);
    const mo = new MutationObserver((records) => {
      for (const r of records) r.addedNodes.forEach((n) => n instanceof HTMLElement && observe(n));
    });
    mo.observe(document.body, { childList: true, subtree: true });

    const statements = [...document.querySelectorAll<HTMLElement>(".statement")];
    const onScroll = () => {
      const vh = window.innerHeight || 800;
      for (const s of statements) {
        const r = s.getBoundingClientRect();
        const k = Math.min(1, Math.max(0, (vh * 0.85 - r.top) / (vh * 0.55)));
        const words = s.querySelectorAll<HTMLElement>(".w");
        const lit = Math.round(k * words.length);
        words.forEach((w, i) => w.classList.toggle("on", i < lit));
      }
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    onScroll();

    const onHide = () => {
      if (document.visibilityState !== "hidden") return;
      document.querySelectorAll<HTMLElement>(SEL).forEach((el) => el.classList.add("in"));
      document.querySelectorAll<HTMLElement>(".statement .w").forEach((w) => w.classList.add("on"));
    };
    document.addEventListener("visibilitychange", onHide);
    onHide();
    return () => {
      io.disconnect();
      mo.disconnect();
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("scroll", onHeader);
      document.removeEventListener("visibilitychange", onHide);
    };
  }, [path]);

  return null;
}
