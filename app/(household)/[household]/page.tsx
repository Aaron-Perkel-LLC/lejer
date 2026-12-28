import Link from "next/link";
import AddBillDialog from "@/app/(household)/[household]/bills/AddBillDialog";
import PaymentCheckboxes from "@/app/(household)/[household]/bills/PaymentCheckboxes";
import ReminderButton from "@/app/(household)/[household]/bills/ReminderButton";
import WelcomeBanner from "@/app/(household)/[household]/welcome/WelcomeBanner";
import Flash from "@/app/components/Flash";
import VenmoLink from "@/app/components/VenmoLink";
import { DownloadIcon, EyeIcon } from "@/app/components/icons";
import { readOnlyReason, requireUser } from "@/lib/auth";
import { ledgerGroups } from "@/lib/bills";
import { hasFeature } from "@/lib/features";
import { fileHref } from "@/lib/files";
import { daysBetween } from "@/lib/time";
import { loadDashboard } from "@/lib/views";
import { householdPath } from "@/lib/paths";

const money = (n: number) => n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

function dayMonth(ymd: string): string {
  const [y, m, d] = ymd.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
}

/** "due Jan 2", heavier inside the household's urgent window, red once late: the row's whole status. */
function Due({ due, today, urgentDays }: { due: string; today: string; urgentDays: number }) {
  const days = daysBetween(today, due);
  if (days < 0) return <span className="font-semibold text-unpaid">{days === -1 ? "1 day late" : `${-days} days late`}</span>;
  const words = days === 0 ? "due today" : days === 1 ? "due tomorrow" : `due ${dayMonth(due)}`;
  return days <= urgentDays ? <span className="font-semibold text-ink">{words}</span> : <>{words}</>;
}

