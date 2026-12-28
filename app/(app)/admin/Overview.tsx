"use client";

import Bars from "./Bars";
import Figures from "./Figures";
import { ago, count, fmtDay, fmtWhen, num } from "./format";
import type { BudgetDto, FailureDto, HouseholdDto, Section, TotalsDto, WeekDto } from "./types";

/** Something the operator should look at, and where the page takes them for it. */
interface Attention {
  text: string;
  section: Section;
  id?: number;
}

/** How long the cron may go quiet before the page says so (it runs hourly). */
const TICK_STALE_MS = 2 * 60 * 60 * 1000;

/**
 * The first thing the operator sees: whether anything needs a look (each such line links to
 * where it can be acted on; when nothing does, one sentence says so), the four figures, and the
 * bills posted by week.
 */
export default function Overview({
  totals,
  households,
  failures,
  weekly,
  budget,
  failureDays,
  now,
}: {
  totals: TotalsDto;
  households: HouseholdDto[];
  failures: FailureDto[];
  weekly: WeekDto[];
  budget: BudgetDto;
  failureDays: number;
  now: string;
}) {
  const attention: Attention[] = [];
  for (const h of households) {
    if (h.memberCount === 0) attention.push({ text: `${h.name} has nobody left in it.`, section: "households", id: h.id });
    if (h.deletion) attention.push({ text: `${h.name}: ${h.deletion}.`, section: "households", id: h.id });
    if (h.lastTickOutcome?.startsWith("error")) attention.push({ text: `${h.name}'s last tick failed: ${h.lastTickOutcome.slice(7)}`, section: "households", id: h.id });
  }
  const ticks = households.map((h) => h.lastRunAt).filter((t): t is string => t !== null).sort();
  const lastTick = ticks.at(-1) ?? null;
  const stale = (iso: string) => new Date(now).getTime() - new Date(iso).getTime() > TICK_STALE_MS;
  if (lastTick) {
    for (const h of households) if (!h.lastRunAt && stale(h.createdAt)) attention.push({ text: `${h.name} has never been ticked.`, section: "households", id: h.id });
    if (stale(lastTick)) attention.push({ text: `The cron hasn't ticked since ${fmtWhen(lastTick)}.`, section: "households" });
  } else if (households.some((h) => stale(h.createdAt))) {
    attention.push({ text: "The cron has never ticked.", section: "households" });
  }
  if (failures.length > 0) attention.push({ text: `${count(failures.length, "send")} failed in the last ${failureDays} days.`, section: "email" });

  const weekDetail = (w: WeekDto) =>
    [count(w.bills, "bill"), w.households ? count(w.households, "new household") : "", w.users ? count(w.users, "new person", "new people") : ""].filter(Boolean).join(", ");

  return (
    <div className="s-admin-stack">
      {attention.length === 0 ? (
        <p className="s-status">
          <strong>Nothing needs you.</strong>{" "}
          {lastTick ? `The hourly run finished ${ago(lastTick, now)}, and no mail has failed in ${failureDays} days.` : `No mail has failed in ${failureDays} days.`}
        </p>
      ) : (
        <section className="s-status" aria-labelledby="attention-title">
          <h3 id="attention-title">
            <strong>{attention.length === 1 ? "One thing needs you." : `${num(attention.length)} things need you.`}</strong>
          </h3>
          <ul className="s-attn">
            {attention.map((a, i) => (
              <li key={i}>
                <a className="s-link" href={`#${a.section}${a.id ? `:${a.id}` : ""}`}>
                  {a.text}
                </a>
              </li>
            ))}
          </ul>
        </section>
      )}

      <Figures
        items={[
          { label: "Households", value: num(totals.households) },
          { label: "People", value: num(totals.users), note: totals.membershipsPending > 0 ? `${num(totals.membershipsPending)} invited` : undefined },
          { label: "Bills", value: num(totals.bills), note: `${num(totals.billsUnpaid)} unpaid` },
          { label: "Emails this month", value: num(budget.month), note: `${num(budget.today)} today` },
        ]}
      />

      <Bars
        id="weeks-title"
        title="Bills posted"
        note={`by week, last ${weekly.length} weeks`}
        bars={weekly.map((w, i) => ({
          key: w.week,
          label: fmtDay(w.week),
          value: w.bills,
          detail: `${i === weekly.length - 1 ? "This week" : `Week of ${fmtDay(w.week)}`}: ${weekDetail(w)}`,
        }))}
      />
    </div>
  );
}
