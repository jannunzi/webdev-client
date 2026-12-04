import { courseOfferings, termSortKey, type CourseOffering, type CourseTerm } from "../courses/offerings";
import { staffRowSectionLabel, resolveStaffSectionFilter } from "../assignments/staff";
import { isDemoRosterEmail } from "../roster/demo-students";
import { compareSectionLabels } from "../roster/sections";
import type { CanvasRosterEntry } from "../roster/types";
import { normalizeProjectEmail } from "./submission";
import type { ProjectOption } from "./types";

/**
 * Staff picker for the project checklist: Term, Section, Show, Student, the
 * same dropdowns and query parameters as the assignment grader
 * (`?section=&filter=&student=`), plus `?term=` and `?view=preview`.
 *
 * Pure and client-safe: the dropdown component imports it.
 */

/** The term the canvas_roster and project submissions belong to. */
export const PROJECT_ROSTER_TERM_ID = "2026-fall";

export type ProjectTerm = { id: string; label: string };

function termId(term: CourseTerm): string {
  return `${term.year}-${term.season.toLowerCase()}`;
}

/** Web Development terms from the course offerings, newest first. */
export function projectTerms(
  offerings: readonly CourseOffering[] = courseOfferings,
): ProjectTerm[] {
  const terms = new Map<string, CourseTerm>();
  for (const offering of offerings) {
    if (offering.courseNumber !== "CS4550" && offering.courseNumber !== "CS5610") continue;
    terms.set(termId(offering.term), offering.term);
  }
  return [...terms.entries()]
    .sort(([, a], [, b]) => termSortKey(b) - termSortKey(a))
    .map(([id, term]) => ({ id, label: `${term.season} ${term.year}` }));
}

/** An unknown or missing `?term=` is the roster term (Fall 2026). */
export function resolveProjectTerm(
  value: string | undefined | null,
  terms: readonly ProjectTerm[] = projectTerms(),
): string {
  const wanted = value?.trim().toLowerCase();
  if (wanted && terms.some((term) => term.id === wanted)) return wanted;
  return PROJECT_ROSTER_TERM_ID;
}

export const PROJECT_STAFF_FILTERS = [
  "all",
  "submitted",
  "not-submitted",
  "graded",
  "ungraded",
  "unmatched",
] as const;

export type ProjectStaffFilter = (typeof PROJECT_STAFF_FILTERS)[number];

const FILTER_LABEL: Record<ProjectStaffFilter, string> = {
  all: "All",
  submitted: "Submitted",
  "not-submitted": "Not submitted",
  graded: "Graded",
  ungraded: "Ungraded",
  unmatched: "Unmatched",
};

export function resolveProjectStaffFilter(
  value: string | undefined | null,
): ProjectStaffFilter {
  const filter = value?.trim().toLowerCase();
  if (filter === "submitted") return "submitted";
  if (filter === "not-submitted" || filter === "not_submitted") return "not-submitted";
  if (filter === "graded") return "graded";
  if (filter === "ungraded") return "ungraded";
  if (filter === "unmatched") return "unmatched";
  return "all";
}

export function projectStaffFilterLabel(filter: ProjectStaffFilter, count: number): string {
  return `${FILTER_LABEL[filter]} (${count})`;
}

/** What the grade column and the team table need about one submitted team. */
export type ProjectStaffTeam = {
  teamId: string;
  option: ProjectOption;
  section?: string;
  participants: { name: string; email?: string }[];
  /** Staff saved a review for this team. */
  graded: boolean;
  percent: number | null;
  earnedPoints: number | null;
  totalPoints: number | null;
  released: boolean;
};

export type ProjectStaffRow = {
  /** Lowercase email. The `?student=` value. */
  key: string;
  email: string;
  name: string;
  section?: string;
  /** Built-in demo student (Ada, Bob). */
  demo?: boolean;
  /** On a team but not on the course roster. */
  unmatched?: boolean;
  hasSubmission: boolean;
  graded: boolean;
  teamId?: string;
  option?: ProjectOption;
  percent: number | null;
  earnedPoints: number | null;
  totalPoints: number | null;
};

