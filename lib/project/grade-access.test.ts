import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { computeProjectGrade, emptyStaffReview, leafItems, projectChecklistFor } from "./checklist.ts";
import {
  canWriteOfficialGrade,
  canWriteRubricChecks,
  officialReviewFromDoc,
  PRACTICE_CHECKLIST_LABEL,
  STAFF_ONLY_GRADE_MESSAGE,
  STUDENT_RUBRIC_WRITE_FORBIDDEN,
} from "./grade-access.ts";
import { saveProjectSubmission, studentVisibleReview, type ProjectSubmissionDoc, type ProjectSubmissionStore } from "./submission.ts";
import type { ProjectStaffReview } from "./types.ts";

function memoryStore(): ProjectSubmissionStore & { docs: Map<string, ProjectSubmissionDoc> } {
  const docs = new Map<string, ProjectSubmissionDoc>();
  return {
    docs,
    async findByTeamId(id) {
      return docs.get(id) ?? null;
    },
    async findByParticipantEmails(emails) {
      return (
        [...docs.values()].find((doc) =>
          doc.participants.some((p) => p.email && emails.includes(p.email)),
        ) ?? null
      );
    },
    async upsert(doc) {
      docs.set(doc.teamId, { ...doc });
    },
    async setStaffReview(id, review) {
      const doc = docs.get(id);
      if (!doc) return false;
      doc.staffReview = review;
      return true;
    },
    async setSelfChecked(id, selfChecked) {
      const doc = docs.get(id);
      if (!doc) return false;
      doc.selfChecked = selfChecked;
      return true;
    },
    async list() {
      return [...docs.values()];
    },
  };
}

const ada = { name: "Ada Student", email: "ada.s@northeastern.edu" };
const bob = { name: "Bob Student", email: "bob.s@northeastern.edu" };
const links = {
  frontendUrl: "https://my-app.vercel.app",
  backendUrl: "https://my-api.onrender.com",
  frontendRepoUrl: "https://github.com/me/kambaz-client",
  backendRepoUrl: "https://github.com/me/kambaz-server",
  participants: [ada, bob],
};

describe("official grade write permissions", () => {
  it("allows only staff to save the official grade", () => {
    assert.deepEqual(canWriteOfficialGrade("staff"), { ok: true });
  });

  it("rejects a signed-out caller with 401", () => {
    const result = canWriteOfficialGrade("signed_out");
    assert.equal(result.ok, false);
    if (!result.ok) {
      assert.equal(result.status, 401);
    }
  });

  it("rejects a student (and a blocked account) with 403", () => {
    for (const kind of ["student", "blocked"] as const) {
      const result = canWriteOfficialGrade(kind);
      assert.equal(result.ok, false);
      if (!result.ok) {
        assert.equal(result.status, 403);
        assert.equal(result.message, STAFF_ONLY_GRADE_MESSAGE);
      }
    }
  });

  it("rejects every attempt to persist student rubric ticks, including staff (they use the official review)", () => {
    const student = canWriteRubricChecks("student");
    assert.equal(student.ok, false);
    if (!student.ok) {
      assert.equal(student.status, 403);
      assert.equal(student.message, STUDENT_RUBRIC_WRITE_FORBIDDEN);
    }
    const signedOut = canWriteRubricChecks("signed_out");
    assert.equal(signedOut.ok, false);
    if (!signedOut.ok) assert.equal(signedOut.status, 401);
    const staff = canWriteRubricChecks("staff");
    assert.equal(staff.ok, false);
    if (!staff.ok) assert.equal(staff.status, 403);
  });

  it("labels the practice checklist for students", () => {
    assert.match(PRACTICE_CHECKLIST_LABEL, /Practice checklist/);
    assert.match(PRACTICE_CHECKLIST_LABEL, /official grade/);
  });
});

describe("leftover student self-checks are not an official grade", () => {
  it("does not treat selfChecked as a staff review", () => {
    const checklist = projectChecklistFor("quizzes")!;
    const [first] = leafItems(checklist);
    const doc = {
      selfChecked: [first.id],
      staffReview: undefined,
    };
    assert.equal(officialReviewFromDoc(doc), undefined);
    assert.equal(studentVisibleReview(officialReviewFromDoc(doc)), undefined);
    assert.equal(computeProjectGrade(checklist, emptyStaffReview()).percent, 0);
  });

  it("keeps an official staff review separate from leftover selfChecked", () => {
    const checklist = projectChecklistFor("quizzes")!;
    const [first] = leafItems(checklist);
    const review: ProjectStaffReview = {
      ...emptyStaffReview(),
      checked: [first.id],
      released: true,
      overallComment: "official",
    };
    const doc = { selfChecked: ["some-old-tick"], staffReview: review };
    assert.equal(officialReviewFromDoc(doc), review);
    assert.equal(studentVisibleReview(officialReviewFromDoc(doc)), review);
    assert.equal(computeProjectGrade(checklist, review).earnedPoints, first.points);
  });

  it("updating team links does not write student rubric ticks or overwrite the staff review", async () => {
    const store = memoryStore();
    const created = await saveProjectSubmission(store, {
      existing: null,
      newTeamId: "team-1",
      actorClerkUserId: "user-ada",
      option: "quizzes",
      links,
      now: new Date("2026-12-04T10:00:00Z"),
    });
    assert.deepEqual(created.selfChecked, []);
    const leftover = ["legacy-tick"];
    await store.setSelfChecked("team-1", leftover);
    const official: ProjectStaffReview = {
      ...emptyStaffReview(),
      overallComment: "demo grade",
      released: true,
    };
    await store.setStaffReview("team-1", official);

    const existing = await store.findByTeamId("team-1");
    const updated = await saveProjectSubmission(store, {
      existing,
      newTeamId: "ignored",
      actorClerkUserId: "user-bob",
      option: "pazza",
      links: {
        ...links,
        frontendUrl: "https://updated.vercel.app",
      },
      now: new Date("2026-12-05T10:00:00Z"),
    });
    assert.equal(updated.teamId, "team-1");
    assert.equal(updated.option, "pazza");
    assert.equal(updated.frontendUrl, "https://updated.vercel.app");
    assert.deepEqual(updated.selfChecked, leftover);
    assert.equal(updated.staffReview?.overallComment, "demo grade");
    assert.equal(officialReviewFromDoc(updated)?.overallComment, "demo grade");
  });
});
