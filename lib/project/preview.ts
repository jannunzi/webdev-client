import {
  emailsOnOtherTeams,
  normalizeProjectEmail,
  validateProjectInput,
  type ProjectInputError,
  type ProjectRosterPerson,
  type ProjectSubmissionDoc,
  type ProjectSubmissionInput,
} from "./submission";
import type { ProjectSubmissionView } from "./types";

export type ProjectPreviewResult =
  | { ok: true; persisted: false; submission: ProjectSubmissionView }
  | { ok: false; message: string; errors?: ProjectInputError[] };

/**
 * Staff "preview as this student": run the same checks the student's submit
 * runs (links, same-section classmates, 5-person cap, not on two teams) and
 * return what would be saved. It takes the existing teams as plain data and
 * has no store to write to, so it cannot persist anything.
 */
export function previewProjectSubmission(args: {
  input: ProjectSubmissionInput;
  student: ProjectRosterPerson & { section?: string };
  classmates: ProjectRosterPerson[];
  docs: ProjectSubmissionDoc[];
  validItemIds: ReadonlySet<string>;
}): ProjectPreviewResult {
  const { input, student, classmates, docs, validItemIds } = args;
  const email = normalizeProjectEmail(student.email);
  const existing =
    docs.find((doc) =>
      doc.participants.some((person) => person.email && normalizeProjectEmail(person.email) === email),
    ) ?? null;
  const known = [
    ...classmates,
    ...(existing?.participants ?? [])
      .filter((person) => person.email)
      .map((person) => ({ name: person.name, email: person.email as string })),
  ];
  const validated = validateProjectInput(input, {
    submitter: { name: student.name, email, canvasUserId: student.canvasUserId },
    classmates: known,
    takenEmails: emailsOnOtherTeams(docs, existing?.teamId),
  });
  if (!validated.ok) {
    return {
      ok: false,
      message: validated.errors.map((error) => error.message).join(" "),
      errors: validated.errors,
    };
  }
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
      selfChecked: [...new Set(input.selfChecked ?? [])].filter((id) => validItemIds.has(id)),
      updatedAt: new Date().toISOString(),
    },
  };
}
