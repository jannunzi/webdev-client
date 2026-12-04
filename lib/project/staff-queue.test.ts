import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { staffGraderHref } from "../assignments/staff.ts";
import type { CanvasRosterEntry } from "../roster/types.ts";
import { previewProjectSubmission } from "./preview.ts";
import {
  adjacentProjectStudentKeys,
  buildProjectStaffQueue,
  countProjectStaffFilters,
  listProjectStaffSections,
  PROJECT_ROSTER_TERM_ID,
  projectStaffHref,
  projectStudentOptionLabel,
  projectTerms,
  resolveProjectStaffView,
  resolveProjectTerm,
  visibleProjectQueue,
  visibleTeamIds,
  type ProjectStaffTeam,
} from "./staff-queue.ts";
import type { ProjectSubmissionDoc } from "./submission.ts";

const roster: CanvasRosterEntry[] = [
  { email: "amy@northeastern.edu", name: "Amy", section: "CS4550 CRN 11464" },
  { email: "ben@northeastern.edu", name: "Ben", section: "CS4550 CRN 11464" },
  { email: "cat@northeastern.edu", name: "Cat", section: "CS4550 CRN 11464" },
  { email: "dan@northeastern.edu", name: "Dan", section: "CS5610-02" },
  { email: "eve@northeastern.edu", name: "Eve", section: "CS5610-09" },
  { email: "ada@ada.com", name: "Ada Lovelace", section: "CS4550 CRN 11464", source: "demo" },
];

const teamAB: ProjectStaffTeam = {
  teamId: "t1",
  option: "quizzes",
  section: "CS4550 CRN 11464",
  participants: [
    { name: "Amy", email: "amy@northeastern.edu" },
    { name: "Ben", email: "ben@northeastern.edu" },
  ],
  graded: true,
  percent: 82,
  earnedPoints: 82,
  totalPoints: 100,
  released: false,
};
const teamD: ProjectStaffTeam = {
  teamId: "t2",
  option: "pazza",
  section: "CS5610-02",
  participants: [
    { name: "Dan", email: "dan@northeastern.edu" },
    { name: "Zoe Outsider", email: "zoe@northeastern.edu" },
  ],
  graded: false,
  percent: null,
  earnedPoints: null,
  totalPoints: null,
  released: false,
};

describe("project staff terms", () => {
  it("lists the Web Development terms newest first and defaults to Fall 2026", () => {
    const terms = projectTerms();
    assert.deepEqual(
      terms.map((term) => term.id),
      ["2027-spring", "2026-fall"],
    );
    assert.equal(terms.find((term) => term.id === "2026-fall")?.label, "Fall 2026");
    assert.equal(PROJECT_ROSTER_TERM_ID, "2026-fall");
    assert.equal(resolveProjectTerm(undefined, terms), "2026-fall");
    assert.equal(resolveProjectTerm("nope", terms), "2026-fall");
    assert.equal(resolveProjectTerm("2027-spring", terms), "2027-spring");
  });
});

