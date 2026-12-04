import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  computeProjectGrade,
  emptyStaffReview,
  leafItems,
  projectChecklistFor,
  sanitizeStaffReview,
} from "./checklist.ts";
import { sectionClassmatesFrom } from "./classmates.ts";
import {
  emailsOnOtherTeams,
  saveProjectSubmission,
  studentVisibleReview,
  validateProjectInput,
  withTeamId,
  type ProjectSubmissionDoc,
  type ProjectSubmissionStore,
} from "./submission.ts";
import type { ProjectOption, ProjectStaffReview } from "./types.ts";

const OPTIONS: ProjectOption[] = ["quizzes", "pazza", "open-ended"];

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
const cy = { name: "Cy Student", email: "cy.s@northeastern.edu" };
const classmates = [bob, cy, { name: "D", email: "d@northeastern.edu" }, { name: "E", email: "e@northeastern.edu" }, { name: "F", email: "f@northeastern.edu" }];

const links = {
  option: "quizzes" as const,
  frontendUrl: "https://my-app.vercel.app/",
  backendUrl: "https://my-api.onrender.com",
  frontendRepoUrl: "https://github.com/me/kambaz-client",
  backendRepoUrl: "https://github.com/me/kambaz-server",
};

describe("project rubrics", () => {
  for (const option of OPTIONS) {
    it(`${option}: 100 points in grouped sections with unique ids`, () => {
      const checklist = projectChecklistFor(option)!;
      assert.equal(checklist.totalPoints, 100);
      const ids = leafItems(checklist).map((item) => item.id);
      assert.equal(new Set(ids).size, ids.length);
      for (const section of checklist.sections) {
        const sum = section.items.reduce((total, item) => total + item.points, 0);
        assert.equal(section.points, sum);
        assert.ok(section.items.length > 0);
        assert.ok(section.items.every((item) => item.points > 0 && !item.isGroup));
      }
      assert.ok(checklist.sections.length >= 7);
      assert.ok(ids.length >= 25 && ids.length <= 70, `${option} has ${ids.length} items`);
    });
  }

  it("cites a book section for every rubric section", () => {
    for (const option of OPTIONS) {
      for (const section of projectChecklistFor(option)!.sections) {
        assert.ok(section.cite.length > 0, `${option} ${section.title}`);
      }
    }
  });

  it("computes the grade from staff-checked items only", () => {
    const checklist = projectChecklistFor("quizzes")!;
    const leaves = leafItems(checklist);
    assert.equal(computeProjectGrade(checklist, emptyStaffReview()).percent, 0);
    const all: ProjectStaffReview = { ...emptyStaffReview(), checked: leaves.map((i) => i.id) };
    assert.equal(computeProjectGrade(checklist, all).percent, 100);
    const firstSection = checklist.sections[0];
    const partial = computeProjectGrade(checklist, {
      ...emptyStaffReview(),
      checked: firstSection.items.map((i) => i.id),
    });
    assert.equal(partial.earnedPoints, firstSection.points);
  });

  it("applies point overrides and the adjustment, never below zero", () => {
    const checklist = projectChecklistFor("pazza")!;
    const [first] = leafItems(checklist);
    const review: ProjectStaffReview = {
      ...emptyStaffReview(),
      checked: [first.id],
      pointOverrides: { [first.id]: 10 },
    };
    const graded = computeProjectGrade(checklist, review);
    assert.equal(graded.earnedPoints, 10);
    assert.equal(graded.totalPoints, 100 - first.points + 10);
    assert.equal(computeProjectGrade(checklist, { ...review, adjustment: -4 }).earnedPoints, 6);
    assert.equal(computeProjectGrade(checklist, { ...review, adjustment: -50 }).earnedPoints, 0);
  });

  it("drops unknown ids (e.g. the first release's checklist) from a review", () => {
    const checklist = projectChecklistFor("quizzes")!;
    const [first] = leafItems(checklist);
    const cleaned = sanitizeStaffReview(checklist, {
      ...emptyStaffReview(),
      checked: [first.id, first.id, "quizzes-1abc"],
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

describe("classmate picker", () => {
  it("lists same-section students only, without the submitter, and includes Ada and Bob like anyone else", () => {
    const people = sectionClassmatesFrom(
      [
        { email: "ada.s@northeastern.edu", name: "Ada Student", section: "CS5610-02 CRN 1" },
        { email: "bob.s@northeastern.edu", name: "Bob Student", section: "CS5610-02 CRN 1" },
        { email: "zed@northeastern.edu", name: "Zed", section: "CS5610-09 CRN 2" },
        { email: "ada@ada.com", name: "Ada Lovelace", section: "CS5610-02" },
        { email: "amy@northeastern.edu", name: "Amy", section: "CS5610-02" },
      ],
      { email: "ada.s@northeastern.edu", section: "CS5610-02" },
    );
    assert.deepEqual(people.map((p) => p.name), ["Ada Lovelace", "Amy", "Bob Student"]);
    const asAda = sectionClassmatesFrom(
      [
        { email: "ada@ada.com", name: "Ada Lovelace", section: "CS4550 CRN 11464" },
        { email: "bob@bob.com", name: "Bob Marley", section: "CS4550 CRN 11464" },
        { email: "amy@northeastern.edu", name: "Amy", section: "CS4550 CRN 11464" },
        { email: "zed@northeastern.edu", name: "Zed", section: "CS5610-09 CRN 2" },
      ],
      { email: "ada@ada.com", section: "CS4550 CRN 11464" },
    );
    assert.deepEqual(asAda.map((p) => p.name), ["Amy", "Bob Marley"]);
    assert.deepEqual(sectionClassmatesFrom([], { email: "x@y.edu" }), []);
  });
});

describe("project team submissions", () => {
  it("requires the four links and real GitHub repos", () => {
    const result = validateProjectInput(
      { ...links, backendUrl: "", frontendRepoUrl: "https://example.com/x", participantEmails: [] },
      { submitter: ada, classmates, takenEmails: new Set() },
    );
    assert.equal(result.ok, false);
    if (!result.ok) {
      assert.deepEqual(result.errors.map((e) => e.field).sort(), ["backendUrl", "frontendRepoUrl"]);
    }
  });

  it("adds the submitter and only same-section classmates", () => {
    const ok = validateProjectInput(
      { ...links, participantEmails: ["BOB.S@northeastern.edu", bob.email] },
      { submitter: ada, classmates, takenEmails: new Set() },
    );
    assert.ok(ok.ok);
    if (ok.ok) {
      assert.deepEqual(ok.participants.map((p) => p.email), [ada.email, bob.email]);
      assert.equal(ok.frontendUrl, "https://my-app.vercel.app");
    }
    const stranger = validateProjectInput(
      { ...links, participantEmails: ["zed@northeastern.edu"] },
      { submitter: ada, classmates, takenEmails: new Set() },
    );
    assert.equal(stranger.ok, false);
  });

  it("prevents a student from being on two teams and caps teams at five", () => {
    const taken = validateProjectInput(
      { ...links, participantEmails: [bob.email] },
      { submitter: ada, classmates, takenEmails: new Set([bob.email]) },
    );
    assert.equal(taken.ok, false);
    const selfTaken = validateProjectInput(
      { ...links, participantEmails: [] },
      { submitter: ada, classmates, takenEmails: new Set([ada.email]) },
    );
    assert.equal(selfTaken.ok, false);
    const six = validateProjectInput(
      { ...links, participantEmails: classmates.map((p) => p.email) },
      { submitter: ada, classmates, takenEmails: new Set() },
    );
    assert.equal(six.ok, false);
    const five = validateProjectInput(
      { ...links, participantEmails: classmates.slice(0, 4).map((p) => p.email) },
      { submitter: ada, classmates, takenEmails: new Set() },
    );
    assert.ok(five.ok);
    if (five.ok) assert.equal(five.participants.length, 5);
  });

  it("lets a teammate update the same team and keeps the one staff review", async () => {
    const store = memoryStore();
    const first = validateProjectInput(
      { ...links, participantEmails: [bob.email] },
      { submitter: ada, classmates, takenEmails: new Set() },
    );
    assert.ok(first.ok);
    if (!first.ok) return;
    const created = await saveProjectSubmission(store, {
      existing: null,
      newTeamId: "team-1",
      actorClerkUserId: "user-ada",
      option: "quizzes",
      links: first,
      selfChecked: [],
      now: new Date("2026-12-04T10:00:00Z"),
    });
    await store.setStaffReview("team-1", { ...emptyStaffReview(), overallComment: "good", released: true });

    // Bob opens the page: he finds the same team by his email.
    const bobsTeam = await store.findByParticipantEmails([bob.email]);
    assert.equal(bobsTeam?.teamId, "team-1");
    const update = validateProjectInput(
      { ...links, option: "pazza", participantEmails: [ada.email, cy.email] },
      {
        submitter: bob,
        classmates: [...classmates, ada],
        takenEmails: emailsOnOtherTeams(await store.list(), "team-1"),
      },
    );
    assert.ok(update.ok);
    if (!update.ok) return;
    const updated = await saveProjectSubmission(store, {
      existing: bobsTeam,
      newTeamId: "ignored",
      actorClerkUserId: "user-bob",
      option: "pazza",
      links: update,
      selfChecked: ["x"],
      now: new Date("2026-12-05T10:00:00Z"),
    });
    assert.equal(updated.teamId, "team-1");
    assert.equal(updated.clerkUserId, "user-ada");
    assert.equal(updated.option, "pazza");
    assert.equal(updated.createdAt.toISOString(), created.createdAt.toISOString());
    assert.equal(updated.staffReview?.overallComment, "good");
    assert.equal(store.docs.size, 1);
    assert.deepEqual(updated.participants.map((p) => p.email).sort(), [ada.email, bob.email, cy.email].sort());

    // Cy is now on team-1, so another team cannot add Cy.
    assert.ok(emailsOnOtherTeams(await store.list(), "team-2").has(cy.email));
  });

  it("gives first-release docs a teamId and hides unreleased reviews", () => {
    const legacy = withTeamId({
      clerkUserId: "user-old",
      option: "quizzes",
      frontendUrl: "",
      backendUrl: "",
      frontendRepoUrl: "",
      backendRepoUrl: "",
      participants: [],
      selfChecked: [],
      createdAt: new Date(),
      updatedAt: new Date(),
    });
    assert.equal(legacy.teamId, "user-old");
    assert.equal(studentVisibleReview(emptyStaffReview()), undefined);
    const released = { ...emptyStaffReview(), released: true };
    assert.equal(studentVisibleReview(released), released);
  });
});
