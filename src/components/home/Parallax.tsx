"use client";

import { useEffect } from "react";

/* Writes the scroll offset into --py on [data-parallax] elements (rAF-throttled); CSS turns it into depth. Off with reduced motion. */
export function Parallax() {
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let raf = 0;
    const els = [...document.querySelectorAll<HTMLElement>("[data-parallax]")];
    const run = () => {
      raf = 0;
      const vh = window.innerHeight;
      for (const el of els) {
        const r = el.getBoundingClientRect();
        if (r.bottom < -200 || r.top > vh + 200) continue;
        const k = Number(el.dataset.parallax || "0.15");
        el.style.setProperty("--py", String(Math.round((vh / 2 - (r.top + r.height / 2)) * k * -1)));
      }
    };
    const on = () => {
      if (!raf) raf = requestAnimationFrame(run);
    };
    window.addEventListener("scroll", on, { passive: true });
    window.addEventListener("resize", on);
    run();
    return () => {
      window.removeEventListener("scroll", on);
      window.removeEventListener("resize", on);
      cancelAnimationFrame(raf);
    };
  }, []);
  return null;
}
