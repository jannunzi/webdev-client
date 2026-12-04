import "server-only";

import { listCanvasRoster } from "../roster/list";
import { sectionClassmatesFrom } from "./classmates";
import type { ProjectRosterPerson } from "./submission";

/** Same-section classmates from canvas_roster (the roster used for sign-in). */
export async function loadSectionClassmates(actor: {
  email?: string;
  section?: string;
}): Promise<ProjectRosterPerson[]> {
  const roster = await listCanvasRoster();
  if (roster.status !== "ok") return [];
  return sectionClassmatesFrom(roster.entries, actor);
}
