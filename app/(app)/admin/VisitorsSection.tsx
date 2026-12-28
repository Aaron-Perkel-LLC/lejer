"use client";

import Bars from "./Bars";
import Figures from "./Figures";
import { count, fmtDate, fmtDay, num } from "./format";
import type { HouseholdDto, VisitsDto } from "./types";

const WEEK = 7;
const percent = (n: number, of: number) => (of === 0 ? undefined : `${Math.round((n / of) * 100)}%`);

/**
 * Whether anyone comes, and how far they get (lib/visits.ts): the last seven days as four
 * figures, visitors by day, then where they came from and which pages they opened.
 */
export default function VisitorsSection({ visits, households }: { visits: VisitsDto; households: HouseholdDto[] }) {
  if (!visits.since) return <p className="s-prose">No visits counted yet. Counting starts with the first signed-out visitor.</p>;
  const started = (day: string) => households.filter((h) => h.createdAt.slice(0, 10) === day).length;
  const days = visits.days.map((d) => ({ ...d, started: started(d.day) }));
  const sum = (key: "visitors" | "onePage" | "demo" | "code" | "started") =>
    days
      .slice(-WEEK)
      .filter((d) => d.day >= visits.since!)
      .reduce((n, d) => n + d[key], 0);
  const week = { visitors: sum("visitors"), onePage: sum("onePage"), demo: sum("demo"), code: sum("code"), started: sum("started") };
  const detail = (d: (typeof days)[number]) =>
    d.day < visits.since!
      ? "not counting yet"
      : [
          count(d.visitors, "visitor"),
          d.onePage ? `${num(d.onePage)} left after one page` : "",
          d.demo ? `${num(d.demo)} opened the demo` : "",
          d.code ? `${num(d.code)} asked for a code` : "",
          d.started ? `${count(d.started, "household")} started` : "",
        ]
          .filter(Boolean)
          .join(", ");

  return (
    <div className="s-admin-stack">
      <Figures
        items={[
          { label: "Visitors, 7 days", value: num(week.visitors) },
          { label: "Left after one page", value: num(week.onePage), note: percent(week.onePage, week.visitors) },
          { label: "Opened the demo", value: num(week.demo), note: percent(week.demo, week.visitors) },
          { label: "Asked for a code", value: num(week.code), note: week.started ? `${count(week.started, "household")} started` : undefined },
        ]}
      />
      <Bars
        id="visit-days-title"
        title="Visitors"
        note={`by day, counting since ${fmtDate(visits.since)}`}
        every={7}
        bars={days.map((d, i) => ({ key: d.day, label: fmtDay(d.day), value: d.visitors, detail: `${i === days.length - 1 ? "Today" : fmtDay(d.day)}: ${detail(d)}` }))}
      />
      <div className="s-admin-pair">
        <Shares id="visit-sources" title="Where they came from" rows={visits.sources.map((s) => ({ label: s.source ?? "Typed in, or no link given", n: s.visitors }))} />
        <Shares id="visit-pages" title="Pages they opened" rows={visits.pages.map((p) => ({ label: p.label, n: p.visitors }))} />
      </div>
      <p className="s-dim">
        Signed-out people only, over {visits.days.length} days (UTC). Someone back on another day counts again, and asking for a code includes members signing back in.
      </p>
    </div>
  );
}

/** Labels with a count, each on a bar as long as its share of the largest. */
function Shares({ id, title, rows }: { id: string; title: string; rows: { label: string; n: number }[] }) {
  const max = Math.max(1, ...rows.map((r) => r.n));
  return (
    <section aria-labelledby={id}>
      <h3 className="s-h3" id={id}>
        {title}
      </h3>
      <ul className="s-shares">
        {rows.map((r) => (
          <li key={r.label} style={{ backgroundSize: `${(r.n / max) * 100}% 100%` }}>
            <span>{r.label}</span>
            <strong>{num(r.n)}</strong>
          </li>
        ))}
      </ul>
    </section>
  );
}
