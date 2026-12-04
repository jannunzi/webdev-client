import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { emptyStaffReview } from "./checklist.ts";
import { STAFF_ONLY_GRADE_MESSAGE } from "./grade-access.ts";
import { handleProjectReviewRequest } from "./handle-review-request.ts";
import type { ProjectSubmissionDoc, ProjectSubmissionStore } from "./submission.ts";

function memoryStore(doc?: ProjectSubmissionDoc): ProjectSubmissionStore {
  const docs = new Map<string, ProjectSubmissionDoc>();
  if (doc) docs.set(doc.teamId, doc);
  return {
    async findByTeamId(id) {
      return docs.get(id) ?? null;
    },
    async findByParticipantEmails() {
      return null;
    },
    async upsert(next) {
      docs.set(next.teamId, { ...next });
    },
    async setStaffReview(id, review) {
      const existing = docs.get(id);
      if (!existing) return false;
      existing.staffReview = review;
      return true;
    },
    async setSelfChecked() {
      return false;
    },
    async list() {
      return [...docs.values()];
    },
  };
}

const team: ProjectSubmissionDoc = {
  teamId: "team-1",
  clerkUserId: "user-ada",
  option: "quizzes",
  frontendUrl: "https://app.example.com",
  backendUrl: "https://api.example.com",
  frontendRepoUrl: "https://github.com/me/front",
  backendRepoUrl: "https://github.com/me/back",
  participants: [{ name: "Ada", email: "ada@ada.com" }],
  selfChecked: ["legacy-tick"],
  createdAt: new Date("2026-12-04T10:00:00Z"),
  updatedAt: new Date("2026-12-04T10:00:00Z"),
};

function post(body: unknown) {
  return new Request("http://localhost/api/project/review", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
}

describe("POST /api/project/review", () => {
  it("rejects a student with 403 and does not write", async () => {
    const store = memoryStore(team);
    const response = await handleProjectReviewRequest(post({ teamKey: "team-1", review: emptyStaffReview() }), {
      actor: { kind: "student", email: "ed@acme.com" },
      store,
    });
    assert.equal(response.status, 403);
    const body = (await response.json()) as { ok: boolean; error: string };
    assert.equal(body.ok, false);
    assert.equal(body.error, STAFF_ONLY_GRADE_MESSAGE);
    const doc = await store.findByTeamId("team-1");
    assert.equal(doc?.staffReview, undefined);
    assert.deepEqual(doc?.selfChecked, ["legacy-tick"]);
  });

  it("rejects a signed-out caller with 401", async () => {
    const response = await handleProjectReviewRequest(post({ teamKey: "team-1", review: {} }), {
      actor: { kind: "signed_out" },
      store: memoryStore(team),
    });
    assert.equal(response.status, 401);
  });

  it("lets staff save the official review", async () => {
    const store = memoryStore(team);
    const now = new Date("2026-12-04T15:00:00Z");
    const response = await handleProjectReviewRequest(
      post({
        teamKey: "team-1",
        review: { ...emptyStaffReview(), overallComment: "Nice demo", released: true },
      }),
      { actor: { kind: "staff", email: "jannunzi@gmail.com" }, store, now },
    );
    assert.equal(response.status, 200);
    const body = (await response.json()) as { ok: boolean; review: { overallComment: string; reviewedByEmail?: string } };
    assert.equal(body.ok, true);
    assert.equal(body.review.overallComment, "Nice demo");
    assert.equal(body.review.reviewedByEmail, "jannunzi@gmail.com");
    const doc = await store.findByTeamId("team-1");
    assert.equal(doc?.staffReview?.overallComment, "Nice demo");
    assert.deepEqual(doc?.selfChecked, ["legacy-tick"]);
  });

  it("returns 404 for an unknown team", async () => {
    const response = await handleProjectReviewRequest(post({ teamKey: "missing", review: emptyStaffReview() }), {
      actor: { kind: "staff", email: "ta@northeastern.edu" },
      store: memoryStore(),
    });
    assert.equal(response.status, 404);
  });
});
