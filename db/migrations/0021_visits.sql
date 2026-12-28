-- Visit counts for the public pages (lib/visits.ts; ARCHITECTURE.md §4 "Visit counts"). One row
-- per visitor per page per UTC day. `visitor` is a keyed hash of the address and browser; the
-- day's key lives in visit_salts and the hourly tick deletes it once the day is over, so an old
-- row can't be tied to a person or to another day's row. Global, like users and waitlist, so no
-- RLS; lejer_app gets its grants from 0001's default privileges.

CREATE TABLE visit_salts (
  day  DATE PRIMARY KEY,
  salt TEXT NOT NULL
);

CREATE TABLE visits (
  day     DATE    NOT NULL,
  visitor TEXT    NOT NULL,
  page    TEXT    NOT NULL,
  -- The site that linked here (a host name, or a link's utm_source); NULL when there was none.
  source  TEXT    NULL,
  views   INTEGER NOT NULL DEFAULT 1,
  PRIMARY KEY (day, visitor, page)
);
