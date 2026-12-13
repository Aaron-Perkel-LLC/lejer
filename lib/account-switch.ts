import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";
import { BRAND } from "@/lib/brand";
import { withUser } from "@/lib/db";
import { getUserById } from "@/lib/households";
import { SESSION_COOKIE, cookieOptions, createSessionToken, getSession, secretKey } from "@/lib/session";
import { isSuperadmin } from "@/lib/superadmin";
import type { User } from "@/lib/types";

// One-click switching between an operator account and one other account (ARCHITECTURE.md §4
// "Switching to the operator account"). An operator account is operator-only, so whoever runs
// the site has two: their household one and the operator one. Signing in to one while signed
// in to the other keeps the earlier session in OTHER_SESSION_COOKIE, and "Switch to …" swaps the
// two cookies without a code. Only a pair with an operator in it is kept: anyone else signing in
// as another address replaces the session as before. The cookie carries { uid, email } (the
// email labels the menu item without a query), signed with the session key under its own
// audience, so it is never accepted as a session and a session is never accepted as one.

export const OTHER_SESSION_COOKIE = BRAND.cookies.otherSession;
const AUDIENCE = "other-session";

export interface OtherAccount {
  uid: number;
  email: string;
}

async function createOtherToken(account: OtherAccount): Promise<string> {
  return new SignJWT({ uid: account.uid, email: account.email })
    .setProtectedHeader({ alg: "HS256" })
    .setAudience(AUDIENCE)
    .setIssuedAt()
    .setExpirationTime("30d")
    .sign(secretKey());
}

async function readOtherToken(token: string | undefined): Promise<OtherAccount | null> {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, secretKey(), { audience: AUDIENCE });
    const { uid, email } = payload;
    if (!Number.isInteger(uid) || typeof email !== "string") return null;
    return { uid: uid as number, email };
  } catch {
    return null;
  }
}

/** Switching is only between an operator account and one other. */
function isOperatorPair(a: Pick<User, "email">, b: Pick<User, "email">): boolean {
  return isSuperadmin(a) !== isSuperadmin(b);
}

/** The account "Switch to …" offers the signed-in user, or null. No query: the cookie names it. */
export async function getOtherAccount(user: User | null): Promise<OtherAccount | null> {
  if (!user) return null;
  const other = await readOtherToken((await cookies()).get(OTHER_SESSION_COOKIE)?.value);
  if (!other || other.uid === user.id || !isOperatorPair(user, other)) return null;
  return other;
}

/**
 * Called by submitCode just before it starts `user`'s session (server actions only). If the
 * request was signed in as someone else and the two make an operator pair, that account is kept
 * as the other one; any other sign-in as a new address drops a kept account.
 */
export async function rememberPreviousAccount(user: User): Promise<void> {
  const jar = await cookies();
  const previous = await getSession();
  if (previous?.uid === user.id) return; // signing in again as the same account keeps the pair
  const prevUser = previous ? await withUser(previous.uid, (tx) => getUserById(tx, previous.uid)) : null;
  if (prevUser && isOperatorPair(user, prevUser)) {
    jar.set(OTHER_SESSION_COOKIE, await createOtherToken({ uid: prevUser.id, email: prevUser.email }), cookieOptions());
  } else if (!prevUser) {
    // Signed out (or a dead session): keep a kept account only if it still pairs with this one.
    const kept = await readOtherToken(jar.get(OTHER_SESSION_COOKIE)?.value);
    if (kept && (kept.uid === user.id || !isOperatorPair(user, kept))) jar.delete(OTHER_SESSION_COOKIE);
  } else {
    jar.delete(OTHER_SESSION_COOKIE);
  }
}

/**
 * Swap the session and the other account. Returns the user switched to, or null when there is
 * nothing valid to switch to (the caller sends them to sign in). Both tokens are issued fresh,
 * so switching keeps both alive.
 */
export async function swapAccounts(): Promise<User | null> {
  const jar = await cookies();
  const current = await getSession();
  const other = await readOtherToken(jar.get(OTHER_SESSION_COOKIE)?.value);
  if (!current || !other || other.uid === current.uid) return null;
  const [me, them] = await Promise.all([
    withUser(current.uid, (tx) => getUserById(tx, current.uid)),
    withUser(other.uid, (tx) => getUserById(tx, other.uid)),
  ]);
  if (!me || !them || !isOperatorPair(me, them)) {
    jar.delete(OTHER_SESSION_COOKIE);
    return null;
  }
  jar.set(SESSION_COOKIE, await createSessionToken(them.id), cookieOptions());
  jar.set(OTHER_SESSION_COOKIE, await createOtherToken({ uid: me.id, email: me.email }), cookieOptions());
  return them;
}