function rowFor(
  person: { name: string; email: string; section?: string; demo?: boolean; unmatched?: boolean },
  team: ProjectStaffTeam | undefined,
): ProjectStaffRow {
  return {
    key: normalizeProjectEmail(person.email),
    email: normalizeProjectEmail(person.email),
    name: person.name,
    ...(person.section?.trim() ? { section: person.section.trim() } : {}),
    ...(person.demo ? { demo: true } : {}),
    ...(person.unmatched ? { unmatched: true } : {}),
    hasSubmission: Boolean(team),
    graded: Boolean(team?.graded),
    ...(team ? { teamId: team.teamId, option: team.option } : {}),
    percent: team?.percent ?? null,
    earnedPoints: team?.earnedPoints ?? null,
    totalPoints: team?.totalPoints ?? null,
  };
}

/**
 * One row per roster student, plus one per team member who is not on the
 * roster. Members of a team share the team's grade.
 */
export function buildProjectStaffQueue(
  roster: readonly CanvasRosterEntry[],
  teams: readonly ProjectStaffTeam[],
): ProjectStaffRow[] {
  const teamByEmail = new Map<string, ProjectStaffTeam>();
  for (const team of teams) {
    for (const person of team.participants) {
      if (person.email) teamByEmail.set(normalizeProjectEmail(person.email), team);
    }
  }
  const rows = new Map<string, ProjectStaffRow>();
  for (const entry of roster) {
    const email = entry.email ? normalizeProjectEmail(entry.email) : "";
    if (!email || rows.has(email)) continue;
    rows.set(
      email,
      rowFor(
        {
          name: entry.name?.trim() || email,
          email,
          section: entry.section,
          demo: isDemoRosterEmail(email),
        },
        teamByEmail.get(email),
      ),
    );
  }
  for (const team of teams) {
    for (const person of team.participants) {
      const email = person.email ? normalizeProjectEmail(person.email) : "";
      if (!email || rows.has(email)) continue;
      rows.set(
        email,
        rowFor(
          { name: person.name || email, email, section: team.section, unmatched: true },
          team,
        ),
      );
    }
  }
  return [...rows.values()].sort((a, b) =>
    a.name.localeCompare(b.name, undefined, { sensitivity: "base" }),
  );
}

export function listProjectStaffSections(queue: readonly ProjectStaffRow[]): string[] {
  const labels = new Set<string>();
  for (const row of queue) {
    if (row.unmatched && !row.section?.trim()) continue;
    labels.add(staffRowSectionLabel(row));
  }
  return [...labels].sort(compareSectionLabels);
}

export function resolveProjectSectionFilter(
  section: string | undefined | null,
  queue: readonly ProjectStaffRow[],
): string | undefined {
  return resolveStaffSectionFilter(section, listProjectStaffSections(queue));
}

export function filterProjectQueueBySection(
  queue: readonly ProjectStaffRow[],
  section: string | undefined | null,
): ProjectStaffRow[] {
  const selected = section?.trim();
  if (!selected) return [...queue];
  return queue.filter((row) =>
    row.unmatched && !row.section?.trim() ? false : staffRowSectionLabel(row) === selected,
  );
}

export function filterProjectQueueByStatus(
  queue: readonly ProjectStaffRow[],
  filter: string | undefined | null,
): ProjectStaffRow[] {
  const selected = resolveProjectStaffFilter(filter);
  if (selected === "unmatched") return queue.filter((row) => row.unmatched);
  const roster = queue.filter((row) => !row.unmatched);
  if (selected === "all") return roster;
  if (selected === "submitted") return roster.filter((row) => row.hasSubmission);
  if (selected === "not-submitted") return roster.filter((row) => !row.hasSubmission);
  if (selected === "graded") return roster.filter((row) => row.hasSubmission && row.graded);
  return roster.filter((row) => row.hasSubmission && !row.graded);
}

/** Counts for the Show dropdown; call on the section-filtered queue. */
export function countProjectStaffFilters(
  queue: readonly ProjectStaffRow[],
): Record<ProjectStaffFilter, number> {
  const counts: Record<ProjectStaffFilter, number> = {
    all: 0,
    submitted: 0,
    "not-submitted": 0,
    graded: 0,
    ungraded: 0,
    unmatched: 0,
  };
  for (const row of queue) {
    if (row.unmatched) {
      counts.unmatched += 1;
      continue;
    }
    counts.all += 1;
    if (!row.hasSubmission) {
      counts["not-submitted"] += 1;
      continue;
    }
    counts.submitted += 1;
    if (row.graded) counts.graded += 1;
    else counts.ungraded += 1;
  }
  return counts;
}