describe("project staff queue", () => {
  const queue = buildProjectStaffQueue(roster, [teamAB, teamD]);

  it("gives every team member the team's grade and flags non-roster members", () => {
    const amy = queue.find((row) => row.key === "amy@northeastern.edu");
    const ben = queue.find((row) => row.key === "ben@northeastern.edu");
    assert.equal(amy?.teamId, "t1");
    assert.equal(ben?.teamId, "t1");
    assert.equal(amy?.percent, 82);
    assert.equal(ben?.percent, 82);
    assert.equal(queue.find((row) => row.key === "cat@northeastern.edu")?.hasSubmission, false);
    const zoe = queue.find((row) => row.key === "zoe@northeastern.edu");
    assert.equal(zoe?.unmatched, true);
    assert.equal(zoe?.teamId, "t2");
    assert.equal(queue.find((row) => row.email === "ada@ada.com")?.demo, true);
  });

  it("lists the same section labels as the roster, then filters like the assignment grader", () => {
    assert.deepEqual(listProjectStaffSections(queue), [
      "CS4550 CRN 11464",
      "CS5610-02",
      "CS5610-09",
    ]);
    const cs4550 = visibleProjectQueue(queue, "CS4550 CRN 11464", "all").map((row) => row.name);
    assert.deepEqual(cs4550, ["Ada Lovelace", "Amy", "Ben", "Cat"]);
    assert.deepEqual(
      visibleProjectQueue(queue, "CS4550 CRN 11464", "not-submitted").map((row) => row.name),
      ["Ada Lovelace", "Cat"],
    );
    assert.deepEqual(
      visibleProjectQueue(queue, undefined, "graded").map((row) => row.name),
      ["Amy", "Ben"],
    );
    assert.deepEqual(
      visibleProjectQueue(queue, undefined, "ungraded").map((row) => row.name),
      ["Dan"],
    );
    assert.deepEqual(
      visibleProjectQueue(queue, undefined, "unmatched").map((row) => row.name),
      ["Zoe Outsider"],
    );
    const counts = countProjectStaffFilters(queue);
    assert.equal(counts.all, 6);
    assert.equal(counts.submitted, 3);
    assert.equal(counts["not-submitted"], 3);
    assert.equal(counts.graded, 2);
    assert.equal(counts.ungraded, 1);
    assert.equal(counts.unmatched, 1);
  });

  it("opens a student outside the current filter by widening it", () => {
    const view = resolveProjectStaffView({
      queue,
      section: "CS5610-09",
      filter: "graded",
      studentKey: "amy@northeastern.edu",
    });
    assert.equal(view.student?.name, "Amy");
    assert.equal(view.section, "CS4550 CRN 11464");
    assert.equal(view.filter, "all");
    assert.equal(
      resolveProjectStaffView({ queue, studentKey: "ghost@x.edu" }).student,
      undefined,
    );
    assert.equal(resolveProjectStaffView({ queue, section: "Nope" }).section, undefined);
  });

  it("steps Previous / Next through the visible students", () => {
    const visible = visibleProjectQueue(queue, "CS4550 CRN 11464", "all");
    assert.deepEqual(adjacentProjectStudentKeys(visible, "amy@northeastern.edu"), {
      previous: "ada@ada.com",
      next: "ben@northeastern.edu",
      index: 1,
    });
    assert.equal(adjacentProjectStudentKeys(visible, "cat@northeastern.edu").next, null);
  });

  it("limits the Teams table to teams with a visible student", () => {
    const ids = visibleTeamIds(visibleProjectQueue(queue, "CS4550 CRN 11464", "all"));
    assert.deepEqual([...ids], ["t1"]);
    assert.deepEqual([...visibleTeamIds(visibleProjectQueue(queue, undefined, "not-submitted"))], []);
  });

  it("labels the Student dropdown with option and status", () => {
    const label = (key: string) =>
      projectStudentOptionLabel(queue.find((row) => row.key === key)!);
    assert.equal(label("amy@northeastern.edu"), "Amy · Quizzes · graded (82%)");
    assert.equal(label("dan@northeastern.edu"), "Dan · Pazza · ungraded");
    assert.equal(label("cat@northeastern.edu"), "Cat · not submitted");
    assert.equal(label("ada@ada.com"), "Ada Lovelace (demo) · not submitted");
    assert.equal(label("zoe@northeastern.edu"), "Zoe Outsider · unmatched");
  });
});

