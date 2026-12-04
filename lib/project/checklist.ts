import { deliverables } from "@/app/project/data";
import { getProjectDoc } from "@/app/project/docs";
import type {
  ProjectDoc,
  ProjectDocBlock,
} from "@/app/project/types";
import type {
  ProjectChecklist,
  ProjectChecklistItem,
  ProjectChecklistSection,
  ProjectGrade,
  ProjectOption,
  ProjectStaffReview,
} from "./types";

export const PROJECT_TOTAL_POINTS = 100;

const SHORT_LIST_PARAGRAPH_MAX = 50;

const DELIVERABLES_SECTION = "Submission and deliverables";

/** Small stable hash so item ids survive reordering of the requirements doc. */
function hashText(value: string): string {
  let hash = 0x811c9dc5;
  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash.toString(36);
}

function cleanText(text: string): string {
  return text.replace(/\u00a0/g, " ").replace(/\s+/g, " ").trim();
}

/**
 * Open-ended requirements end with a few bare lines ("Logout", "No dead
 * ends") that the doc stores as paragraphs. They are requirements too.
 */
function isShortListParagraph(block: ProjectDocBlock): boolean {
  return (
    block.type === "p" &&
    block.text.length <= SHORT_LIST_PARAGRAPH_MAX &&
    !block.text.trim().endsWith(".")
  );
}

type RawItem = { section: string; text: string; depth: number };

function collectRawItems(doc: ProjectDoc): RawItem[] {
  const trail: string[] = [];
  const raw: RawItem[] = [];
  for (const block of doc.blocks) {
    if (block.type === "h") {
      trail.length = block.level - 1;
      trail[block.level - 1] = cleanText(block.text);
      continue;
    }
    const section = trail.filter(Boolean).join(" › ") || doc.title;
    if (block.type === "li") {
      raw.push({ section, text: cleanText(block.text), depth: block.depth });
    } else if (isShortListParagraph(block) && block.type === "p") {
      raw.push({ section, text: cleanText(block.text), depth: 0 });
    }
  }
  return raw;
}

function deliverableItems(): RawItem[] {
  return deliverables.items.map((text) => ({
    section: DELIVERABLES_SECTION,
    text,
    depth: 0,
  }));
}

export function buildProjectChecklist(doc: ProjectDoc): ProjectChecklist {
  const raw = [...deliverableItems(), ...collectRawItems(doc)];
  const seen = new Map<string, number>();
  const withIds = raw.map((entry, index) => {
    const next = raw[index + 1];
    const isGroup =
      next !== undefined &&
      next.section === entry.section &&
      next.depth > entry.depth;
    const base = `${doc.slug}-${hashText(`${entry.section}|${entry.text}`)}`;
    const count = (seen.get(base) ?? 0) + 1;
    seen.set(base, count);
    return {
      id: count === 1 ? base : `${base}-${count}`,
      ...entry,
      isGroup,
    };
  });
  const leafCount = withIds.filter((item) => !item.isGroup).length;
  const perItem = leafCount > 0 ? PROJECT_TOTAL_POINTS / leafCount : 0;

  const sections: ProjectChecklistSection[] = [];
  for (const entry of withIds) {
    const item: ProjectChecklistItem = {
      id: entry.id,
      section: entry.section,
      text: entry.text,
      depth: entry.depth,
      isGroup: entry.isGroup,
      points: entry.isGroup ? 0 : perItem,
    };
    const last = sections[sections.length - 1];
    if (last && last.title === entry.section) {
      last.items.push(item);
    } else {
      sections.push({
        id: `${doc.slug}-section-${sections.length + 1}`,
        title: entry.section,
        items: [item],
      });
    }
  }
  return {
    option: doc.slug,
    title: doc.title,
    sections,
    leafCount,
    totalPoints: PROJECT_TOTAL_POINTS,
  };
}

export function projectChecklistFor(option: string): ProjectChecklist | null {
  const doc = getProjectDoc(option);
  return doc ? buildProjectChecklist(doc) : null;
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
