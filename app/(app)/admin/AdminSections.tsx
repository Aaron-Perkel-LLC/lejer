"use client";

import { useCallback, useEffect, useState } from "react";
import Flash from "@/app/components/Flash";
import ComposeForm from "./ComposeForm";
import HouseholdsList from "./HouseholdsList";
import MailLog from "./MailLog";
import Overview from "./Overview";
import PeopleList from "./PeopleList";
import VisitorsSection from "./VisitorsSection";
import {
  type Audience,
  type BudgetDto,
  type FailureDto,
  type FormAction,
  type HouseholdDto,
  type MailKindDto,
  type PersonDto,
  type Picks,
  SECTION_LABEL,
  SECTIONS,
  type Section,
  type TotalsDto,
  type VisitsDto,
  type WaitlistDto,
  type WeekDto,
} from "./types";

// The admin page's sections, one shown at a time. The list of them is the page's title: five
// words in heading type, the open one in ink. The open section lives in the
// hash (#people, #households:7 opens and flashes that row), so links from Overview, the flash
// redirects after an action and a reload all land where the operator was. Every section is in
// the page, hidden, so a plain fetch of the page (verify's http suite, a reader without
// JavaScript) still carries all of it.

interface Props {
  now: string;
  totals: TotalsDto;
  households: HouseholdDto[];
  people: PersonDto[];
  waitlist: WaitlistDto;
  today: MailKindDto[];
  failures: FailureDto[];
  weekly: WeekDto[];
  visits: VisitsDto;
  budget: BudgetDto;
  failureDays: number;
  contactEmail: string;
  flash: { ok?: string; err?: string };
  actions: { deleteHousehold: FormAction; deleteUser: FormAction; sendNote: FormAction };
}

const isSection = (v: string): v is Section => (SECTIONS as readonly string[]).includes(v);

export default function AdminSections(p: Props) {
  const [section, setSection] = useState<Section>("overview");
  const [focus, setFocus] = useState<{ section: Section; id: number; n: number } | null>(null);
  const [audience, setAudience] = useState<Audience>("everyone");
  const [picks, setPicks] = useState<Picks>({ households: [], users: [] });

  useEffect(() => {
    const read = () => {
      const [raw, arg] = window.location.hash.slice(1).split(":");
      if (!isSection(raw)) return;
      setSection(raw);
      if ((raw === "households" || raw === "people") && arg) setFocus({ section: raw, id: Number(arg), n: Date.now() });
      else setFocus(null);
    };
    read();
    window.addEventListener("hashchange", read);
    return () => window.removeEventListener("hashchange", read);
  }, []);

  const go = useCallback((s: Section) => {
    setSection(s);
    setFocus(null);
    history.replaceState(history.state, "", `#${s}`);
    window.scrollTo({ top: 0 });
  }, []);

  const pick = (kind: "households" | "users", id: number) =>
    setPicks((prev) => ({ ...prev, [kind]: prev[kind].includes(id) ? prev[kind].filter((x) => x !== id) : [...prev[kind], id] }));
  const emailHousehold = (id: number) => {
    setPicks((prev) => (prev.households.includes(id) ? prev : { ...prev, households: [...prev.households, id] }));
    setAudience("households");
    go("email");
  };
  const emailPerson = (id: number) => {
    setPicks((prev) => (prev.users.includes(id) ? prev : { ...prev, users: [...prev.users, id] }));
    setAudience("users");
    go("email");
  };

  const content: Record<Section, React.ReactNode> = {
    overview: <Overview totals={p.totals} households={p.households} failures={p.failures} weekly={p.weekly} budget={p.budget} failureDays={p.failureDays} now={p.now} />,
    visitors: <VisitorsSection visits={p.visits} households={p.households} />,
    households: <HouseholdsList households={p.households} focus={focus?.section === "households" ? focus : null} now={p.now} onEmail={emailHousehold} deleteAction={p.actions.deleteHousehold} />,
    people: <PeopleList people={p.people} focus={focus?.section === "people" ? focus : null} onEmail={emailPerson} deleteAction={p.actions.deleteUser} />,
    email: (
      <div className="s-admin-stack">
        <ComposeForm
          action={p.actions.sendNote}
          people={p.people.map((u) => ({
            id: u.id,
            name: u.name,
            email: u.email,
            households: u.seats.filter((s) => s.joined).map((s) => s.householdId),
            pending: u.seats.filter((s) => !s.joined).map((s) => s.householdId),
            operator: u.operator,
            mutedUpdates: u.mutedUpdates,
          }))}
          households={p.households.map((h) => ({ id: h.id, name: h.name, joinedCount: h.joinedCount }))}
          waitlist={p.waitlist}
          audience={audience}
          onAudience={setAudience}
          picks={picks}
          onPick={pick}
          budget={p.budget}
          contactEmail={p.contactEmail}
        />
        <MailLog today={p.today} failures={p.failures} failureDays={p.failureDays} budget={p.budget} />
      </div>
    ),
  };

  return (
    <>
      <nav className="s-admin-nav" aria-label="Admin sections">
        {SECTIONS.map((s) => (
          <button key={s} type="button" aria-current={section === s ? "true" : undefined} onClick={() => go(s)}>
            {SECTION_LABEL[s]}
          </button>
        ))}
      </nav>
      {SECTIONS.map((s) => (
        <section key={s} className="s-admin-section" aria-labelledby={`section-${s}`} hidden={section !== s}>
          <h2 className="sr-only" id={`section-${s}`}>
            {SECTION_LABEL[s]}
          </h2>
          {section === s && <Flash ok={p.flash.ok} err={p.flash.err} site />}
          {content[s]}
        </section>
      ))}
    </>
  );
}
