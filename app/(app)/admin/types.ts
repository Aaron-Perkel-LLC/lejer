// What the admin sections render, as plain data the client components can take: dates as ISO
// strings, the server's "now" alongside so relative times agree between the server render and
// the browser. page.tsx builds these from lib/admin.ts's AdminView.

export const SECTIONS = ["overview", "visitors", "households", "people", "email"] as const;
export type Section = (typeof SECTIONS)[number];
export const SECTION_LABEL: Record<Section, string> = { overview: "Overview", visitors: "Visitors", households: "Households", people: "People", email: "Email" };

export interface MemberDto {
  userId: number;
  name: string;
  email: string;
  role: "admin" | "member";
  joined: boolean;
}

export interface HouseholdDto {
  id: number;
  name: string;
  slug: string;
  mode: string;
  theme: string;
  createdAt: string;
  lastActivity: string;
  memberCount: number;
  joinedCount: number;
  billCount: number;
  remindersEnabled: boolean;
  /** "deleting on Oct 25, 2026" / "deletion requested Oct 18, 2026", or null. */
  deletion: string | null;
  lastRunAt: string | null;
  lastTickOutcome: string | null;
  lastSentAt: string | null;
  lastSentCount: number;
  members: MemberDto[];
}

export interface SeatDto {
  householdId: number;
  householdName: string;
  slug: string;
  role: "admin" | "member";
  joined: boolean;
}

export interface PersonDto {
  id: number;
  name: string;
  email: string;
  createdAt: string;
  operator: boolean;
  mutedUpdates: boolean;
  seats: SeatDto[];
}

/** The coming-soon page's list as counts: how many still wait for a note, how many have had it. */
export interface WaitlistDto {
  waiting: number;
  told: number;
}

export interface MailKindDto {
  kind: string;
  sent: number;
  failed: number;
}

export interface FailureDto {
  sentAt: string;
  kind: string;
  householdName: string | null;
}

export interface WeekDto {
  week: string;
  households: number;
  users: number;
  bills: number;
}

/** lib/visits.ts's VisitStats, the pages with the names shown. */
export interface VisitsDto {
  days: { day: string; visitors: number; onePage: number; demo: number; code: number }[];
  sources: { source: string | null; visitors: number }[];
  pages: { label: string; visitors: number }[];
  since: string | null;
}

export interface BudgetDto {
  today: number;
  month: number;
  dailyCeiling: number;
  monthQuota: number;
}

export interface TotalsDto {
  households: number;
  users: number;
  membershipsJoined: number;
  membershipsPending: number;
  bills: number;
  billsUnpaid: number;
  householdsDeleting: number;
}

export type Audience = "everyone" | "households" | "users" | "waitlist";

export interface Picks {
  households: number[];
  users: number[];
}

export type FormAction = (formData: FormData) => Promise<void>;
