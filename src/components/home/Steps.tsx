"use client";

import { useEffect, useRef, useState } from "react";

const STEPS = [
  { t: "Choose a public report", d: "Pick one of five pinned public documents (sha256 listed) or paste your own text. The text is data: lines that look like instructions to a model are flagged and treated as content." },
  { t: "Write one instruction", d: "For example: summarise the supply changes and quote the source lines. Both models receive exactly the same messages." },
  { t: "Pick two models, read the estimate", d: "Input tokens are counted, then multiplied by each model's live prompt price; the maximum output is priced at its completion price. You confirm that amount before anything runs." },
  { t: "Run both at once", d: "Both calls go out together with the same limits. Each answer comes back with the usage and cost the provider reports: that is the actual cost, labelled as such." },
  { t: "Check the sources", d: "Every quoted passage and every number in each answer is looked up in the report by fixed code: exact, normalised, partial or not found. No model grades another model." },
  { t: "Keep your pick", d: "Save the model you prefer for this kind of task in your browser, or record it on Robinhood Chain with the run's hashes, so the choice can be traced and superseded with a reason later." },
];

/** Numbered list beside a panel (reference): auto-advances while visible, pauses on hover, focus and hidden tab. */
export function Steps() {
  const [on, setOn] = useState(0);
  const [hold, setHold] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let visible = false;
    const io = new IntersectionObserver((e) => (visible = Boolean(e[0]?.isIntersecting)));
    if (box.current) io.observe(box.current);
    const t = setInterval(() => {
      if (visible && !hold && document.visibilityState === "visible") setOn((v) => (v + 1) % STEPS.length);
    }, 5000);
    return () => {
      clearInterval(t);
      io.disconnect();
    };
  }, [hold]);
  return (
    <div ref={box} className="numlist" onMouseEnter={() => setHold(true)} onMouseLeave={() => setHold(false)} onFocus={() => setHold(true)} onBlur={() => setHold(false)} data-testid="steps">
      {STEPS.map((s, i) => (
        <div key={s.t} className={i === on ? "on" : ""}>
          <button type="button" className="w-full border-0 bg-transparent p-0 text-left text-[17px]" aria-expanded={i === on} onClick={() => setOn(i)}>
            <span className="no">{String(i + 1).padStart(2, "0")}</span>
            {s.t}
          </button>
          {i === on ? <p className="small slide m-0 mt-2 max-w-[460px]">{s.d}</p> : null}
        </div>
      ))}
    </div>
  );
}
