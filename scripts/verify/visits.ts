// Visit counts (0021; ARCHITECTURE.md §4 "Visit counts"): what counts as a page, a source and a
// robot; one visitor a day whatever they open; no link between days; the purge; and what /admin
// reads. Runs on days in 2001, so it neither sees nor changes dev's real counts. The endpoint
// itself is checked over HTTP in http.ts.

import { withUser } from "@/lib/db";
import { cleanSource, visitPageOf, visitSource } from "@/lib/visit-pages";
import { VISIT_KEEP_MONTHS, isBot, loadVisits, purgeVisits, recordVisit } from "@/lib/visits";
import type { Results, Sql } from "./harness";

const UA = "Mozilla/5.0 (Macintosh) Safari/605.1.15";
const at = (day: string) => new Date(`${day}T12:00:00Z`);

export async function visits(r: Results, { owner }: { owner: Sql }) {
  r.section("visits: pages, sources and robots");
  const pages = (["/", "/how-it-works", "/about", "/privacy", "/demo", "/demo/bills", "/login"] as const).map((p) => visitPageOf(p, null));
  r.check("the public pages have keys, the demo one for all its pages", pages.join() === "home,how-it-works,about,privacy,demo,demo,login", pages);
  r.check("the code step is its own page", visitPageOf("/login", "code") === "code");
  r.check("household, account and unknown pages aren't counted", ["/oak-lane", "/oak-lane/bills", "/account", "/new", "/unsubscribe", "/admin"].every((p) => visitPageOf(p, null) === null));
  r.check("a source is the linking host without www, never our own", visitSource(null, "https://www.reddit.com/r/x?q=private", "a.test") === "reddit.com" && visitSource(null, "https://a.test/about", "a.test") === null && visitSource(null, "", "a.test") === null);
  r.check("…or the link's utm_source", visitSource("Flyer", "https://x.test/", "a.test") === "flyer");
  r.check("junk sources are dropped", [`<b>`, "a b", "x".repeat(61), "", 5, null].every((s) => cleanSource(s) === null));
  r.check("robots, scripts and no user agent aren't visitors; a browser is", [null, "", "curl/8", "Mozilla/5.0 (compatible; Googlebot/2.1)", "Mozilla/5.0 HeadlessChrome/140"].every(isBot) && !isBot(UA));

  const clean = async () => {
    await owner`DELETE FROM visits WHERE day < '2002-01-01'`;
    await owner`DELETE FROM visit_salts WHERE day < '2002-01-01'`;
  };
  await clean();
  try {
    r.section("visits: counting");
    const [d1, d2] = ["2001-03-01", "2001-03-02"];
    const one = { forwardedFor: "203.0.113.7, 10.0.0.1", userAgent: UA };
    const two = { forwardedFor: "203.0.113.8", userAgent: UA };
    await Promise.all([
      recordVisit({ ...one, page: "home", source: "reddit.com" }, at(d1)),
      recordVisit({ ...two, page: "home", source: null }, at(d1)),
    ]);
    await recordVisit({ ...one, page: "home", source: null }, at(d1));
    await recordVisit({ ...one, page: "demo", source: null }, at(d1));
    await recordVisit({ ...one, page: "code", source: null }, at(d1));
    await recordVisit({ ...one, page: "home", source: null }, at(d2));
    const rows = await owner<{ day: string; visitor: string; page: string; source: string | null; views: number }[]>`
      SELECT day::text, visitor, page, source, views FROM visits WHERE day IN (${d1}, ${d2})`;
    const first = rows.find((x) => x.day === d1 && x.source === "reddit.com");
    r.check("a second look at a page adds a view, not a row, and keeps the source", rows.length === 5 && first?.views === 2, rows);
    r.check("no address or browser is stored", !JSON.stringify(rows).includes("203.0") && !JSON.stringify(rows).includes("Mozilla"));
    r.check("the same person has a different code the next day", rows.every((x) => x.day !== d2 || x.visitor !== first?.visitor));

    r.section("visits: what /admin reads");
    const v = await withUser(null, (tx) => loadVisits(tx, at(d2)));
    const [y, t] = v.days.slice(-2);
    r.check("30 days, today last, zero-filled", v.days.length === 30 && v.days[0].visitors === 0 && v.days[0].onePage === 0 && t.day === d2, v.days[0]);
    r.check("per day: visitors, one page only, demo, asked for a code", y.visitors === 2 && y.onePage === 1 && y.demo === 1 && y.code === 1 && t.visitors === 1 && t.onePage === 1, { y, t });
    r.check("sources count a visitor once", v.sources.find((s) => s.source === "reddit.com")?.visitors === 1 && v.sources.find((s) => s.source === null)?.visitors === 2, v.sources);
    r.check("pages count visitors, not views", v.pages.find((p) => p.page === "home")?.visitors === 3 && v.since === d1, v);

    r.section("visits: the purge");
    await purgeVisits(at(d2));
    const salts = (await owner<{ day: string }[]>`SELECT day::text FROM visit_salts WHERE day < '2002-01-01'`).map((s) => s.day);
    r.check("a finished day's key is gone, today's stays, the counts stay", salts.join() === d2 && (await owner`SELECT 1 FROM visits WHERE day = ${d1}`).length === 4, salts);
    await owner`INSERT INTO visits (day, visitor, page) VALUES ('2000-01-31', 'old', 'home'), ('2000-02-05', 'kept', 'home')`;
    await purgeVisits(at(d2));
    const old = (await owner<{ visitor: string }[]>`SELECT visitor FROM visits WHERE day < '2001-01-01'`).map((x) => x.visitor);
    r.check(`counts past ${VISIT_KEEP_MONTHS} months are deleted`, old.join() === "kept", old);
  } finally {
    await clean();
  }
}
