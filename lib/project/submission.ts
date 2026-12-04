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

export type ProjectSubmissionDoc = ProjectSubmissionIdentity & {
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
  staffReview?: ProjectStaffReview;
};

export type ProjectSubmissionStore = {
  find(clerkUserId: string): Promise<ProjectSubmissionDoc | null>;
  /** A team doc that lists one of these emails as a participant. */
  findByParticipantEmails(
    emails: string[],
  ): Promise<ProjectSubmissionDoc | null>;
  upsert(doc: ProjectSubmissionDoc): Promise<void>;
  /** Writes only the staff review. Never touches URLs or the submit time. */
  setStaffReview(
    clerkUserId: string,
    review: ProjectStaffReview,
  ): Promise<boolean>;
  /** Writes only the team's self-check. */
  setSelfChecked(clerkUserId: string, selfChecked: string[]): Promise<boolean>;
  list(): Promise<ProjectSubmissionDoc[]>;
};

export type ProjectSubmissionInput = {
  option: ProjectOption;
  frontendUrl: string;
  backendUrl: string;
  frontendRepoUrl: string;
  backendRepoUrl: string;
  /** Other team members, one per line: "Name <email>", "Name, email" or an email. */
  participantsText: string;
  selfChecked?: string[];
};

export type ProjectInputError = { field: string; message: string };

const EMAIL_PATTERN = /^[^\s@<>,]+@[^\s@<>,]+\.[^\s@<>,]+$/;

export function normalizeProjectEmail(email: string): string {
  return email.trim().toLowerCase();
}

/** Accepts "Name <email>", "Name, email", "Name - email", "email" or "Name". */
export function parseParticipants(text: string): {
  participants: ProjectParticipant[];
  errors: string[];
} {
  const participants: ProjectParticipant[] = [];
  const errors: string[] = [];
  for (const rawLine of text.split(/\r?\n|;/)) {
    const line = rawLine.trim();
    if (!line) continue;
    const bracket = /^(.*?)<\s*([^>]+?)\s*>\s*$/.exec(line);
    let name = "";
    let email = "";
    if (bracket) {
      name = bracket[1].replace(/[,\-–]\s*$/, "").trim();
      email = bracket[2];
    } else {
      const parts = line.split(/\s*[,\t|]\s*|\s+[-–]\s+/).filter(Boolean);
      const emailPart = parts.find((part) => EMAIL_PATTERN.test(part));
      if (emailPart) {
        email = emailPart;
        name = parts.filter((part) => part !== emailPart).join(" ").trim();
      } else {
        name = line;
      }
    }
    if (email && !EMAIL_PATTERN.test(email)) {
      errors.push(`"${line}" does not have a valid email address.`);
      continue;
    }
    if (!name && !email) continue;
    participants.push({
      name: name || email,
      ...(email ? { email: normalizeProjectEmail(email) } : {}),
    });
  }
  return { participants, errors };
}

export function formatParticipants(participants: ProjectParticipant[]): string {
  return participants
    .map((person) =>
      person.email ? `${person.name} <${person.email}>` : person.name,
    )
    .join("\n");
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

function normalizedUrl(url: URL): string {
  return url.toString().replace(/\/$/, "");
}

/**
 * Validates the four links and the participants. The submitter is always
 * the first participant, added from their account when not typed in.
 */
export function validateProjectInput(
  input: ProjectSubmissionInput,
  submitter: { name?: string; email?: string },
): ValidatedProjectInput {
  const errors: ProjectInputError[] = [];
  const urls: Record<string, string> = {};

  const fields: Array<{
    key: "frontendUrl" | "backendUrl" | "frontendRepoUrl" | "backendRepoUrl";
    label: string;
    github: boolean;
  }> = [
    { key: "frontendUrl", label: "Frontend deployed URL", github: false },
    { key: "backendUrl", label: "Backend deployed URL", github: false },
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
      errors.push({
        field: field.key,
        message: `${field.label} must be a full http(s) URL.`,
      });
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

  const parsedPeople = parseParticipants(input.participantsText);
  for (const message of parsedPeople.errors) {
    errors.push({ field: "participants", message });
  }
  const participants = [...parsedPeople.participants];
  const submitterEmail = submitter.email
    ? normalizeProjectEmail(submitter.email)
    : undefined;
  const alreadyListed = participants.some(
    (person) => submitterEmail && person.email === submitterEmail,
  );
  if (!alreadyListed && (submitter.name || submitterEmail)) {
    participants.unshift({
      name: submitter.name || submitterEmail || "Submitter",
      ...(submitterEmail ? { email: submitterEmail } : {}),
    });
  }
  const seen = new Set<string>();
  const unique = participants.filter((person) => {
    const key = person.email ?? person.name.toLowerCase();
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
  if (unique.length === 0) {
    errors.push({ field: "participants", message: "List at least one team member." });
  }
  if (unique.length > MAX_TEAM_MEMBERS) {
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
    participants: unique,
  };
}

/**
 * Save the team's links, participants and self-check. A resubmit keeps the
 * staff review and the first submit time.
 */
export async function saveProjectSubmission(
  store: ProjectSubmissionStore,
  input: {
    clerkUserId: string;
    option: ProjectOption;
    links: Extract<ValidatedProjectInput, { ok: true }>;
    selfChecked: string[];
    identity?: ProjectSubmissionIdentity;
    now?: Date;
  },
): Promise<ProjectSubmissionDoc> {
  const now = input.now ?? new Date();
  const existing = await store.find(input.clerkUserId);
  const doc: ProjectSubmissionDoc = {
    ...existing,
    ...input.identity,
    clerkUserId: input.clerkUserId,
    option: input.option,
    frontendUrl: input.links.frontendUrl,
    backendUrl: input.links.backendUrl,
    frontendRepoUrl: input.links.frontendRepoUrl,
    backendRepoUrl: input.links.backendRepoUrl,
    participants: input.links.participants,
    selfChecked: input.selfChecked,
    createdAt: existing?.createdAt ?? now,
    updatedAt: now,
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
    teamKey: doc.clerkUserId,
    option: doc.option,
    frontendUrl: doc.frontendUrl,
    backendUrl: doc.backendUrl,
    frontendRepoUrl: doc.frontendRepoUrl,
    backendRepoUrl: doc.backendRepoUrl,
    participants: doc.participants,
    selfChecked: doc.selfChecked,
    submitterName: doc.name,
    submitterEmail: doc.email ?? doc.rosterEmail,
    section: doc.section,
    updatedAt: iso(doc.updatedAt),
    ...(options.includeStaffReview && review
      ? { staffReview: review }
      : {}),
  };
}

/** A student sees the staff grade only after staff release it. */
export function studentVisibleReview(
  review: ProjectStaffReview | undefined,
): ProjectStaffReview | undefined {
  return review?.released ? review : undefined;
}
