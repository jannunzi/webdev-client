import { courseSectionIdFromRoster, studentDisplayName } from "../roster/sections";
import type { CanvasRosterEntry } from "../roster/types";
import { normalizeProjectEmail, type ProjectRosterPerson } from "./submission";

/** "CS4550 CRN 11464" and "CS4550" are the same section. */
export function projectSectionKey(section: string | undefined | null): string {
  const trimmed = section?.trim() ?? "";
  return courseSectionIdFromRoster(trimmed) ?? trimmed;
}

/**
 * Students a submitter can pick as teammates: same section on the course
 * roster, excluding the submitter.
 */
export function sectionClassmatesFrom(
  entries: CanvasRosterEntry[],
  actor: { email?: string; section?: string },
): ProjectRosterPerson[] {
  const key = projectSectionKey(actor.section);
  if (!key) return [];
  const actorEmail = actor.email ? normalizeProjectEmail(actor.email) : "";
  const seen = new Set<string>();
  const people: ProjectRosterPerson[] = [];
  for (const entry of entries) {
    const email = entry.email ? normalizeProjectEmail(entry.email) : "";
    if (!email || email === actorEmail || seen.has(email)) continue;
    if (projectSectionKey(entry.section) !== key) continue;
    seen.add(email);
    people.push({
      name: studentDisplayName(entry),
      email,
      ...(entry.canvasUserId ? { canvasUserId: entry.canvasUserId } : {}),
    });
  }
  return people.sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: "base" }));
}
