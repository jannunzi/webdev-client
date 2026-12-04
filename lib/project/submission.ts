import type {
  ProjectOption,
  ProjectParticipant,
  ProjectStaffReview,
  ProjectSubmissionView,
} from "./types";

export const PROJECT_SUBMISSIONS_COLLECTION = "project_submissions";
export const MAX_TEAM_MEMBERS = 5;

export type ProjectSubmissionIdentity = {
  email?: string;
  rosterEmail?: string;
  name?: string;
  canvasUserId?: string;
  section?: string;
};

/**
 * One document per team. `teamId` is the key; `clerkUserId` and the
 * identity fields record who first submitted. Every listed participant sees
 * and edits the same document, and staff grade it once for the whole team.
 */
export type ProjectSubmissionDoc = ProjectSubmissionIdentity & {
  teamId: string;
  clerkUserId: string;
  option: ProjectOption;
  frontendUrl: string;
  backendUrl: string;
  frontendRepoUrl: string;
  backendRepoUrl: string;
  participants: ProjectParticipant[];
  selfChecked: string[];
  createdAt: Date;
  updatedAt: Date;
  updatedByEmail?: string;
  staffReview?: ProjectStaffReview;
};

export type ProjectSubmissionStore = {
  findByTeamId(teamId: string): Promise<ProjectSubmissionDoc | null>;
  /** The team that lists one of these emails as a participant. */
  findByParticipantEmails(emails: string[]): Promise<ProjectSubmissionDoc | null>;
  /** Insert or replace by teamId. */
  upsert(doc: ProjectSubmissionDoc): Promise<void>;
  /** Writes only the official staff review. Never touches URLs or the submit time. */
  setStaffReview(teamId: string, review: ProjectStaffReview): Promise<boolean>;
  /**
   * Legacy student self-check field. New writes are rejected in the API;
   * kept so leftover practice ticks can be read without treating them as a grade.
   */
  setSelfChecked(teamId: string, selfChecked: string[]): Promise<boolean>;
  list(): Promise<ProjectSubmissionDoc[]>;
};

export type ProjectSubmissionInput = {
  option: ProjectOption;
  frontendUrl: string;
  backendUrl: string;
  frontendRepoUrl: string;
  backendRepoUrl: string;
  /** Classmates picked from the same section, by roster email. */
  participantEmails: string[];
  /** Ignored. Practice ticks are local only and are never persisted. */
  selfChecked?: string[];
};

export type ProjectInputError = { field: string; message: string };

export type ProjectRosterPerson = {
  name: string;
  email: string;
  canvasUserId?: string;
};

export function normalizeProjectEmail(email: string): string {
  return email.trim().toLowerCase();
}

function parseHttpUrl(value: string): URL | null {
  try {
    const url = new URL(value.trim());
    return url.protocol === "https:" || url.protocol === "http:" ? url : null;
  } catch {
    return null;
  }
}

function isGithubRepoUrl(url: URL): boolean {
  if (url.hostname !== "github.com" && url.hostname !== "www.github.com") {
    return false;
  }
  return url.pathname.split("/").filter(Boolean).length >= 2;
}

function normalizedUrl(url: URL): string {
  return url.toString().replace(/\/$/, "");
}

export type ValidatedProjectInput =
  | {
      ok: true;
      frontendUrl: string;
      backendUrl: string;
      frontendRepoUrl: string;
      backendRepoUrl: string;
      participants: ProjectParticipant[];
    }
  | { ok: false; errors: ProjectInputError[] };

/** Every participant email already on a team other than `exceptTeamId`. */
export function emailsOnOtherTeams(
  docs: ProjectSubmissionDoc[],
  exceptTeamId?: string,
): Set<string> {
  const taken = new Set<string>();
  for (const doc of docs) {
    if (doc.teamId === exceptTeamId) continue;
    for (const person of doc.participants) {
      if (person.email) taken.add(normalizeProjectEmail(person.email));
    }
  }
  return taken;
}

/**
 * Validates the four links and the team. The person submitting is always
 * on the team. Everyone else must be a classmate in the same section who is
 * not already on another team. Teams have at most five members.
 */
