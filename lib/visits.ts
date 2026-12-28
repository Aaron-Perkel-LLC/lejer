// Visit counts for the public pages, kept in our own database (0021; ARCHITECTURE.md §4 "Visit
// counts"). No cookie and no outside service: a visitor is a hash of their address and browser
// under a random key that exists for one UTC day, so one person counts once a day and nobody can
// be followed from one day to the next. The browser reports the page (VisitBeacon), signed-out
// visitors only, which leaves out most crawlers and every prefetch. /privacy describes all of
// this: change them together.

import { createHmac, randomBytes } from "node:crypto";
import { type Tx, withUser } from "@/lib/db";
import type { VisitPage } from "@/lib/visit-pages";

/** How long the counts are kept; /privacy says 13 months. */
export const VISIT_KEEP_MONTHS = 13;
/** Rows a day before counting stops: a script posting here can't fill the database. */
export const VISIT_ROWS_PER_DAY = 20_000;
/** How far back /admin looks. */
export const VISIT_DAYS = 30;
const SOURCE_ROWS = 10;

const BOT = /bot|crawl|spider|slurp|preview|headless|lighthouse|monitor|scan|curl|wget|python|axios|node/i;
/** Browsers all say Mozilla; what doesn't, or names itself a robot, isn't a visitor. */
export const isBot = (ua: string | null): boolean => !ua || !ua.startsWith("Mozilla/") || BOT.test(ua);

const utcDay = (d: Date) => d.toISOString().slice(0, 10);

export interface Visit {
  page: VisitPage;
  source: string | null;
  /** The x-forwarded-for header, which Vercel sets itself; only hashed, never stored. */
  forwardedFor: string | null;
  userAgent: string;
}

export async function recordVisit(v: Visit, now = new Date()): Promise<void> {
  const day = utcDay(now);
  const ip = v.forwardedFor?.split(",")[0]?.trim() ?? "";
  await withUser(null, async (tx) => {
    const salt = await daySalt(tx, day);
    const visitor = createHmac("sha256", salt).update(`${ip}\n${v.userAgent}`).digest("hex").slice(0, 32);
    await tx`
      INSERT INTO visits (day, visitor, page, source)
      SELECT ${day}::date, ${visitor}::text, ${v.page}::text, ${v.source}::text
      WHERE (SELECT count(*) FROM visits WHERE day = ${day}::date) < ${VISIT_ROWS_PER_DAY}::int
      ON CONFLICT (day, visitor, page) DO UPDATE
        SET views = least(visits.views + 1, 1000), source = coalesce(visits.source, excluded.source)`;
  });
}

/** The day's key, made by its first visit. Two first visits at once settle on one row. */
async function daySalt(tx: Tx, day: string): Promise<string> {
  const read = () => tx<{ salt: string }[]>`SELECT salt FROM visit_salts WHERE day = ${day}::date`;
  const [row] = await read();
  if (row) return row.salt;
  await tx`INSERT INTO visit_salts (day, salt) VALUES (${day}::date, ${randomBytes(32).toString("hex")}) ON CONFLICT (day) DO NOTHING`;
  return (await read())[0].salt;
}

/** Drops the keys of finished days and counts past their keep. Run by the hourly tick. */
export async function purgeVisits(now = new Date()): Promise<void> {
  const day = utcDay(now);
  await withUser(null, async (tx) => {
    await tx`DELETE FROM visit_salts WHERE day < ${day}::date`;
    await tx`DELETE FROM visits WHERE day < ${day}::date - make_interval(months => ${VISIT_KEEP_MONTHS}::int)`;
  });
}

export interface VisitDay {
  /** YYYY-MM-DD, UTC. */
  day: string;
  visitors: number;
  /** Visitors who opened one page and nothing else. */
  onePage: number;
  demo: number;
  /** Visitors who asked for a sign-in code: someone new, or a member signing back in. */
  code: number;
}

export interface VisitStats {
  /** The last VISIT_DAYS days, oldest first, today last, zero-filled. */
  days: VisitDay[];
  sources: { source: string | null; visitors: number }[];
  pages: { page: string; visitors: number }[];
  /** The first day anything was counted, or null when nothing has been. */
  since: string | null;
}

/** What /admin shows. Visitors are per day: someone back on another day counts again. */
export async function loadVisits(tx: Tx, now = new Date()): Promise<VisitStats> {
  const day = utcDay(now);
  const from = utcDay(new Date(now.getTime() - (VISIT_DAYS - 1) * 86_400_000));
  const [days, sources, pages, [{ since }]] = await Promise.all([
    tx<VisitDay[]>`
      SELECT d::date AS day, count(v.visitor)::int AS visitors, count(*) FILTER (WHERE v.pages = 1)::int AS "onePage",
             count(*) FILTER (WHERE v.demo)::int AS demo, count(*) FILTER (WHERE v.code)::int AS code
      FROM generate_series(${from}::date, ${day}::date, interval '1 day') AS d
      LEFT JOIN (SELECT day, visitor, count(*) AS pages, bool_or(page = 'demo') AS demo, bool_or(page = 'code') AS code
                 FROM visits WHERE day BETWEEN ${from}::date AND ${day}::date GROUP BY day, visitor) v ON v.day = d::date
      GROUP BY d ORDER BY d`,
    tx<VisitStats["sources"]>`
      SELECT source, count(*)::int AS visitors
      FROM (SELECT max(source) AS source FROM visits WHERE day BETWEEN ${from}::date AND ${day}::date GROUP BY day, visitor) v
      GROUP BY source ORDER BY visitors DESC, source LIMIT ${SOURCE_ROWS}::int`,
    tx<VisitStats["pages"]>`
      SELECT page, count(*)::int AS visitors FROM visits
      WHERE day BETWEEN ${from}::date AND ${day}::date GROUP BY page ORDER BY visitors DESC, page`,
    tx<{ since: string | null }[]>`SELECT min(day) AS since FROM visits`,
  ]);
  return { days: [...days], sources: [...sources], pages: [...pages], since };
}
