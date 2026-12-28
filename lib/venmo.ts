import type { Tx } from "@/lib/db";
import { ActionError } from "@/lib/errors";

// Venmo pay links (0020, ARCHITECTURE.md §3 "Pay links"). A person saves their own Venmo username
// on /account; whoever owes them on a bill gets a link that opens Venmo with the person, the amount
// and a note filled in. It is only a link: nothing here talks to Venmo or learns whether anyone
// paid, so checking the share off stays the owner's job.

const USERNAME = /^[A-Za-z0-9_-]{5,30}$/; // Venmo's rule; the column's CHECK (0020) is the same

/** A typed username, "@name" or a pasted profile link → the bare username; "" → null (none). */
export function parseVenmo(raw: unknown): string | null {
  const typed = String(raw ?? "").trim();
  if (!typed) return null;
  const name = typed.replace(/^(https?:\/\/)?((www|account)\.)?venmo\.com\/(u\/)?/i, "").replace(/^@/, "").replace(/[/?#].*$/, "");
  if (!USERNAME.test(name)) throw new ActionError("That doesn't look like a Venmo username. It's 5 to 30 letters, numbers, dashes or underscores.");
  return name;
}

/** Your public Venmo page, to check a username is really you. */
export const venmoProfileUrl = (username: string) => `https://venmo.com/u/${username}`;

/**
 * Pay one share of one bill. The note names the bill and never the household: a Venmo payment
 * can be public, and a household's name is often its address. Spaces must go out as %20
 * (URLSearchParams writes "+", which Venmo shows as typed).
 */
export function venmoPayUrl(username: string, share: { typeName: string; dueDate: string; perPersonCost: number }): string {
  const [y, m, d] = share.dueDate.split("-").map(Number);
  const due = new Date(Date.UTC(y, m - 1, d)).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
  const note = `${share.typeName} bill, due ${due}`;
  return `https://venmo.com/${username}?txn=pay&amount=${share.perPersonCost.toFixed(2)}&note=${encodeURIComponent(note)}`;
}

export async function getUserVenmo(tx: Tx, userId: number): Promise<string | null> {
  const [u] = await tx<{ venmo: string | null }[]>`SELECT venmo FROM users WHERE id = ${userId}`;
  return u?.venmo ?? null;
}

export async function setUserVenmo(tx: Tx, userId: number, venmo: string | null): Promise<void> {
  await tx`UPDATE users SET venmo = ${venmo} WHERE id = ${userId}`;
}
