import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { auth, currentUser } from "@clerk/nextjs/server";
import { isClerkConfigured } from "@/lib/config";
import { collectClerkEmails } from "./emails";
import { staffAccessFromUser, type StaffAccessStatus } from "./instructors";
import { loadClerkRosterEmails } from "./load-clerk-emails";
import { loadStaffEmailLists } from "./staff-db";
import {
  VIEW_MODE_COOKIE,
  effectiveStaffAccess,
  resolveViewMode,
  shouldImpersonateStudent,
  type ViewMode,
} from "./view-mode";

export type { StaffAccessStatus, ViewMode };

/**
 * Staff = any signed-in email on INSTRUCTOR_EMAILS, TA_EMAILS, or the private
 * `staff_emails` collection. currentUser() is often slim (one email), so when
 * that is not enough the fuller set from the session token and the Clerk
 * Backend API is checked too, the same one roster matching uses. Memoized per
 * request because many server components ask.
 */
const FULL_EMAILS_TTL_MS = 60_000;
const fullEmailsByUser = new Map<string, { at: number; emails: string[] }>();

async function fullClerkEmails(
  user: Parameters<typeof loadClerkRosterEmails>[0]["user"],
): Promise<string[]> {
  const { userId, sessionClaims } = await auth();
  const hit = userId ? fullEmailsByUser.get(userId) : undefined;
  if (hit && Date.now() - hit.at < FULL_EMAILS_TTL_MS) return hit.emails;
  const emails = await loadClerkRosterEmails({ user, sessionClaims, userId });
  if (userId) {
    if (fullEmailsByUser.size > 500) fullEmailsByUser.clear();
    fullEmailsByUser.set(userId, { at: Date.now(), emails });
  }
  return emails;
}

const resolveStaffAccess = cache(async (): Promise<StaffAccessStatus> => {
  if (!isClerkConfigured()) return "not_configured";
  const user = await currentUser();
  if (!user) return staffAccessFromUser(true, false, []);
  const lists = await loadStaffEmailLists();
  const quick = staffAccessFromUser(true, true, collectClerkEmails(user), lists);
  if (quick === "ok") return quick;
  return staffAccessFromUser(true, true, await fullClerkEmails(user), lists);
});

export async function getStaffAccess(): Promise<StaffAccessStatus> {
  return resolveStaffAccess();
}

/** Allowlist staff, ignoring “View as student”. Use for the toggle chrome. */
export async function isActualStaff(): Promise<boolean> {
  return (await getStaffAccess()) === "ok";
}

/**
 * `instructor` (default) or `student`. Non-staff users always resolve to
 * instructor — a client-set cookie cannot impersonate or elevate.
 */
export async function getViewMode(): Promise<ViewMode> {
  const store = await cookies();
  return resolveViewMode({
    cookieValue: store.get(VIEW_MODE_COOKIE)?.value,
    isActualStaff: await isActualStaff(),
  });
}

export async function getEffectiveStaffAccess(): Promise<StaffAccessStatus> {
  const access = await getStaffAccess();
  return effectiveStaffAccess(access, await getViewMode());
}

/** Staff allowlist AND instructor view. Gates People and author review. */
export async function effectiveIsStaff(): Promise<boolean> {
  return (await getEffectiveStaffAccess()) === "ok";
}

export async function isCurrentUserStaff(): Promise<boolean> {
  return effectiveIsStaff();
}

export async function isImpersonatingStudent(): Promise<boolean> {
  return shouldImpersonateStudent(await isActualStaff(), await getViewMode());
}
