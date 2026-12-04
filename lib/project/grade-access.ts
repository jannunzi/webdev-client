/**
 * Official project grades are written only by a TA or the instructor.
 * Student checklist ticks are a local practice preview and are never saved.
 */

export const PRACTICE_CHECKLIST_LABEL =
  "Practice checklist — your TA fills in the official grade during your demo";

export const STAFF_ONLY_GRADE_MESSAGE =
  "Only a TA or the instructor can save the official project grade.";

export const STUDENT_RUBRIC_WRITE_FORBIDDEN =
  "Practice checklist ticks are not saved. Your TA fills in the official grade during your demo.";

export type GradeWriteActorKind = "signed_out" | "blocked" | "student" | "staff";

export type GradeWriteDecision =
  | { ok: true }
  | { ok: false; status: 401 | 403; message: string };

/** Who may persist the official staff review / grade for a team. */
export function canWriteOfficialGrade(kind: GradeWriteActorKind): GradeWriteDecision {
  if (kind === "staff") return { ok: true };
  if (kind === "signed_out") {
    return { ok: false, status: 401, message: "Sign in to continue." };
  }
  return { ok: false, status: 403, message: STAFF_ONLY_GRADE_MESSAGE };
}

/**
 * Nobody may persist student rubric ticks. Staff save an official review
 * instead. Students (and anyone else) are rejected so a client cannot
 * write checks or a grade through this path.
 */
export function canWriteRubricChecks(kind: GradeWriteActorKind): GradeWriteDecision {
  if (kind === "signed_out") {
    return { ok: false, status: 401, message: "Sign in to continue." };
  }
  return { ok: false, status: 403, message: STUDENT_RUBRIC_WRITE_FORBIDDEN };
}

/**
 * Leftover student-saved `selfChecked` values are practice data only.
 * They must never be treated as an official staff grade.
 */
export function officialReviewFromDoc<T extends { staffReview?: unknown; selfChecked?: string[] }>(
  doc: T,
): T["staffReview"] {
  return doc.staffReview;
}
