"use client";

import { count, fmtWhen, kindLabel, num } from "./format";
import type { BudgetDto, FailureDto, MailKindDto } from "./types";

/** The Email section's record: today's sends and the month's in two sentences, then the week's failures, if any. */
export default function MailLog({ today, failures, failureDays, budget }: { today: MailKindDto[]; failures: FailureDto[]; failureDays: number; budget: BudgetDto }) {
  const sent = today.reduce((n, k) => n + k.sent, 0);
  const failed = today.reduce((n, k) => n + k.failed, 0);
  const kinds = today
    .filter((k) => k.sent > 0)
    .sort((a, b) => b.sent - a.sent)
    .map((k) => `${kindLabel(k.kind).toLowerCase()} ${num(k.sent)}`)
    .join(", ");
  return (
    <section aria-labelledby="mail-title">
      <h3 className="s-h3" id="mail-title">
        Sent so far
      </h3>
      <p className="s-prose">
        {sent + failed === 0 ? "Nothing today (UTC)" : `${num(sent)} today${kinds ? ` (${kinds})` : ""}${failed ? `, ${num(failed)} failed` : ""}`}. {num(budget.month)} of the plan&apos;s {num(budget.monthQuota)} this month.
        {failures.length === 0 && ` None failed in ${failureDays} days.`}
      </p>
      {failures.length > 0 && (
        <>
          <p className="s-flag s-failed-title">
            {count(failures.length, "send")} failed in the last {failureDays} days
          </p>
          <ul className="s-failed">
            {failures.map((f, i) => (
              <li key={i}>
                {kindLabel(f.kind)} for {f.householdName ?? "an account"} <span className="s-dim">{fmtWhen(f.sentAt)}</span>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}
