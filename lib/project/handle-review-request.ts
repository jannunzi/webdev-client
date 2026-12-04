import { emptyStaffReview, isProjectOption, projectChecklistFor, sanitizeStaffReview } from "./checklist";
import { canWriteOfficialGrade, STAFF_ONLY_GRADE_MESSAGE } from "./grade-access";
import type { ProjectSubmissionStore } from "./submission";
import type { ProjectStaffReview } from "./types";

export type ReviewActor = { kind: "signed_out" | "blocked" | "student" | "staff"; email?: string };

export type ReviewRequestDeps = {
  actor: ReviewActor;
  store: ProjectSubmissionStore;
  now?: Date;
};

/**
 * POST body for the official staff review. Students who hit this endpoint
 * are rejected with 403; only staff can write the grade.
 */
export async function handleProjectReviewRequest(
  request: Request,
  deps: ReviewRequestDeps,
): Promise<Response> {
  if (request.method !== "POST") {
    return Response.json({ ok: false, error: "Method not allowed." }, { status: 405 });
  }
  const access = canWriteOfficialGrade(deps.actor.kind);
  if (!access.ok) {
    return Response.json(
      { ok: false, error: access.message, message: access.message },
      { status: access.status },
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ ok: false, error: "Expected JSON." }, { status: 400 });
  }
  if (!body || typeof body !== "object") {
    return Response.json({ ok: false, error: "Expected JSON." }, { status: 400 });
  }
  const { teamKey, review } = body as { teamKey?: unknown; review?: unknown };
  if (typeof teamKey !== "string" || !teamKey.trim()) {
    return Response.json({ ok: false, error: "A teamKey is required." }, { status: 400 });
  }
  if (!review || typeof review !== "object") {
    return Response.json({ ok: false, error: "A review is required." }, { status: 400 });
  }

  const doc = await deps.store.findByTeamId(teamKey.trim());
  if (!doc) {
    return Response.json({ ok: false, error: "That team has no submission." }, { status: 404 });
  }
  if (!isProjectOption(doc.option)) {
    return Response.json({ ok: false, error: "Unknown project option." }, { status: 400 });
  }
  const checklist = projectChecklistFor(doc.option);
  if (!checklist) {
    return Response.json({ ok: false, error: "Unknown project option." }, { status: 400 });
  }

  const now = deps.now ?? new Date();
  const savedReview: ProjectStaffReview = {
    ...sanitizeStaffReview(checklist, { ...emptyStaffReview(), ...(review as ProjectStaffReview) }),
    reviewedByEmail: deps.actor.email,
    reviewedAt: now.toISOString(),
  };
  const saved = await deps.store.setStaffReview(doc.teamId, savedReview);
  if (!saved) {
    return Response.json({ ok: false, error: "That team has no submission." }, { status: 404 });
  }
  return Response.json({ ok: true, review: savedReview });
}

export { STAFF_ONLY_GRADE_MESSAGE };
