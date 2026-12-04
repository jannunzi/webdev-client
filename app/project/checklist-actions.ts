"use server";

import {
  emptyStaffReview,
  isProjectOption,
  projectChecklistFor,
  sanitizeStaffReview,
} from "@/lib/project/checklist";
import {
  saveProjectSubmission,
  toProjectSubmissionView,
  validateProjectInput,
  type ProjectInputError,
  type ProjectSubmissionDoc,
  type ProjectSubmissionInput,
} from "@/lib/project/submission";
import { projectSubmissionStore } from "@/lib/project/submissions";
import type {
  ProjectStaffReview,
  ProjectSubmissionView,
} from "@/lib/project/types";
import { resolveProjectActor } from "./checklist-auth";

export type ProjectActionResult =
  | { ok: true; persisted: boolean; submission: ProjectSubmissionView }
  | { ok: false; message: string; errors?: ProjectInputError[] };

const STAFF_ONLY_MESSAGE = "Grading the project checklist is for course staff only.";

/** The submitter's own team doc, or a team that lists their email. */
async function findTeamDoc(
  userId: string,
  emails: string[],
): Promise<ProjectSubmissionDoc | null> {
  const store = await projectSubmissionStore();
  return (
    (await store.find(userId)) ?? (await store.findByParticipantEmails(emails))
  );
}

export async function saveProjectTeamSubmission(
  input: ProjectSubmissionInput,
): Promise<ProjectActionResult> {
  if (!isProjectOption(input.option)) {
    return { ok: false, message: "Unknown project option." };
  }
  const actor = await resolveProjectActor();
  if (actor.kind === "signed_out" || actor.kind === "blocked") {
    return { ok: false, message: actor.message };
  }
  if (actor.kind === "staff") {
    return {
      ok: false,
      message:
        "Staff accounts review teams. Use View as student to try the submit form.",
    };
  }
  const checklist = projectChecklistFor(input.option);
  if (!checklist) return { ok: false, message: "Unknown project option." };

  const validated = validateProjectInput(input, {
    name: actor.identity.name,
    email: actor.identity.email,
  });
  if (!validated.ok) {
    return {
      ok: false,
      message: validated.errors.map((error) => error.message).join(" "),
      errors: validated.errors,
    };
  }
  const known = new Set(
    checklist.sections.flatMap((section) => section.items.map((item) => item.id)),
  );
  const selfChecked = [...new Set(input.selfChecked ?? [])].filter((id) =>
    known.has(id),
  );

  if (!actor.canPersist) {
    return {
      ok: true,
      persisted: false,
      submission: {
        teamKey: actor.userId,
        option: input.option,
        frontendUrl: validated.frontendUrl,
        backendUrl: validated.backendUrl,
        frontendRepoUrl: validated.frontendRepoUrl,
        backendRepoUrl: validated.backendRepoUrl,
        participants: validated.participants,
        selfChecked,
        updatedAt: new Date().toISOString(),
      },
    };
  }

  try {
    const store = await projectSubmissionStore();
    const existing = await findTeamDoc(actor.userId, actor.emails);
    // A teammate edits the team's one submission; the owner's identity stays.
    const ownerId = existing?.clerkUserId ?? actor.userId;
    const doc = await saveProjectSubmission(store, {
      clerkUserId: ownerId,
      option: input.option,
      links: validated,
      selfChecked,
      identity: ownerId === actor.userId ? actor.identity : undefined,
    });
    return {
      ok: true,
      persisted: true,
      submission: toProjectSubmissionView(doc, { includeStaffReview: false }),
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not save.";
    console.error("project submission persist failed", message);
    return { ok: false, message: "Could not save the submission. Try again." };
  }
}

/** Saves only the team's self-check. It never counts toward the grade. */
export async function saveProjectSelfCheck(input: {
  option: string;
  selfChecked: string[];
}): Promise<{ ok: true } | { ok: false; message: string }> {
  const checklist = projectChecklistFor(input.option);
  if (!checklist) return { ok: false, message: "Unknown project option." };
  const actor = await resolveProjectActor();
  if (actor.kind !== "student") {
    return { ok: false, message: "Sign in as a student to save your self-check." };
  }
  if (!actor.canPersist) return { ok: true };
  const doc = await findTeamDoc(actor.userId, actor.emails);
  if (!doc) {
    return { ok: false, message: "Submit your links first, then your self-check saves." };
  }
  const known = new Set(
    checklist.sections.flatMap((section) => section.items.map((item) => item.id)),
  );
  const store = await projectSubmissionStore();
  await store.setSelfChecked(
    doc.clerkUserId,
    [...new Set(input.selfChecked)].filter((id) => known.has(id)),
  );
  return { ok: true };
}

/**
 * Staff (instructor or TA) save the demo review: checked items, per-item
 * points and comments, an adjustment, and whether the team sees the grade.
 */
export async function saveProjectStaffReview(input: {
  teamKey: string;
  review: ProjectStaffReview;
}): Promise<
  | { ok: true; review: ProjectStaffReview }
  | { ok: false; message: string }
> {
  const actor = await resolveProjectActor();
  if (actor.kind !== "staff") {
    return { ok: false, message: STAFF_ONLY_MESSAGE };
  }
  const store = await projectSubmissionStore();
  const doc = await store.find(input.teamKey);
  if (!doc) return { ok: false, message: "That team has no submission." };
  const checklist = projectChecklistFor(doc.option);
  if (!checklist) return { ok: false, message: "Unknown project option." };

  const review: ProjectStaffReview = {
    ...sanitizeStaffReview(checklist, { ...emptyStaffReview(), ...input.review }),
    reviewedByEmail: actor.email,
    reviewedAt: new Date().toISOString(),
  };
  const saved = await store.setStaffReview(doc.clerkUserId, review);
  if (!saved) return { ok: false, message: "That team has no submission." };
  return { ok: true, review };
}
