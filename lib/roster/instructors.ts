import { emailMatchKeys, normalizeEmail, parseRosterEmailsEnv } from "./emails";
import type { StaffEmailLists } from "./staff-list";

/** Jose’s instructor Gmail. Used when `INSTRUCTOR_EMAILS` is unset or empty. */
export const DEFAULT_INSTRUCTOR_EMAIL = "jannunzi@gmail.com";

export function instructorEmailsFromEnv(
  value: string | undefined = process.env.INSTRUCTOR_EMAILS,
): string[] {
  const parsed = parseRosterEmailsEnv(value);
  return parsed.length > 0 ? parsed : [DEFAULT_INSTRUCTOR_EMAIL];
}

/** Empty when `TA_EMAILS` is unset. TAs are never inferred. */
export function taEmailsFromEnv(
  value: string | undefined = process.env.TA_EMAILS,
): string[] {
  return parseRosterEmailsEnv(value);
}

/**
 * Case-insensitive, and Northeastern aliases (northeastern.edu, husky.neu.edu,
 * neu.edu) and +tags count as the same mailbox, like the roster lookup.
 */
function anyEmailOnAllowlist(emails: string[], allowlist: string[]): boolean {
  const allowed = new Set<string>();
  for (const entry of allowlist) {
    for (const key of emailMatchKeys(entry)) allowed.add(key);
  }
  return emails.some((email) =>
    emailMatchKeys(normalizeEmail(email)).some((key) => allowed.has(key)),
  );
}

/**
 * True when any address is on `INSTRUCTOR_EMAILS`.
 * Privilege is env allowlist only — not Clerk roles, not canvas_roster.
 */
export function isInstructor(
  emails: string[],
  allowlist: string[] = instructorEmailsFromEnv(),
): boolean {
  return anyEmailOnAllowlist(emails, allowlist);
}

export function isTa(
  emails: string[],
  allowlist: string[] = taEmailsFromEnv(),
): boolean {
  return anyEmailOnAllowlist(emails, allowlist);
}

/** Instructor or TA. Use this to gate `/people` and author-review banks. */
export function isStaff(
  emails: string[],
  instructorAllowlist: string[] = instructorEmailsFromEnv(),
  taAllowlist: string[] = taEmailsFromEnv(),
): boolean {
  return isInstructor(emails, instructorAllowlist) || isTa(emails, taAllowlist);
}

export type StaffAccessStatus =
  | "not_configured"
  | "signed_out"
  | "forbidden"
  | "ok";

/**
 * Staff gate for `/people` and `/quizzes` author review (not `/quizzes/take`).
 * Signed-in users with no allowlisted email are forbidden, even with empty emails.
 */
export function staffAccessFromUser(
  clerkConfigured: boolean,
  signedIn: boolean,
  emails: string[],
  /** Private DB allowlist (`staff_emails`), merged with the env lists. */
  extra?: StaffEmailLists,
): StaffAccessStatus {
  if (!clerkConfigured) return "not_configured";
  if (!signedIn) return "signed_out";
  const staff = extra
    ? isStaff(
        emails,
        [...instructorEmailsFromEnv(), ...extra.instructors],
        [...taEmailsFromEnv(), ...extra.tas],
      )
    : isStaff(emails);
  if (!staff) return "forbidden";
  return "ok";
}
