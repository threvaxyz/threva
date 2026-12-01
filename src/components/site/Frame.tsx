/* The reference's frame: dashed verticals at the content edges, dotted bands between sections with a lane-coloured dot at each edge. */

export function Framed({ children, className = "", id }: { children: React.ReactNode; className?: string; id?: string }) {
  return (
    <section className={`frame ${className}`} id={id}>
      <div className="lines" aria-hidden="true" />
      <div className="inner">{children}</div>
    </section>
  );
}

export function Band() {
  return (
    <div className="band-wrap" aria-hidden="true">
      <div className="band" />
      <div className="dots" />
    </div>
  );
}

/** Words for the ink sweep: each word is its own span. Words wrapped in [a]…[/a] or [b]…[/b] end in that lane's colour. */
export function Ink({ text, as: Tag = "h2", className = "h2" }: { text: string; as?: "h1" | "h2" | "h3"; className?: string }) {
  const parts = text.split(/(\[a\].*?\[\/a\]|\[b\].*?\[\/b\])/).filter(Boolean);
  const words: { w: string; lane: "a" | "b" | null }[] = [];
  for (const p of parts) {
    const m = p.match(/^\[(a|b)\](.*)\[\/\1\]$/);
    const lane = m ? (m[1] as "a" | "b") : null;
    for (const w of (m ? m[2] : p).split(/\s+/).filter(Boolean)) words.push({ w, lane });
  }
  return (
    <Tag className={className} data-ink="">
      {words.map((x, i) => (
        <span key={i}>
          <span className="w" style={x.lane ? ({ "--final": `var(--${x.lane})`, color: `var(--${x.lane})` } as React.CSSProperties) : undefined}>
            {x.w}
          </span>{" "}
        </span>
      ))}
    </Tag>
  );
}

export function Kicker({ children }: { children: React.ReactNode }) {
  return <span className="kicker">{children}</span>;
}

export function PageHead({ kicker, title, lead, children }: { kicker: string; title: string; lead?: React.ReactNode; children?: React.ReactNode }) {
  return (
    <Framed className="sec-tight">
      <div className="grid gap-4 pt-6" data-reveal="">
        <Kicker>{kicker}</Kicker>
        <h1 className="h1" style={{ fontSize: "clamp(32px, 4.4vw, 50px)" }}>
          {title}
        </h1>
        {lead ? <p className="lead max-w-[720px]">{lead}</p> : null}
        {children}
      </div>
    </Framed>
  );
}
