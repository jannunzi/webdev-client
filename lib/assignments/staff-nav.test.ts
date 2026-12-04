import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";

describe("staff grader dropdowns", () => {
  const source = readFileSync(
    "app/assignments/components/StaffGraderNav.tsx",
    "utf8",
  );
  const selects = [...source.matchAll(/<select\b[\s\S]*?>/g)].map((match) => match[0]);

  it("renders Section, Show, and Student as closed dropdowns", () => {
    assert.equal(selects.length, 3);
    assert.doesNotMatch(source, /form-select/);
    // The class string lives in one shared file used by the assignment grader
    // and the project checklist staff nav.
    const style = readFileSync("app/assignments/components/staff-nav-style.ts", "utf8");
    assert.match(style, /"mt-1 box-border block h-10 w-full/);
    for (const tag of selects) {
      assert.match(tag, /className=\{staffSelectClass\}/);
      assert.doesNotMatch(tag, /\bsize\s*=/);
      assert.doesNotMatch(tag, /\bmultiple\b/);
      assert.doesNotMatch(tag, /aria-label/);
    }
    assert.match(source, /htmlFor="staff-show-filter"/);
    assert.match(source, /id="staff-show-filter"/);
    const optionFn = source.slice(
      source.indexOf("function studentOptionLabel"),
      source.indexOf("function selectedScore"),
    );
    assert.doesNotMatch(optionFn, /priorSubmissionLabel|formatPointsPercent|email/);
    assert.match(source, /priorSubmissionLabel\(selectedRow\.priorSubmissions\)/);
    assert.match(source, /flex-nowrap items-end/);
    assert.match(source, />\s*Previous\s*</);
    assert.match(source, />\s*Next\s*</);
    assert.match(source, /staffGradeFilterLabel\(id, counts\[id\]\)/);
  });
});

describe("project staff dropdowns match the assignment grader", () => {
  const project = readFileSync("app/project/components/ProjectStaffNav.tsx", "utf8");
  const selects = [...project.matchAll(/<select\b[\s\S]*?>/g)].map((match) => match[0]);

  it("renders Term, Section, Show, and Student with the same closed-dropdown class", () => {
    assert.equal(selects.length, 4);
    for (const tag of selects) {
      assert.match(tag, /className=\{staffSelectClass\}/);
      assert.doesNotMatch(tag, /\bsize\s*=/);
      assert.doesNotMatch(tag, /\bmultiple\b/);
    }
    assert.match(project, /from "@\/app\/assignments\/components\/staff-nav-style"/);
    const labels = [...project.matchAll(/<label[\s\S]*?<select/g)].map((match) =>
      match[0].replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").replace(/ ?<select$/, "").trim(),
    );
    assert.deepEqual(labels, ["Term", "Section", "Show", "Student"]);
    assert.match(project, />\s*Previous\s*</);
    assert.match(project, />\s*Next\s*</);
  });
});
