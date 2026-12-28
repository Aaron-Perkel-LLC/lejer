// The pages whose visits are counted (lib/visits.ts) and how a browser reports one
// (app/components/VisitBeacon.tsx). Plain module: the browser imports it.

import { DEMO_SLUG, householdSlugOf } from "@/lib/paths";

export const VISIT_PATH = "/api/visit";

/** Counted pages, by the key stored in visits.page, with the name /admin shows. */
export const VISIT_PAGES = {
  home: "Home",
  "how-it-works": "How it works",
  about: "About",
  privacy: "Privacy",
  demo: "Demo",
  login: "Sign in",
  code: "Asked for a sign-in code",
} as const;
export type VisitPage = keyof typeof VISIT_PAGES;

export const isVisitPage = (v: unknown): v is VisitPage => typeof v === "string" && Object.hasOwn(VISIT_PAGES, v);

/** The key for a URL, or null for a page that isn't counted. The demo is one page however far someone goes in. */
export function visitPageOf(pathname: string, step: string | null): VisitPage | null {
  if (pathname === "/") return "home";
  if (householdSlugOf(pathname) === DEMO_SLUG) return "demo";
  if (pathname === "/login") return step === "code" ? "code" : "login";
  const key = pathname.slice(1);
  return key === "how-it-works" || key === "about" || key === "privacy" ? key : null;
}

/** Where a visit came from: a link's utm_source, else the linking site's host, else null (typed in, or our own page). */
export function visitSource(utm: string | null, referrer: string, ownHost: string): string | null {
  if (utm) return cleanSource(utm);
  try {
    const host = new URL(referrer).hostname;
    return host === ownHost ? null : cleanSource(host);
  } catch {
    return null;
  }
}

/** A short host-like word or nothing: the value comes from the visitor's side, so it is never trusted. */
export function cleanSource(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const s = raw.trim().toLowerCase().replace(/^www\./, "");
  return /^[a-z0-9][a-z0-9._-]{0,59}$/.test(s) ? s : null;
}