describe("project staff links", () => {
  it("uses the same section / filter / student query as the assignment grader", () => {
    const params = { section: "CS4550 CRN 11464", filter: "graded", student: "amy@northeastern.edu" };
    const assignment = new URL(staffGraderHref("a1", params), "https://x.test");
    const project = new URL(projectStaffHref("/p", params), "https://x.test");
    for (const name of ["section", "filter", "student"]) {
      assert.equal(project.searchParams.get(name), assignment.searchParams.get(name), name);
    }
    assert.equal(projectStaffHref("/p"), "/p");
    assert.equal(projectStaffHref("/p", { term: "2026-fall" }), "/p");
    assert.equal(projectStaffHref("/p", { term: "2027-spring" }), "/p?term=2027-spring");
    assert.equal(
      projectStaffHref("/p", { student: "a@b.edu", view: "preview" }),
      "/p?student=a%40b.edu&view=preview",
    );
    assert.equal(projectStaffHref("/p", { view: "preview" }), "/p");
  });
});

describe("staff preview as a student", () => {
  const amy = { name: "Amy", email: "amy@northeastern.edu" };
  const mates = ["ben", "cat", "dan", "eve", "fay"].map((name) => ({
    name,
    email: `${name}@northeastern.edu`,
  }));
  const links = {
    option: "pazza" as const,
    frontendUrl: "https://app.vercel.app",
    backendUrl: "https://api.onrender.com",
    frontendRepoUrl: "https://github.com/me/client",
    backendRepoUrl: "https://github.com/me/server",
  };
  const ids = new Set(["pazza.x"]);
  const docs: ProjectSubmissionDoc[] = [
    {
      teamId: "other",
      clerkUserId: "u",
      option: "quizzes",
      ...links,
      participants: [{ name: "Fay", email: "fay@northeastern.edu" }],
      selfChecked: [],
      createdAt: new Date(),
      updatedAt: new Date(),
    } as unknown as ProjectSubmissionDoc,
  ];

  it("shows what would be saved, never persists, and leaves the teams untouched", () => {
    const before = JSON.stringify(docs);
    const result = previewProjectSubmission({
      input: { ...links, participantEmails: ["ben@northeastern.edu"], selfChecked: ["pazza.x", "bogus"] },
      student: amy,
      classmates: mates,
      docs,
      validItemIds: ids,
    });
    assert.ok(result.ok);
    if (result.ok) {
      assert.equal(result.persisted, false);
      assert.deepEqual(result.submission.participants.map((p) => p.email), [amy.email, "ben@northeastern.edu"]);
      assert.deepEqual(result.submission.selfChecked, ["pazza.x"]);
      assert.equal(result.submission.teamKey, "preview");
    }
    assert.equal(JSON.stringify(docs), before);
  });

  it("enforces the 5-person cap, same-section picks and one team per student", () => {
    const six = previewProjectSubmission({
      input: { ...links, participantEmails: mates.slice(0, 5).map((p) => p.email) },
      student: amy,
      classmates: mates,
      docs: [],
      validItemIds: ids,
    });
    assert.equal(six.ok, false);
    const five = previewProjectSubmission({
      input: { ...links, participantEmails: mates.slice(0, 4).map((p) => p.email) },
      student: amy,
      classmates: mates,
      docs: [],
      validItemIds: ids,
    });
    assert.ok(five.ok);
    if (five.ok) assert.equal(five.submission.participants.length, 5);
    const outsider = previewProjectSubmission({
      input: { ...links, participantEmails: ["zed@northeastern.edu"] },
      student: amy,
      classmates: mates,
      docs: [],
      validItemIds: ids,
    });
    assert.equal(outsider.ok, false);
    const taken = previewProjectSubmission({
      input: { ...links, participantEmails: ["fay@northeastern.edu"] },
      student: amy,
      classmates: mates,
      docs,
      validItemIds: ids,
    });
    assert.equal(taken.ok, false);
  });

  it("has no way to write: the preview module never touches the store", () => {
    const source = readFileSync(new URL("./preview.ts", import.meta.url), "utf8");
    assert.doesNotMatch(source, /projectSubmissionStore|\.upsert\(|setStaffReview|setSelfChecked|saveProjectSubmission/);
  });
});
