import { getProjectDoc } from "@/app/project/docs";
import { PROJECT_RUBRICS, type RubricDef } from "./rubrics";
import type {
  ProjectChecklist,
  ProjectChecklistItem,
  ProjectChecklistSection,
  ProjectGrade,
  ProjectOption,
  ProjectStaffReview,
} from "./types";

export const PROJECT_TOTAL_POINTS = 100;

export const PROJECT_OPTIONS: ProjectOption[] = ["quizzes", "pazza", "open-ended"];

export function buildProjectChecklist(
  rubric: RubricDef,
  title: string,
): ProjectChecklist {
  const sections: ProjectChecklistSection[] = rubric.sections.map((section) => {
    const items: ProjectChecklistItem[] = section.items.map((item) => ({
      id: `${rubric.option}.${section.id}.${item.id}`,
      section: section.title,
      text: item.text,
      depth: 0,
      isGroup: false,
      points: item.points,
    }));
    return {
      id: `${rubric.option}.${section.id}`,
      title: section.title,
      cite: section.cite,
      points: items.reduce((sum, item) => sum + item.points, 0),
      items,
    };
  });
  const leafCount = sections.reduce((sum, section) => sum + section.items.length, 0);
  const totalPoints = sections.reduce((sum, section) => sum + section.points, 0);
  return { option: rubric.option, title, sections, leafCount, totalPoints };
}

export function projectChecklistFor(option: string): ProjectChecklist | null {
  const doc = getProjectDoc(option);
  if (!doc) return null;
  return buildProjectChecklist(PROJECT_RUBRICS[doc.slug], doc.title);
}

export function isProjectOption(value: string): value is ProjectOption {
  return getProjectDoc(value) !== undefined;
}

export function leafItems(checklist: ProjectChecklist): ProjectChecklistItem[] {
  return checklist.sections.flatMap((section) =>
    section.items.filter((item) => !item.isGroup),
  );
}

export function emptyStaffReview(): ProjectStaffReview {
  return {
    checked: [],
    pointOverrides: {},
    comments: {},
    adjustment: 0,
    adjustmentReason: "",
    overallComment: "",
    released: false,
  };
}

export function effectivePoints(
  item: ProjectChecklistItem,
  review: Pick<ProjectStaffReview, "pointOverrides">,
): number {
  if (item.isGroup) return 0;
  const override = review.pointOverrides[item.id];
  return typeof override === "number" && Number.isFinite(override) && override >= 0
    ? override
    : item.points;
}

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

/**
 * Final project grade. Only checked items earn points; staff may change an
 * item's points and add a signed adjustment. Never below zero.
 */
export function computeProjectGrade(
  checklist: ProjectChecklist,
  review: ProjectStaffReview,
): ProjectGrade {
  const leaves = leafItems(checklist);
  const checked = new Set(review.checked);
  let earned = 0;
  let total = 0;
  let checkedCount = 0;
  for (const item of leaves) {
    const points = effectivePoints(item, review);
    total += points;
    if (checked.has(item.id)) {
      earned += points;
      checkedCount += 1;
    }
  }
  const adjustment = Number.isFinite(review.adjustment) ? review.adjustment : 0;
  earned = Math.max(0, earned + adjustment);
  const percent = total > 0 ? (earned / total) * 100 : 0;
  return {
    earnedPoints: round2(earned),
    totalPoints: round2(total),
    percent: round2(percent),
    checkedCount,
    leafCount: leaves.length,
  };
}

/** Drop ids that are not on the checklist (an edited requirements doc). */
export function sanitizeStaffReview(
  checklist: ProjectChecklist,
  review: ProjectStaffReview,
): ProjectStaffReview {
  const known = new Set(leafItems(checklist).map((item) => item.id));
  const pointOverrides: Record<string, number> = {};
  for (const [id, value] of Object.entries(review.pointOverrides)) {
    if (known.has(id) && Number.isFinite(value) && value >= 0 && value <= 100) {
      pointOverrides[id] = round2(value);
    }
  }
  const comments: Record<string, string> = {};
  for (const [id, text] of Object.entries(review.comments)) {
    const trimmed = text.trim().slice(0, 2000);
    if (known.has(id) && trimmed) comments[id] = trimmed;
  }
  const adjustment = Number.isFinite(review.adjustment)
    ? Math.max(-100, Math.min(100, round2(review.adjustment)))
    : 0;
  return {
    ...review,
    checked: [...new Set(review.checked)].filter((id) => known.has(id)),
    pointOverrides,
    comments,
    adjustment,
    adjustmentReason: review.adjustmentReason.trim().slice(0, 500),
    overallComment: review.overallComment.trim().slice(0, 5000),
    released: Boolean(review.released),
  };
}
