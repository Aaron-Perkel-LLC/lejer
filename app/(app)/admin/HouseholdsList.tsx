"use client";

import { useEffect, useState } from "react";
import DeleteForm from "./DeleteForm";
import { ago, count, fmtDate, fmtWhen, modeLabel, num } from "./format";
import Row from "./Row";
import { useSort } from "./SortSelect";
import type { FormAction, HouseholdDto } from "./types";

type Key = "name" | "people" | "bills" | "created" | "activity" | "tick";
const SORTS = [
  { label: "Most recently active", key: "activity", dir: "desc" },
  { label: "Newest", key: "created", dir: "desc" },
  { label: "Oldest", key: "created", dir: "asc" },
  { label: "Name, A to Z", key: "name", dir: "asc" },
  { label: "Most people", key: "people", dir: "desc" },
  { label: "Most bills", key: "bills", dir: "desc" },
  { label: "Longest since a tick", key: "tick", dir: "asc" },
] as const;
const value = (h: HouseholdDto, k: Key) =>
  k === "name" ? h.name : k === "people" ? h.joinedCount : k === "bills" ? h.billCount : k === "created" ? h.createdAt : k === "activity" ? h.lastActivity : h.lastRunAt;

/** What's wrong with a household, in two or three words, on its row. */
function flags(h: HouseholdDto): string[] {
  const out: string[] = [];
  if (h.memberCount === 0) out.push("nobody left in it");
  if (h.deletion) out.push(h.deletion);
  if (h.lastTickOutcome?.startsWith("error")) out.push("last tick failed");
  return out;
}

/**
 * Every household, most recently active first. A row opens to its members, its facts in a few
 * sentences, Email (which ticks it in the compose form and goes there) and the delete. `focus`
 * is a row to open, scroll to and flash (a link from Overview).
 */
export default function HouseholdsList({
  households,
  focus,
  now,
  onEmail,
  deleteAction,
}: {
  households: HouseholdDto[];
  focus: { id: number; n: number } | null;
  now: string;
  onEmail: (id: number) => void;
  deleteAction: FormAction;
}) {
  const { sorted, picker } = useSort<HouseholdDto, Key>(households, value, SORTS);
  const [open, setOpen] = useState<number | null>(null);

  useEffect(() => {
    if (!focus) return;
    setOpen(focus.id);
    document.querySelector(`[data-row="household-${focus.id}"]`)?.scrollIntoView({ block: "center" });
  }, [focus]);

  if (households.length === 0) return <p className="s-prose">No households yet. The first sign-up creates one.</p>;

  return (
    <>
      {picker}
      <ul className="s-rows">
        {sorted.map((h) => {
          const pending = h.memberCount - h.joinedCount;
          const bad = flags(h);
          return (
            <Row
              key={focus?.id === h.id ? `${h.id}:${focus.n}` : h.id}
              id={`household-${h.id}`}
              open={open === h.id}
              onToggle={() => setOpen(open === h.id ? null : h.id)}
              flash={focus?.id === h.id}
              title={h.name}
              sub={
                <>
                  {count(h.joinedCount, "person", "people")}
                  {pending > 0 && `, ${num(pending)} invited`}, {count(h.billCount, "bill")}
                  {bad.length > 0 && <span className="s-flag">{bad.join(", ")}</span>}
                </>
              }
              aside={`active ${ago(h.lastActivity, now)}`}
            >
              {h.members.length > 0 && (
                <ul className="s-members" aria-label={`Members of ${h.name}`}>
                  {h.members.map((m) => (
                    <li key={m.userId}>
                      <span className="s-member-name">
                        {m.name}
                        {(m.role === "admin" || !m.joined) && <span className="s-dim">{m.joined ? "admin" : "invited"}</span>}
                      </span>
                      <span className="s-dim">{m.email}</span>
                    </li>
                  ))}
                </ul>
              )}
              <p className="s-row-facts">
                Started {fmtDate(h.createdAt)} at <span className="s-row-slug">/{h.slug}</span>, {modeLabel(h.mode)}, {h.theme} theme. Reminders are {h.remindersEnabled ? "on" : "off"}
                {h.lastSentAt ? `; the last batch was ${count(h.lastSentCount, "email")} on ${fmtWhen(h.lastSentAt)}` : "; none sent yet"}.{" "}
                {h.lastRunAt ? `Last tick ${ago(h.lastRunAt, now)}${h.lastTickOutcome ? ` (${h.lastTickOutcome})` : ""}.` : "Never ticked."}
              </p>
              <div className="s-row-actions">
                <button type="button" className="s-btn s-btn-line s-btn-sm" onClick={() => onEmail(h.id)} disabled={h.joinedCount === 0} title={h.joinedCount === 0 ? "Nobody here has signed in" : undefined}>
                  Email {h.joinedCount === 1 ? "them" : "everyone here"}
                </button>
                <DeleteForm
                  action={deleteAction}
                  id={h.id}
                  summary="Delete household…"
                  what={<>Deletes {h.name} right now: every bill, file and membership, with no email to anyone. The people keep their accounts.</>}
                  keyLabel="its slug"
                  keyValue={h.slug}
                  inputId={`delete-household-${h.id}`}
                />
              </div>
            </Row>
          );
        })}
      </ul>
    </>
  );
}
