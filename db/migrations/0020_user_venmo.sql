-- 0020: Venmo pay links (the survey's top request; decided 2026-12-28). A person can save their
-- Venmo username on /account, and whoever owes them gets a link that opens Venmo with the
-- person, the amount and a note filled in. On users, not memberships: like the name, one
-- person has one. NULL is "none", and nobody sees a link. Stored without the "@"; the CHECK is
-- Venmo's own rule for a username (lib/venmo.ts parses to the same).

ALTER TABLE users ADD COLUMN venmo TEXT CHECK (venmo ~ '^[A-Za-z0-9_-]{5,30}$');
