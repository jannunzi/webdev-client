import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  computeProjectGrade,
  emptyStaffReview,
  leafItems,
  projectChecklistFor,
  sanitizeStaffReview,
} from "./checklist.ts";
import {
  parseParticipants,
  saveProjectSubmission,
  studentVisibleReview,
  validateProjectInput,
  type ProjectSubmissionDoc,
  type ProjectSubmissionStore,
} from "./submission.ts";
import type { ProjectOption, ProjectStaffReview } from "./types.ts";

const OPTIONS: ProjectOption[] = ["quizzes", "pazza", "open-ended"];

function memoryStore(): ProjectSubmissionStore & {
  docs: Map<string, ProjectSubmissionDoc>;
} {
  const docs = new Map<string, ProjectSubmissionDoc>();
  return {
    docs,
    async find(id) {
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
      docs.set(doc.clerkUserId, { ...doc });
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

const goodInput = {
  option: "quizzes" as const,
  frontendUrl: "https://my-app.vercel.app/",
  backendUrl: "https://my-api.onrender.com",
  frontendRepoUrl: "https://github.com/me/kambaz-client",
  backendRepoUrl: "https://github.com/me/kambaz-server",
  participantsText: "Ada Lovelace <ADA@northeastern.edu>\nBob Marley, bob@northeastern.edu",
};

describe("project checklists", () => {
  for (const option of OPTIONS) {
    it(`${option}: builds unique ids and totals 100 points`, () => {
      const checklist = projectChecklistFor(option);
      assert.ok(checklist);
      const ids = checklist.sections.flatMap((s) => s.items.map((i) => i.id));
      assert.equal(new Set(ids).size, ids.length);
      assert.ok(checklist.leafCount > 10);
      const total = leafItems(checklist).reduce((sum, i) => sum + i.points, 0);
      assert.ok(Math.abs(total - 100) < 1e-9);
      assert.equal(checklist.sections[0].title, "Submission and deliverables");
    });
  }

  it("keeps requirement text from the docs and the bare open-ended lines", () => {
    const quizzes = projectChecklistFor("quizzes");
    const texts = quizzes!.sections.flatMap((s) => s.items.map((i) => i.text));
    assert.ok(texts.some((t) => t.startsWith("Displays list of quizzes")));
    const open = projectChecklistFor("open-ended");
    const openTexts = open!.sections.flatMap((s) => s.items.map((i) => i.text));
    for (const line of ["Logout", "Maintain session", "No dead ends"]) {
      assert.ok(openTexts.includes(line), line);
    }
  });

  it("treats a requirement with sub-items as an unscored group", () => {
    const checklist = projectChecklistFor("quizzes")!;
    const items = checklist.sections.flatMap((s) => s.items);
    const group = items.find((i) => i.text === "Under the quiz title display");
    assert.ok(group?.isGroup);
    assert.equal(group.points, 0);
  });

  it("computes the grade from staff-checked items only", () => {
    const checklist = projectChecklistFor("quizzes")!;
    const leaves = leafItems(checklist);
    const none = computeProjectGrade(checklist, emptyStaffReview());
    assert.equal(none.earnedPoints, 0);
    assert.equal(none.percent, 0);

    const all: ProjectStaffReview = {
      ...emptyStaffReview(),
      checked: leaves.map((i) => i.id),
    };
    assert.equal(computeProjectGrade(checklist, all).percent, 100);

    const half: ProjectStaffReview = {
      ...emptyStaffReview(),
      checked: leaves.slice(0, leaves.length / 2).map((i) => i.id),
    };
    const halfGrade = computeProjectGrade(checklist, half);
    assert.ok(halfGrade.percent > 40 && halfGrade.percent < 60);
  });

  it("applies point overrides, adjustment and never goes below zero", () => {
    const checklist = projectChecklistFor("pazza")!;
    const [first, second] = leafItems(checklist);
    const review: ProjectStaffReview = {
      ...emptyStaffReview(),
      checked: [first.id],
      pointOverrides: { [first.id]: 10 },
    };
    const graded = computeProjectGrade(checklist, review);
    assert.equal(graded.earnedPoints, 10);
    // Total grows by the override minus the default.
    assert.ok(Math.abs(graded.totalPoints - (100 - first.points + 10)) < 0.01);

    const adjusted = computeProjectGrade(checklist, { ...review, adjustment: -4 });
    assert.equal(adjusted.earnedPoints, 6);
    const floor = computeProjectGrade(checklist, { ...review, adjustment: -50 });
    assert.equal(floor.earnedPoints, 0);
    void second;
  });

  it("sanitizes a review against unknown ids and bad numbers", () => {
    const checklist = projectChecklistFor("quizzes")!;
    const [first] = leafItems(checklist);
    const cleaned = sanitizeStaffReview(checklist, {
      ...emptyStaffReview(),
      checked: [first.id, first.id, "nope"],
      pointOverrides: { [first.id]: -3, nope: 4 },
      comments: { [first.id]: "  ok  ", nope: "x" },
      adjustment: 9999,
    });
    assert.deepEqual(cleaned.checked, [first.id]);
    assert.deepEqual(cleaned.pointOverrides, {});
    assert.deepEqual(cleaned.comments, { [first.id]: "ok" });
    assert.equal(cleaned.adjustment, 100);
  });
});

describe("project submissions", () => {
  it("parses participants in several formats", () => {
    const { participants, errors } = parseParticipants(
      "Ada Lovelace <ADA@northeastern.edu>\nBob Marley, bob@northeastern.edu\ncarol@northeastern.edu\nDan Only",
    );
    assert.deepEqual(errors, []);
    assert.deepEqual(participants, [
      { name: "Ada Lovelace", email: "ada@northeastern.edu" },
      { name: "Bob Marley", email: "bob@northeastern.edu" },
      { name: "carol@northeastern.edu", email: "carol@northeastern.edu" },
      { name: "Dan Only" },
    ]);
    assert.equal(parseParticipants("Eve <not-an-email>").errors.length, 1);
  });

  it("requires all four links and valid github repos", () => {
    const missing = validateProjectInput(
      { ...goodInput, backendUrl: "", frontendRepoUrl: "https://example.com/x" },
      { name: "Sub Mitter", email: "sub@northeastern.edu" },
    );
    assert.equal(missing.ok, false);
    if (!missing.ok) {
      assert.deepEqual(missing.errors.map((e) => e.field).sort(), [
        "backendUrl",
        "frontendRepoUrl",
      ]);
    }
  });

  it("adds the submitter, dedupes, and caps the team at five", () => {
    const ok = validateProjectInput(goodInput, {
      name: "Sub Mitter",
      email: "sub@northeastern.edu",
    });
    assert.ok(ok.ok);
    if (ok.ok) {
      assert.equal(ok.participants[0].email, "sub@northeastern.edu");
      assert.equal(ok.participants.length, 3);
      assert.equal(ok.frontendUrl, "https://my-app.vercel.app");
    }
    const six = validateProjectInput(
      {
        ...goodInput,
        participantsText: "A <a@x.edu>\nB <b@x.edu>\nC <c@x.edu>\nD <d@x.edu>\nE <e@x.edu>",
      },
      { name: "F", email: "f@x.edu" },
    );
    assert.equal(six.ok, false);
  });

  it("keeps the staff review and first submit time on resubmit", async () => {
    const store = memoryStore();
    const links = validateProjectInput(goodInput, { email: "ada@northeastern.edu" });
    assert.ok(links.ok);
    if (!links.ok) return;
    const first = await saveProjectSubmission(store, {
      clerkUserId: "u1",
      option: "quizzes",
      links,
      selfChecked: [],
      now: new Date("2026-12-04T10:00:00Z"),
    });
    const review = { ...emptyStaffReview(), overallComment: "good", released: true };
    await store.setStaffReview("u1", review);
    const again = await saveProjectSubmission(store, {
      clerkUserId: "u1",
      option: "quizzes",
      links,
      selfChecked: ["x"],
      now: new Date("2026-12-05T10:00:00Z"),
    });
    assert.equal(again.createdAt.toISOString(), first.createdAt.toISOString());
    assert.equal(again.updatedAt.toISOString(), "2026-12-05T10:00:00.000Z");
    assert.equal(again.staffReview?.overallComment, "good");
    assert.deepEqual(again.selfChecked, ["x"]);
  });

  it("shows students a review only after staff release it", () => {
    assert.equal(studentVisibleReview(undefined), undefined);
    assert.equal(studentVisibleReview(emptyStaffReview()), undefined);
    const released = { ...emptyStaffReview(), released: true };
    assert.equal(studentVisibleReview(released), released);
  });

  it("finds a team by a participant email", async () => {
    const store = memoryStore();
    const links = validateProjectInput(goodInput, { email: "ada@northeastern.edu" });
    assert.ok(links.ok);
    if (!links.ok) return;
    await saveProjectSubmission(store, {
      clerkUserId: "owner",
      option: "quizzes",
      links,
      selfChecked: [],
    });
    const team = await store.findByParticipantEmails(["bob@northeastern.edu"]);
    assert.equal(team?.clerkUserId, "owner");
  });
});
