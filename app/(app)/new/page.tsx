import type { Metadata } from "next";
import Flash from "@/app/components/Flash";
import SubmitButton from "@/app/components/SubmitButton";
import { requireMemberUser } from "@/lib/context";
import { createHouseholdAction } from "./actions";
import DetectedTimezone from "./DetectedTimezone";
import { BRAND } from "@/lib/brand";
import { DEFAULT_TIMEZONE, STARTER_UTILITIES } from "@/lib/households";

export const metadata: Metadata = { title: "Set up your household" };

const MODES = [
  {
    value: "single_payer",
    title: "One person pays",
    blurb: "One roommate pays every bill and everyone else pays them back.",
  },
  {
    value: "ledger",
    title: "Each bill has an owner",
    blurb: `Different people front different bills; ${BRAND.name} tracks who owes whom.`,
  },
] as const;

// Onboarding, in the public site's look (SiteShell): a new account has no household yet, so there
// is no theme to wear. Four questions and nothing that has a sensible default: the look, each
// utility's emoji and fee, and the time zone (the browser's) are all in Settings.
export default async function NewHouseholdPage({ searchParams }: PageProps<"/new">) {
  const user = await requireMemberUser();
  const { ok, err } = await searchParams;

  return (
    <main className="s-wrap s-account">
      <span className="s-key">Welcome to {BRAND.name}</span>
      <h1 className="s-h1">Set up your household.</h1>
      <Flash ok={ok} err={err} site />
      <form action={createHouseholdAction} className="s-form">
        <div className="s-field">
          <label className="s-label" htmlFor="name">Your name</label>
          <input className="s-input" id="name" name="name" defaultValue={user.name} maxLength={80} required autoFocus />
          <p className="s-hint">Your roommates see this. Signed in as {user.email}.</p>
        </div>

        <div className="s-field">
          <label className="s-label" htmlFor="householdName">Household name</label>
          <input className="s-input" id="householdName" name="householdName" placeholder="12 Elm Street" maxLength={80} required />
        </div>

        <fieldset className="s-field">
          <legend className="s-label">How are bills paid?</legend>
          <div className="s-choices">
            {MODES.map((m, i) => (
              <label key={m.value} className="s-choice">
                <input type="radio" name="mode" value={m.value} defaultChecked={i === 0} required />
                <span>
                  <span className="s-choice-title">{m.title}</span>
                  <span className="s-choice-blurb">{m.blurb}</span>
                </span>
              </label>
            ))}
          </div>
        </fieldset>

        <fieldset className="s-field">
          <legend className="s-label">Which bills does your house split?</legend>
          <div className="s-choices">
            {STARTER_UTILITIES.map((u) => (
              <label key={u.key} className="s-choice">
                <input type="checkbox" name="utilities" value={u.key} defaultChecked />
                <span className="s-choice-title">{u.name}</span>
              </label>
            ))}
          </div>
          <p className="s-hint">You can add others later.</p>
          <p className="s-hint s-ledger-only">
            You own these for now. Once your roommates join, reassign each one&apos;s owner in Settings → Utilities.
          </p>
        </fieldset>

        <DetectedTimezone fallback={DEFAULT_TIMEZONE} />
        <div>
          <SubmitButton className="s-btn" pendingLabel="Creating…">
            Create household
          </SubmitButton>
        </div>
      </form>
    </main>
  );
}
