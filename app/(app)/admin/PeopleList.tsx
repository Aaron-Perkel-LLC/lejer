"use client";

import { useEffect, useState } from "react";
import DeleteForm from "./DeleteForm";
import { fmtDate } from "./format";
import Row from "./Row";
import { useSort } from "./SortSelect";
import type { FormAction, PersonDto } from "./types";

type Key = "name" | "households" | "joined";
const SORTS = [
  { label: "Newest", key: "joined", dir: "desc" },
  { label: "Oldest", key: "joined", dir: "asc" },
  { label: "Name, A to Z", key: "name", dir: "asc" },
  { label: "Most households", key: "households", dir: "desc" },
] as const;
const value = (p: PersonDto, k: Key) => (k === "name" ? p.name : k === "households" ? p.seats.length : p.createdAt);

/** Why a person can't be emailed from here, or null. */
const unreachable = (p: PersonDto): string | null => (p.operator ? "runs the site" : p.seats.every((s) => !s.joined) ? "never signed in" : null);

/**
 * Every account, newest first, with its address and the households it sits in. A row opens to
 * its facts, Email (which ticks the person in the compose form and goes there) and the delete.
 * The operator's own row says so and can't be deleted from the page.
 */
export default function PeopleList({
  people,
  focus,
  onEmail,
  deleteAction,
}: {
  people: PersonDto[];
  focus: { id: number; n: number } | null;
  onEmail: (id: number) => void;
  deleteAction: FormAction;
}) {
  const { sorted, picker } = useSort<PersonDto, Key>(people, value, SORTS);
  const [open, setOpen] = useState<number | null>(null);

  useEffect(() => {
    if (!focus) return;
    setOpen(focus.id);
    document.querySelector(`[data-row="person-${focus.id}"]`)?.scrollIntoView({ block: "center" });
  }, [focus]);

  return (
    <>
      {picker}
      <ul className="s-rows">
        {sorted.map((p) => {
          const why = unreachable(p);
          const tag = p.operator ? "operator" : (why ?? (p.mutedUpdates ? "updates off" : null));
          return (
            <Row
              key={focus?.id === p.id ? `${p.id}:${focus.n}` : p.id}
              id={`person-${p.id}`}
              open={open === p.id}
              onToggle={() => setOpen(open === p.id ? null : p.id)}
              flash={focus?.id === p.id}
              title={
                <>
                  {p.name}
                  {tag && <span className="s-dim">{tag}</span>}
                </>
              }
              sub={p.email}
              aside={p.seats.map((s) => s.householdName).join(", ")}
            >
              <p className="s-row-facts">
                Account since {fmtDate(p.createdAt)}.{" "}
                {p.seats.length > 0 && `${p.seats.map((s) => `${s.joined ? (s.role === "admin" ? "Admin" : "Member") : "Invited"} in ${s.householdName}`).join(", ")}. `}
                {p.operator
                  ? "Runs the site, so it can't be deleted from here; take the address out of the operator list first."
                  : p.mutedUpdates
                    ? "They've turned your notes off."
                    : why
                      ? "They've never signed in, so they can't be emailed from here."
                      : ""}
              </p>
              {!p.operator && (
                <div className="s-row-actions">
                  <button type="button" className="s-btn s-btn-line s-btn-sm" onClick={() => onEmail(p.id)} disabled={why !== null || p.mutedUpdates}>
                    Email {p.name}
                  </button>
                  <DeleteForm
                    action={deleteAction}
                    id={p.id}
                    summary="Delete account…"
                    what={
                      <>
                        Removes {p.name} from every household (their unpaid shares come off the ledger; bills they fronted stay, owed to &ldquo;former
                        member&rdquo;) and deletes the account. A household they were alone in stays, empty.
                      </>
                    }
                    keyLabel="their address"
                    keyValue={p.email}
                    inputId={`delete-user-${p.id}`}
                  />
                </div>
              )}
            </Row>
          );
        })}
      </ul>
    </>
  );
}