// The overview, where every household email lands. It says each thing once: the two totals (what
// you owe, what you're owed), then a row per open bill behind them, soonest due first, then the
// house ledger folded into one line. The header's slot holds "+ Add bill" for anyone who can post.
// "You owe" is each share still open and whom to pay; "Owed to you" is the bills the viewer
// fronts, with their check-offs and Remind, so an owner who was just paid back ticks it here.
// Paid history lives on Bills, the calendar feed on /account.
// Single-payer: the payer sees only what they're owed (and no ledger, which would repeat it);
// everyone else only what they owe. Ledger mode: both totals, when there's something owed back.
export default async function Dashboard({ searchParams }: PageProps<"/[household]">) {
  const ctx = await requireUser();
  const { ok, err } = await searchParams;
  const data = await loadDashboard(ctx);

  const me = ctx.membership.id;
  // The viewer's own pairs first: what you owe, then what you're owed, then everyone else's.
  const mine = (p: (typeof data.pairs)[number]) => (p.debtorId === me ? 0 : p.ownerId === me ? 1 : 2);
  // Gross rows as recorded; two people who owe each other sit together with a settling hint.
  const ledger = ledgerGroups([...data.pairs].sort((a, b) => mine(a) - mine(b)));
  const who = (id: number | null, name: string | null) => (id === me ? "you" : (name ?? "the house"));
  const owedToMe = data.pairs.filter((p) => p.ownerId === me);
  const owedToMeTotal = Math.round(owedToMe.reduce((s, p) => s + p.amount * 100, 0)) / 100;
  const singlePayer = ctx.household.mode === "single_payer";
  const iAmPayer = singlePayer && data.ownsTypes;
  const showOwe = !iAmPayer;
  const showOwed = iAmPayer || owedToMeTotal > 0;
  const frozen = !ctx.demo && readOnlyReason(ctx) !== null;
  const isAdmin = ctx.membership.role === "admin";
  // The tour is offered, never forced: a strip until they take it or dismiss it (writable only).
  const offerTour = !readOnlyReason(ctx) && hasFeature(ctx.household, "welcomeTour") && !ctx.membership.welcomedAt;
  const postable = frozen
    ? []
    : data.types.filter((t) => isAdmin || t.ownerId === me).map(({ id, name, emoji, processingFee }) => ({ id, name, emoji, processingFee }));
  const owedBills = data.open.filter((b) => b.ownerId === me && b.status === "unpaid");
  // The payer's own check-off (0017): the owner's box leads the row, and the bill stays here until it's ticked.
  const checkoff = ctx.household.featureOwnerCheckoff;
  const ownerCheck = (b: (typeof data.open)[number]) =>
    b.ownerPaid === null || b.ownerId === null ? null : { personId: b.ownerId, name: b.ownerName ?? "", paid: b.ownerPaid, isYou: b.ownerId === me };
  const oweBills = data.open.filter((b) => b.debts.some((d) => d.personId === me && !d.paid));
  const urgentDays = ctx.household.urgentReminderDays;
  const pdfLinks = (pdfPath: string | null, typeName: string) => {
    const href = pdfPath ? fileHref(pdfPath) : null;
    return (
      href && (
        <>
          <a href={href} target="_blank" className="btn-icon" title="View bill" aria-label={`View ${typeName} bill`}>
            <EyeIcon />
          </a>
          <a href={href} download className="btn-icon" title="Download bill" aria-label={`Download ${typeName} bill`}>
            <DownloadIcon />
          </a>
        </>
      )
    );
  };

  return (
    <main>
      {/* The page header: title on the left, the page's one action in the slot on its right. */}
      <header className="mb-6 flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
        <div>
          <span className="eyebrow mb-1">{ctx.household.name}</span>
          <h1 className="page-title">Hi, {ctx.user.name}</h1>
        </div>
        {postable.length > 0 && (
          <AddBillDialog types={postable} splitterCount={data.splitterCount} askBillDate={ctx.household.askBillDate} back="overview" inviteHref={isAdmin && !ctx.demo ? householdPath(ctx.household, "/household") : null} />
        )}
      </header>
      <Flash ok={ok} err={err} />
      {offerTour && <WelcomeBanner household={ctx.household} />}
      {/* A new household's first steps: nothing can be posted until it has a utility (onboarding
          offers four, all of which can be unchecked), and nothing is split until someone else
          joins, so an admin still alone is pointed at Members. */}
      {!frozen && data.types.length === 0 && (
        <div className="panel mb-8 flex flex-wrap items-center justify-between gap-x-6 gap-y-3 px-5 py-4">
          <div className="max-w-[60ch]">
            <span className="eyebrow mb-1">First step</span>
            <p className="text-sm">
              {isAdmin && !ctx.demo
                ? "Add the utilities your household splits (gas, electric, internet…). Then anyone who owns one can post its bills here."
                : "No utilities yet. Once an admin adds them in Settings, bills can be posted here."}
            </p>
          </div>
          {isAdmin && !ctx.demo && (
            <Link className="btn btn-primary" href={`${householdPath(ctx.household, "/household/settings")}#utilities`}>
              Add utilities
            </Link>
          )}
        </div>
      )}
      {!frozen && data.types.length > 0 && data.memberCount === 1 && isAdmin && !ctx.demo && (
        <div className="panel mb-8 flex flex-wrap items-center justify-between gap-x-6 gap-y-3 px-5 py-4">
          <div className="max-w-[60ch]">
            <span className="eyebrow mb-1">Next step</span>
            <p className="text-sm">Invite your roommates. Each one gets an email invitation, and new bills split between everyone in the household.</p>
          </div>
          <Link className="btn btn-primary" href={householdPath(ctx.household, "/household")}>
            Invite roommates
          </Link>
        </div>
      )}

      <div className={`panel panel-primary mb-6 grid ${showOwe && showOwed ? "grid-cols-2 divide-x divide-line-soft" : ""}`}>
        {showOwe && (
          <div className="px-5 py-4">
            <div className="text-sm">You owe</div>
            <div className="figure text-[1.7rem] font-semibold leading-tight">${money(data.owed.amount)}</div>
            {data.owed.amount === 0 && (
              <div className="mt-0.5 text-xs text-ink-muted">{ctx.membership.splitsBills ? "all settled up" : "you don't split bills here"}</div>
            )}
          </div>
        )}
        {showOwed && (
          <div className="px-5 py-4">
            <div className="text-sm">Owed to you</div>
            <div className="figure text-[1.7rem] font-semibold leading-tight">${money(owedToMeTotal)}</div>
            {owedToMeTotal === 0 && <div className="mt-0.5 text-xs text-ink-muted">everyone&apos;s paid you back</div>}
          </div>
        )}
      </div>

      {oweBills.length > 0 && (
        <section className="mb-6" aria-labelledby="you-owe">
          <h2 id="you-owe" className="mb-2 font-semibold">You owe</h2>
          <ul className="panel divide-y divide-line-soft">
            {oweBills.map((bill) => (
              <li key={bill.id} className="flex flex-wrap items-center gap-x-3 gap-y-2 px-5 py-3.5">
                {/* The basis sends the Venmo button to its own line on a phone instead of squeezing the name. */}
                <div className="min-w-0 flex-1 basis-40">
                  <div className="font-medium">
                    {bill.typeEmoji ? `${bill.typeEmoji} ` : ""}{bill.typeName}
                  </div>
                  <div className="text-sm text-ink-muted">
                    to {bill.ownerName ?? "the house"}, <Due due={bill.dueDate} today={data.today} urgentDays={urgentDays} />
                  </div>
                </div>
                <div className="figure font-semibold">${money(bill.perPersonCost)}</div>
                <div className="ml-auto flex gap-1.5 empty:hidden">
                  {pdfLinks(bill.pdfPath, bill.typeName)}
                  <VenmoLink bill={bill} />
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}

      {owedBills.length > 0 && (
        <section className="mb-6" aria-labelledby="owed-to-you">
          <h2 id="owed-to-you" className="mb-2 font-semibold">{checkoff ? "Your bills" : "Owed to you"}</h2>
          <ul className="panel divide-y divide-line-soft">
            {owedBills.map((bill) => {
              const stillOwed = bill.debts.some((d) => !d.paid);
              return (
                <li key={bill.id} className="flex flex-wrap items-center gap-x-6 gap-y-1.5 px-5 py-3.5">
                  <div className="min-w-0 flex-1">
                    <div className="font-medium">
                      {bill.typeEmoji ? `${bill.typeEmoji} ` : ""}{bill.typeName}
                    </div>
                    <div className="text-sm text-ink-muted">
                      <span className="figure">${money(bill.perPersonCost)}</span> each, <Due due={bill.dueDate} today={data.today} urgentDays={urgentDays} />
                    </div>
                    {!stillOwed && bill.ownerPaid === false && <div className="text-sm text-ink-muted">Everyone&apos;s paid you back</div>}
                  </div>
                  {/* Under the bill on a phone, beside it from sm: who has paid back, one box each. */}
                  <div className="order-last basis-full sm:order-none sm:basis-auto">
                    <PaymentCheckboxes billId={bill.id} billLabel={`${bill.typeName}, ${dayMonth(bill.billDate)}`} debts={bill.debts} owner={ownerCheck(bill)} canEdit={!frozen && !ctx.demo} />
                  </div>
                  <div className="flex gap-1.5">
                    {pdfLinks(bill.pdfPath, bill.typeName)}
                    {!frozen && stillOwed && <ReminderButton billId={bill.id} typeName={bill.typeName} />}
                  </div>
                </li>
              );
            })}
          </ul>
          {/* A bill's owner here is the viewer, so its username is theirs: offer it until it's saved. */}
          {!ctx.demo && !frozen && owedBills[0].ownerVenmo === null && (
            <p className="mt-2 text-xs text-ink-muted">
              Paid back on Venmo?{" "}
              <Link href="/account" className="underline decoration-line underline-offset-2 hover:text-ink">
                Add your username
              </Link>{" "}
              and roommates get a link with the amount filled in.
            </p>
          )}
        </section>
      )}

      {owedBills.length === 0 && oweBills.length === 0 && (
        <div className="panel mb-6 px-5 py-6 text-center text-sm text-ink-muted">
          {data.totalBills ? "Nothing open for you. Everything you owe or are owed is settled." : "No bills yet."}
        </div>
      )}

      {/* The rest of the house: folded, since the viewer's own part is already above. */}
      {!iAmPayer && ledger.length > 0 && (
        <details className="mb-6">
          <summary className="cursor-pointer py-1 text-sm font-medium">Who owes whom in the whole house</summary>
          <div className="mt-2">
            <div className="panel divide-y divide-line-soft">
              {ledger.map((g) => (
                <div key={g.rows.map((p) => `${p.debtorId}->${p.ownerId ?? `house-${p.owner}`}`).join(",")} className="px-5 py-2.5 text-sm">
                  {g.rows.map((p) => (
                    <div key={`${p.debtorId}->${p.ownerId}`} className="flex items-baseline justify-between gap-3 py-0.5">
                      <span>
                        <strong className={p.debtorId === me ? "text-unpaid" : ""}>{p.debtorId === me ? "You" : p.debtor}</strong>{" "}
                        <span className="text-ink-muted">{p.debtorId === me ? "owe" : "owes"}</span> <strong>{who(p.ownerId, p.owner)}</strong>
                      </span>
                      <span className="figure font-semibold">${money(p.amount)}</span>
                    </div>
                  ))}
                  {/* A hint, never the headline: the record stays per bill, in both directions. */}
                  {g.settle && (
                    <p className="mt-1 max-w-[60ch] text-xs text-ink-muted">
                      {g.settle === "even" ? (
                        <>Settling at once? You&apos;re even: check off each other&apos;s bills.</>
                      ) : (
                        <>
                          Settling at once? {g.settle.debtorId === me ? "You pay" : `${g.settle.debtor} pays`} {who(g.settle.ownerId, g.settle.owner)}{" "}
                          <span className="figure">${money(g.settle.amount)}</span> and{" "}
                          {g.rows.some((p) => p.debtorId === me || p.ownerId === me) ? "you both" : "they both"} check off each other&apos;s bills.
                        </>
                      )}
                    </p>
                  )}
                </div>
              ))}
            </div>
          </div>
        </details>
      )}
    </main>
  );
}