export function validateProjectInput(
  input: ProjectSubmissionInput,
  context: {
    submitter: ProjectRosterPerson | null;
    classmates: ProjectRosterPerson[];
    takenEmails: Set<string>;
  },
): ValidatedProjectInput {
  const errors: ProjectInputError[] = [];
  const urls: Record<string, string> = {};
  const fields: Array<{
    key: "frontendUrl" | "backendUrl" | "frontendRepoUrl" | "backendRepoUrl";
    label: string;
    github: boolean;
  }> = [
    { key: "frontendUrl", label: "Frontend live demo URL", github: false },
    { key: "backendUrl", label: "Backend live URL", github: false },
    { key: "frontendRepoUrl", label: "Frontend GitHub repository URL", github: true },
    { key: "backendRepoUrl", label: "Backend GitHub repository URL", github: true },
  ];
  for (const field of fields) {
    const raw = input[field.key].trim();
    if (!raw) {
      errors.push({ field: field.key, message: `${field.label} is required.` });
      continue;
    }
    const parsed = parseHttpUrl(raw);
    if (!parsed) {
      errors.push({ field: field.key, message: `${field.label} must be a full http(s) URL.` });
      continue;
    }
    if (field.github && !isGithubRepoUrl(parsed)) {
      errors.push({
        field: field.key,
        message: `${field.label} must look like https://github.com/owner/repo.`,
      });
      continue;
    }
    urls[field.key] = normalizedUrl(parsed);
  }

  const byEmail = new Map(
    context.classmates.map((person) => [normalizeProjectEmail(person.email), person]),
  );
  const participants: ProjectParticipant[] = [];
  const seen = new Set<string>();
  function add(person: ProjectRosterPerson) {
    const email = normalizeProjectEmail(person.email);
    if (seen.has(email)) return;
    seen.add(email);
    participants.push({
      name: person.name || email,
      email,
      ...(person.canvasUserId ? { canvasUserId: person.canvasUserId } : {}),
    });
  }
  if (context.submitter) {
    const email = normalizeProjectEmail(context.submitter.email);
    if (context.takenEmails.has(email)) {
      errors.push({ field: "participants", message: "You are already on another team." });
    }
    add(context.submitter);
  }
  for (const raw of input.participantEmails) {
    const email = normalizeProjectEmail(raw);
    if (!email || seen.has(email)) continue;
    const person = byEmail.get(email);
    if (!person) {
      errors.push({
        field: "participants",
        message: `${raw} is not a student in your section.`,
      });
      continue;
    }
    if (context.takenEmails.has(email)) {
      errors.push({
        field: "participants",
        message: `${person.name} is already on another team.`,
      });
      continue;
    }
    add(person);
  }
  if (participants.length === 0) {
    errors.push({ field: "participants", message: "Add at least one team member." });
  }
  if (participants.length > MAX_TEAM_MEMBERS) {
    errors.push({
      field: "participants",
      message: `Teams have at most ${MAX_TEAM_MEMBERS} members.`,
    });
  }
  if (errors.length > 0) return { ok: false, errors };
  return {
    ok: true,
    frontendUrl: urls.frontendUrl,
    backendUrl: urls.backendUrl,
    frontendRepoUrl: urls.frontendRepoUrl,
    backendRepoUrl: urls.backendRepoUrl,
    participants,
  };
}

/**
 * Save the team's links and members. Updating an existing team keeps its
 * id, first submitter, first submit time, leftover self-checks and the
 * official staff review. Student rubric ticks are never written here.
 */
export async function saveProjectSubmission(
  store: ProjectSubmissionStore,
  input: {
    existing: ProjectSubmissionDoc | null;
    newTeamId: string;
    actorClerkUserId: string;
    actorEmail?: string;
    option: ProjectOption;
    links: Extract<ValidatedProjectInput, { ok: true }>;
    identity?: ProjectSubmissionIdentity;
    now?: Date;
  },
): Promise<ProjectSubmissionDoc> {
  const now = input.now ?? new Date();
  const existing = input.existing;
  const doc: ProjectSubmissionDoc = {
    ...(existing ?? input.identity ?? {}),
    teamId: existing?.teamId ?? input.newTeamId,
    clerkUserId: existing?.clerkUserId ?? input.actorClerkUserId,
    option: input.option,
    frontendUrl: input.links.frontendUrl,
    backendUrl: input.links.backendUrl,
    frontendRepoUrl: input.links.frontendRepoUrl,
    backendRepoUrl: input.links.backendRepoUrl,
    participants: input.links.participants,
    selfChecked: existing?.selfChecked ?? [],
    createdAt: existing?.createdAt ?? now,
    updatedAt: now,
    ...(input.actorEmail ? { updatedByEmail: input.actorEmail } : {}),
  };
  await store.upsert(doc);
  return doc;
}

function iso(value: Date | string): string {
  return value instanceof Date ? value.toISOString() : new Date(value).toISOString();
}

export function toProjectSubmissionView(
  doc: ProjectSubmissionDoc,
  options: { includeStaffReview: boolean },
): ProjectSubmissionView {
  const review = doc.staffReview;
  return {
    teamKey: doc.teamId,
    option: doc.option,
    frontendUrl: doc.frontendUrl,
    backendUrl: doc.backendUrl,
    frontendRepoUrl: doc.frontendRepoUrl,
    backendRepoUrl: doc.backendRepoUrl,
    participants: doc.participants,
    // Leftover student ticks stay in the database but are not a grade and
    // are not sent to the client as a pre-filled practice checklist.
    selfChecked: [],
    submitterName: doc.name,
    submitterEmail: doc.email ?? doc.rosterEmail,
    section: doc.section,
    updatedAt: iso(doc.updatedAt),
    ...(options.includeStaffReview && review ? { staffReview: review } : {}),
  };
}

/** A student sees the staff grade only after staff release it. */
export function studentVisibleReview(
  review: ProjectStaffReview | undefined,
): ProjectStaffReview | undefined {
  return review?.released ? review : undefined;
}

/** Docs saved before teamId existed are keyed by the submitter's account. */
export function withTeamId(
  doc: Omit<ProjectSubmissionDoc, "teamId"> & { teamId?: string },
): ProjectSubmissionDoc {
  return { ...doc, teamId: doc.teamId ?? doc.clerkUserId };
}
