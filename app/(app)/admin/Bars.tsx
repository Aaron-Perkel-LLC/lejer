"use client";

import { useState } from "react";
import { num } from "./format";

export interface Bar {
  key: string;
  /** Under the column: a short date. */
  label: string;
  value: number;
  /** The column in words, shown while it is pointed at and read out by a screen reader. */
  detail: string;
}

/**
 * One count over time, as columns: bills by week, visitors by day. No axis and no grid; each
 * column that isn't empty carries its own figure. The last one is hatched, since its week or
 * day isn't over. Pointing at a column (or tabbing to it) puts its detail in the line at the title's right.
 */
export default function Bars({ id, title, note, bars, every = 1 }: { id: string; title: string; note: string; bars: Bar[]; every?: number }) {
  const [at, setAt] = useState<number | null>(null);
  const max = Math.max(1, ...bars.map((b) => b.value));
  const last = bars.length - 1;
  return (
    <section aria-labelledby={id}>
      <div className="s-admin-head">
        <h3 className="s-h3" id={id}>
          {title}
        </h3>
        <p className="s-dim">{at === null ? note : bars[at].detail}</p>
      </div>
      <ol className={`s-bars${every > 1 ? " s-bars-many" : ""}`} onMouseLeave={() => setAt(null)}>
        {bars.map((b, i) => (
          <li key={b.key} tabIndex={0} aria-label={b.detail} onMouseEnter={() => setAt(i)} onFocus={() => setAt(i)} onBlur={() => setAt(null)}>
            <span className="s-bars-plot" aria-hidden="true">
              <span className="s-bars-fill" style={{ height: `${(b.value / max) * 100}%` }}>
                {b.value > 0 && <span className="s-bars-value">{num(b.value)}</span>}
              </span>
            </span>
            <span className="s-bars-label" aria-hidden="true">
              {(last - i) % every === 0 ? b.label : ""}
            </span>
          </li>
        ))}
      </ol>
    </section>
  );
}
