"use server";

import { randomUUID } from "node:crypto";
import {
  emptyStaffReview,
  isProjectOption,
  leafItems,
  projectChecklistFor,
  sanitizeStaffReview,
} from "@/lib/project/checklist";
import { previewProjectSubmission, type ProjectPreviewResult } from "@/lib/project/preview";
import { loadSectionClassmates } from "@/lib/project/roster";
import { listCanvasRoster } from "@/lib/roster/list";
import { normalizeEmail } from "@/lib/roster/emails";
import {
  emailsOnOtherTeams,
  saveProjectSubmission,
  toProjectSubmissionView,
  validateProjectInput,
  type ProjectInputError,
  type ProjectSubmissionDoc,
  type ProjectSubmissionInput,
} from "@/lib/project/submission";
import { projectSubmissionStore } from "@/lib/project/submissions";
import type { ProjectStaffReview, ProjectSubmissionView } from "@/lib/project/types";
import { resolveProjectActor, type ProjectActor } from "./checklist-auth";

export type ProjectActionResult =
  | { ok: true; persisted: boolean; submission: ProjectSubmissionView }
  | { ok: false; message: string; errors?: ProjectInputError[] };

const STAFF_ONLY_MESSAGE = "Grading the project checklist is for course staff only.";

type StudentActor = Extract<ProjectActor, { kind: "student" }>;

/** Every address that identifies this student on a team. */
function studentEmails(actor: StudentActor): string[] {
  return [actor.identity.rosterEmail, actor.identity.email, ...actor.emails].filter(
    (email): email is string => Boolean(email),
  );
}

/** The team this student is on, if any. */
async function findStudentTeam(actor: StudentActor): Promise<ProjectSubmissionDoc | null> {
  const store = await projectSubmissionStore();
  return store.findByParticipantEmails(studentEmails(actor));
}

