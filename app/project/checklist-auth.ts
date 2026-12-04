import "server-only";

import { auth, currentUser } from "@clerk/nextjs/server";
import { assignmentSubmitAccess } from "@/lib/assignments/access";
import { ASSIGNMENT_STUDENT_COPY } from "@/lib/assignments/student-copy";
import { canViewStaffGrader } from "@/lib/assignments/staff";
import { isAssignmentProgressConfigured, isClerkConfigured } from "@/lib/config";
import type { ProjectSubmissionIdentity } from "@/lib/project/submission";
import {
  canvasUserIdFromMetadata,
  collectClerkEmails,
  preferredRosterEmail,
} from "@/lib/roster/emails";
import { loadClerkRosterEmails } from "@/lib/roster/load-clerk-emails";
import { lookupCanvasRoster } from "@/lib/roster/lookup";
import { isActualStaff, isImpersonatingStudent } from "@/lib/roster/staff-access";

export type ProjectActor =
  | { kind: "signed_out"; message: string }
  | { kind: "blocked"; message: string }
  | {
      kind: "student";
      userId: string;
      emails: string[];
      identity: ProjectSubmissionIdentity;
      /** False while staff use View as student: nothing is written. */
      canPersist: boolean;
      impersonating: boolean;
    }
  | { kind: "staff"; userId: string; email?: string };

function blockedMessage(code: string): string {
  switch (code) {
    case "not_on_roster":
      return ASSIGNMENT_STUDENT_COPY.notOnRoster;
    case "roster_empty":
      return ASSIGNMENT_STUDENT_COPY.rosterEmpty;
    default:
      return ASSIGNMENT_STUDENT_COPY.notConfigured;
  }
}

/**
 * Same checks as assignment URL submit: sign in, then roster match.
 * Staff (INSTRUCTOR_EMAILS / TA_EMAILS, via isActualStaff) get the review
 * view. "View as student" makes staff a read-only student.
 */
export async function resolveProjectActor(): Promise<ProjectActor> {
  const configured = isAssignmentProgressConfigured();
  // auth() throws when the Clerk middleware is not active (no keys).
  if (!isClerkConfigured()) {
    return { kind: "signed_out", message: ASSIGNMENT_STUDENT_COPY.signInToSubmit };
  }
  const { userId, sessionClaims } = await auth();
  if (!userId) {
    return { kind: "signed_out", message: ASSIGNMENT_STUDENT_COPY.signInToSubmit };
  }
  if (!configured) {
    return { kind: "blocked", message: ASSIGNMENT_STUDENT_COPY.notConfigured };
  }
  const user = await currentUser();
  const staff = await isActualStaff();
  const impersonating = await isImpersonatingStudent();
  if (canViewStaffGrader(staff, impersonating)) {
    return { kind: "staff", userId, email: collectClerkEmails(user)[0] };
  }

  const emails = await loadClerkRosterEmails({ user, sessionClaims, userId });
  const canvasUserId = canvasUserIdFromMetadata(user);
  const roster = await lookupCanvasRoster({
    emails,
    canvasUserIds: canvasUserId ? [canvasUserId] : [],
    impersonating,
  });
  const access = assignmentSubmitAccess({
    signedIn: true,
    configured,
    isActualStaff: staff,
    roster,
  });
  if (!access.ok) {
    return { kind: "blocked", message: blockedMessage(access.code) };
  }
  const matched = roster.status === "matched" ? roster.entry : undefined;
  const rosterIdentity = matched && matched.source !== "impersonation" ? matched : undefined;
  return {
    kind: "student",
    userId,
    emails,
    impersonating,
    canPersist: !impersonating,
    identity: {
      email: preferredRosterEmail(user, rosterIdentity?.email),
      rosterEmail: rosterIdentity?.email,
      name: rosterIdentity?.name ?? user?.fullName ?? undefined,
      canvasUserId: rosterIdentity?.canvasUserId ?? canvasUserIdFromMetadata(user),
      section: rosterIdentity?.section,
    },
  };
}
