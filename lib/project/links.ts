import type { ProjectOption } from "./types";

export const PROJECT_BASE_PATH = "/2026/fall/webdev/project";

export function projectChecklistHref(
  option: ProjectOption,
  teamKey?: string,
): string {
  const base = `${PROJECT_BASE_PATH}/${option}/checklist`;
  return teamKey ? `${base}?team=${encodeURIComponent(teamKey)}` : base;
}