export async function saveProjectTeamSubmission(
  input: ProjectSubmissionInput,
): Promise<ProjectActionResult> {
  if (!isProjectOption(input.option)) {
    return { ok: false, message: "Pick a project: Quizzes, Pazza or Open-ended." };
  }
  const actor = await resolveProjectActor();
  if (actor.kind === "signed_out" || actor.kind === "blocked") {
    return { ok: false, message: actor.message };
  }
  if (actor.kind === "staff") {
    return {
      ok: false,
      message: "Staff accounts grade teams. Use View as student to try the submit form.",
    };
  }
  const checklist = projectChecklistFor(input.option);
  if (!checklist) return { ok: false, message: "Unknown project option." };
  const submitterEmail = actor.identity.rosterEmail ?? actor.identity.email;
  if (!submitterEmail) {
    return { ok: false, message: "Your account has no email on the course roster." };
  }

  try {
    const store = await projectSubmissionStore();
    const existing = await findStudentTeam(actor);
    const classmates = await loadSectionClassmates({
      email: submitterEmail,
      section: actor.identity.section,
    });
    // Members already on the team stay pickable even if the roster changed.
    const known = [
      ...classmates,
      ...(existing?.participants ?? [])
        .filter((person) => person.email)
        .map((person) => ({ name: person.name, email: person.email as string })),
    ];
    const validated = validateProjectInput(input, {
      submitter: { name: actor.identity.name ?? submitterEmail, email: submitterEmail, canvasUserId: actor.identity.canvasUserId },
      classmates: known,
      takenEmails: emailsOnOtherTeams(await store.list(), existing?.teamId),
    });
    if (!validated.ok) {
      return {
        ok: false,
        message: validated.errors.map((error) => error.message).join(" "),
        errors: validated.errors,
      };
    }
    const validIds = new Set(leafItems(checklist).map((item) => item.id));
    const selfChecked = [...new Set(input.selfChecked ?? [])].filter((id) => validIds.has(id));

    if (!actor.canPersist) {
      return {
        ok: true,
        persisted: false,
        submission: {
          teamKey: existing?.teamId ?? "preview",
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

    const doc = await saveProjectSubmission(store, {
      existing,
      newTeamId: randomUUID(),
      actorClerkUserId: actor.userId,
      actorEmail: submitterEmail,
      option: input.option,
      links: validated,
      selfChecked,
      identity: actor.identity,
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

/**
 * Staff "preview as this student". Runs the student's submit checks for the
 * chosen student (same-section classmates, 5-person cap, one team each) and
 * returns what would be saved. It never writes: it reads the roster and the
 * existing teams and calls a pure function.
 */
export async function previewProjectTeamSubmission(
  input: ProjectSubmissionInput & { asEmail: string },
): Promise<ProjectPreviewResult> {
  if (!isProjectOption(input.option)) {
    return { ok: false, message: "Pick a project: Quizzes, Pazza or Open-ended." };
  }
  const actor = await resolveProjectActor();
  if (actor.kind !== "staff") return { ok: false, message: STAFF_ONLY_MESSAGE };
  const checklist = projectChecklistFor(input.option);
  if (!checklist) return { ok: false, message: "Unknown project option." };
  try {
    const roster = await listCanvasRoster();
    const wanted = normalizeEmail(input.asEmail);
    const entry =
      roster.status === "ok"
        ? roster.entries.find((row) => row.email && normalizeEmail(row.email) === wanted)
        : undefined;
    if (!entry?.email) return { ok: false, message: "That student is not on the course roster." };
    const email = normalizeEmail(entry.email);
    const classmates = await loadSectionClassmates({ email, section: entry.section });
    const docs = await (await projectSubmissionStore()).list();
    return previewProjectSubmission({
      input,
      student: {
        name: entry.name?.trim() || email,
        email,
        canvasUserId: entry.canvasUserId,
      },
      classmates,
      docs,
      validItemIds: new Set(leafItems(checklist).map((item) => item.id)),
    });
  } catch (error) {
    console.error("project preview failed", error instanceof Error ? error.message : error);
    return { ok: false, message: "Could not run the preview. Try again." };
  }
}

/** Saves only the team's self-check. It never counts toward the grade. */
export async function saveProjectSelfCheck(input: {
  selfChecked: string[];
}): Promise<{ ok: true } | { ok: false; message: string }> {
  const actor = await resolveProjectActor();
  if (actor.kind !== "student") {
    return { ok: false, message: "Sign in as a student to save your self-check." };
  }
  if (!actor.canPersist) return { ok: true };
  const team = await findStudentTeam(actor);
  if (!team) {
    return { ok: false, message: "Submit your project first, then your self-check saves." };
  }
  const checklist = projectChecklistFor(team.option);
  if (!checklist) return { ok: false, message: "Unknown project option." };
  const validIds = new Set(leafItems(checklist).map((item) => item.id));
  const store = await projectSubmissionStore();
  await store.setSelfChecked(
    team.teamId,
    [...new Set(input.selfChecked)].filter((id) => validIds.has(id)),
  );
  return { ok: true };
}

/**
 * Staff (instructor or TA) save the demo review for a team. There is one
 * review per team, so every member gets the same grade.
 */
export async function saveProjectStaffReview(input: {
  teamKey: string;
  review: ProjectStaffReview;
}): Promise<{ ok: true; review: ProjectStaffReview } | { ok: false; message: string }> {
  const actor = await resolveProjectActor();
  if (actor.kind !== "staff") return { ok: false, message: STAFF_ONLY_MESSAGE };
  const store = await projectSubmissionStore();
  const doc = await store.findByTeamId(input.teamKey);
  if (!doc) return { ok: false, message: "That team has no submission." };
  const checklist = projectChecklistFor(doc.option);
  if (!checklist) return { ok: false, message: "Unknown project option." };

  const review: ProjectStaffReview = {
    ...sanitizeStaffReview(checklist, { ...emptyStaffReview(), ...input.review }),
    reviewedByEmail: actor.email,
    reviewedAt: new Date().toISOString(),
  };
  const saved = await store.setStaffReview(doc.teamId, review);
  if (!saved) return { ok: false, message: "That team has no submission." };
  return { ok: true, review };
}