/** Section first, then status. */
export function visibleProjectQueue(
  queue: readonly ProjectStaffRow[],
  section: string | undefined | null,
  filter: string | undefined | null,
): ProjectStaffRow[] {
  return filterProjectQueueByStatus(filterProjectQueueBySection(queue, section), filter);
}

export function findProjectStaffStudent(
  queue: readonly ProjectStaffRow[],
  key: string | undefined | null,
): ProjectStaffRow | undefined {
  const wanted = key?.trim().toLowerCase();
  if (!wanted) return undefined;
  return queue.find((row) => row.key === wanted);
}

export function adjacentProjectStudentKeys(
  queue: readonly ProjectStaffRow[],
  key: string | undefined | null,
): { previous: string | null; next: string | null; index: number } {
  if (queue.length === 0) return { previous: null, next: null, index: -1 };
  const current = findProjectStaffStudent(queue, key);
  const index = current ? queue.indexOf(current) : 0;
  return {
    previous: index > 0 ? queue[index - 1].key : null,
    next: index < queue.length - 1 ? queue[index + 1].key : null,
    index,
  };
}

/**
 * A `?student=` outside the current section or status filter widens the
 * filter so the staff member lands on that student, not on an empty page.
 */
export function resolveProjectStaffView(input: {
  queue: readonly ProjectStaffRow[];
  section?: string | null;
  filter?: string | null;
  studentKey?: string | null;
}): { section?: string; filter: ProjectStaffFilter; student?: ProjectStaffRow } {
  let section = resolveProjectSectionFilter(input.section, input.queue);
  const filter = resolveProjectStaffFilter(input.filter);
  const key = input.studentKey?.trim();
  if (!key) return { section, filter };
  const visible = findProjectStaffStudent(visibleProjectQueue(input.queue, section, filter), key);
  if (visible) return { section, filter, student: visible };
  const anywhere = findProjectStaffStudent(input.queue, key);
  if (!anywhere) return { section, filter };
  if (anywhere.unmatched) {
    return {
      section: anywhere.section?.trim() ? staffRowSectionLabel(anywhere) : undefined,
      filter: "unmatched",
      student: anywhere,
    };
  }
  const inSection = findProjectStaffStudent(filterProjectQueueBySection(input.queue, section), key);
  if (!inSection) section = staffRowSectionLabel(anywhere);
  return { section, filter: "all", student: anywhere };
}

export type ProjectStaffView = "grade" | "preview";

export function resolveProjectStaffViewMode(value: string | undefined | null): ProjectStaffView {
  return value?.trim().toLowerCase() === "preview" ? "preview" : "grade";
}

export function projectStaffHref(
  basePath: string,
  options?: {
    term?: string | null;
    section?: string | null;
    student?: string | null;
    filter?: string | null;
    view?: ProjectStaffView | null;
  },
): string {
  const params = new URLSearchParams();
  const term = options?.term?.trim();
  const section = options?.section?.trim();
  const student = options?.student?.trim();
  const filter = resolveProjectStaffFilter(options?.filter);
  if (term && term !== PROJECT_ROSTER_TERM_ID) params.set("term", term);
  if (section) params.set("section", section);
  if (filter !== "all") params.set("filter", filter);
  if (student) params.set("student", student);
  if (student && options?.view === "preview") params.set("view", "preview");
  const query = params.toString();
  return query ? `${basePath}?${query}` : basePath;
}

/** "Name · Quizzes · graded (82%)" for the Student dropdown. */
export function projectStudentOptionLabel(row: ProjectStaffRow): string {
  const optionLabel: Record<ProjectOption, string> = {
    quizzes: "Quizzes",
    pazza: "Pazza",
    "open-ended": "Open-ended",
  };
  const name = row.demo ? `${row.name} (demo)` : row.name;
  if (row.unmatched) return `${name} · unmatched`;
  if (!row.hasSubmission || !row.option) return `${name} · not submitted`;
  const status = row.graded
    ? `graded${row.percent === null ? "" : ` (${row.percent}%)`}`
    : "ungraded";
  return `${name} · ${optionLabel[row.option]} · ${status}`;
}

/** Team ids that at least one visible student belongs to. */
export function visibleTeamIds(queue: readonly ProjectStaffRow[]): Set<string> {
  const ids = new Set<string>();
  for (const row of queue) if (row.teamId) ids.add(row.teamId);
  return ids;
}
