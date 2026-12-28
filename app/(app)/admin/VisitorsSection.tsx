"use client";

import { fmtDate, fmtDay, num } from "./format";
import type { HouseholdDto, VisitsDto } from "./types";

const WEEK = 7;
const percent = (n: number, of: number) => (of === 0 ? "" : ` ${Math.round((n / of) * 100)}%`);

/**
 * Whether anyone comes, and how far they get (lib/visits.ts): the last seven days as four
 * figures, each day in the table, then where visitors came from and which pages they opened.
 */
export default function VisitorsSection({ visits, households }: { visits: VisitsDto; households: HouseholdDto[] }) {
  if (!visits.since) return <p className="s-prose">No visits counted yet. Counting starts with the first signed-out visitor.</p>;
  const started = (day: string) => households.filter((h) => h.createdAt.slice(0, 10) === day).length;
  const rows = visits.days.filter((d) => d.day >= visits.since!).map((d) => ({ ...d, started: started(d.day) }));
  const sum = (key: "visitors" | "onePage" | "demo" | "code" | "started") => rows.slice(-WEEK).reduce((n, d) => n + d[key], 0);
  const week = { visitors: sum("visitors"), onePage: sum("onePage"), demo: sum("demo"), code: sum("code"), started: sum("started") };
  const today = visits.days.at(-1)?.day;

  return (
    <div className="s-admin-stack">
      <dl className="s-stats">
        <div>
          <dt>Visitors, 7 days</dt>
          <dd>{num(week.visitors)}</dd>
        </div>
        <div>
          <dt>Left after one page</dt>
          <dd>
            {num(week.onePage)}
            <small>{percent(week.onePage, week.visitors)}</small>
          </dd>
        </div>
        <div>
          <dt>Opened the demo</dt>
          <dd>
            {num(week.demo)}
            <small>{percent(week.demo, week.visitors)}</small>
          </dd>
        </div>
        <div>
          <dt>Households started</dt>
          <dd>{num(week.started)}</dd>
        </div>
      </dl>

      <section aria-labelledby="visit-days-title">
        <div className="s-admin-section-head">
          <h3 className="s-h3" id="visit-days-title">
            By day
          </h3>
          <span className="s-hint">UTC, counting since {fmtDate(visits.since)}</span>
        </div>
        <table className="s-table s-table-tight">
          <thead>
            <tr>
              <th scope="col">Day</th>
              <th scope="col" className="s-num">Visitors</th>
              <th scope="col" className="s-num s-col-wide">One page</th>
              <th scope="col" className="s-num">Demo</th>
              <th scope="col" className="s-num">Asked for a code</th>
              <th scope="col" className="s-num s-col-wide">Households started</th>
            </tr>
          </thead>
          <tbody>
            {[...rows].reverse().map((d) => (
              <tr key={d.day}>
                <td className="s-nowrap">{d.day === today ? "Today" : fmtDay(d.day)}</td>
                <td className="s-num">{num(d.visitors)}</td>
                <td className="s-num s-col-wide">{d.onePage ? num(d.onePage) : ""}</td>
                <td className="s-num">{d.demo ? num(d.demo) : ""}</td>
                <td className="s-num">{d.code ? num(d.code) : ""}</td>
                <td className="s-num s-col-wide">{d.started ? num(d.started) : ""}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="s-hint">Someone who comes back on another day counts again. Asking for a code includes members signing back in.</p>
      </section>

      <Counts id="visit-sources" title="Where they came from" days={visits.days.length} rows={visits.sources.map((s) => ({ label: s.source ?? "Typed in, or no link given", n: s.visitors }))} />
      <Counts id="visit-pages" title="Pages they opened" days={visits.days.length} rows={visits.pages.map((p) => ({ label: p.label, n: p.visitors }))} />
    </div>
  );
}

function Counts({ id, title, days, rows }: { id: string; title: string; days: number; rows: { label: string; n: number }[] }) {
  return (
    <section aria-labelledby={id}>
      <div className="s-admin-section-head">
        <h3 className="s-h3" id={id}>
          {title}
        </h3>
        <span className="s-hint">visitors, last {days} days</span>
      </div>
      <table className="s-table s-table-tight">
        <tbody>
          {rows.map((r) => (
            <tr key={r.label}>
              <td>{r.label}</td>
              <td className="s-num">{num(r.n)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}
