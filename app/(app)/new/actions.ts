"use server";

import { DEFAULT_THEME } from "@/lib/theme";
import { redirect } from "next/navigation";
import { requireMemberUser } from "@/lib/context";
import { withUser } from "@/lib/db";
import { fail } from "@/lib/flash";
import { createHousehold, DEFAULT_TIMEZONE, STARTER_UTILITIES } from "@/lib/households";
import { householdPath } from "@/lib/paths";
import type { HouseholdMode } from "@/lib/types";

const PATH = "/new";
const MODES: HouseholdMode[] = ["single_payer", "ledger"];

/**
 * Onboarding: the user's real name, then their household and its utilities (createHousehold,
 * owner role), then the tour: the creator lands on /{slug}/welcome, whose finish and skip open
 * the overview. It asks only what has no sensible default: the look starts as DEFAULT_THEME, the
 * picked utilities with their usual emoji and no fee, and all of it changes in Settings. Unchecking
 * every utility is fine; the overview's first step then points at Settings → Utilities. Invited members are never sent there; their overview offers it in a banner.
 */
export async function createHouseholdAction(formData: FormData): Promise<void> {
  const user = await requireMemberUser(); // an operator is sent to /admin and creates nothing

  const name = String(formData.get("name") ?? "").trim();
  const householdName = String(formData.get("householdName") ?? "").trim();
  const mode = String(formData.get("mode")) as HouseholdMode;
  // The browser's zone, not something the person typed: one we don't know falls back, never refuses.
  const detected = String(formData.get("timezone") ?? "");
  const timezone = detected === "UTC" || Intl.supportedValuesOf("timeZone").includes(detected) ? detected : DEFAULT_TIMEZONE;
  const checked = new Set(formData.getAll("utilities").map(String));
  const utilities = STARTER_UTILITIES.filter((u) => checked.has(u.key)).map((u) => ({ name: u.name, emoji: u.emoji, processingFee: 0 }));

  if (!name || name.length > 80) fail(PATH, "Enter your name (up to 80 characters).");
  if (!householdName || householdName.length > 80) fail(PATH, "Name your household (up to 80 characters).");
  if (!MODES.includes(mode)) fail(PATH, "Pick how your household pays its bills.");

  await withUser(user.id, (tx) => tx`UPDATE users SET name = ${name} WHERE id = ${user.id}`);
  const household = await createHousehold({ userId: user.id, email: user.email, name: householdName, mode, theme: DEFAULT_THEME, timezone, utilities });
  redirect(householdPath(household, "/welcome"));
}
