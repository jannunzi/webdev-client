import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  agendaGroupsBySection,
  agendasBySection,
  buildAgenda,
  buildAgendaGroups,
} from "./agenda.ts";
import { deadlines, deadlinesNote } from "./deadlines.ts";
import { formatWeekOf, mondayOfWeek } from "./dates.ts";
import { holidayMeetingNote } from "./holidays.ts";
import { findSection, sections } from "./sections.ts";
import {
  ORIENTATION_TOPIC,
  SHARED_CURRICULUM_END,
  SHARED_CURRICULUM_START,
  bookChapterHeading,
  CHAPTER_4_MIDTERM_HEADING,
  examModuleHeading,
  lectureTopics,
} from "./topics.ts";

const BY_ID = Object.fromEntries(sections.map((section) => [section.id, section]));

const WEEK_MAP = [
  { monday: "2026-09-14", topic: lectureTopics[0]!.topic, lectureNumber: 1 },
  { monday: "2026-09-21", topic: lectureTopics[1]!.topic, lectureNumber: 2 },
  { monday: "2026-09-28", topic: lectureTopics[2]!.topic, lectureNumber: 3 },
  { monday: "2026-10-05", topic: lectureTopics[3]!.topic, lectureNumber: 4 },
  { monday: "2026-10-12", topic: lectureTopics[4]!.topic, lectureNumber: 5 },
  { monday: "2026-10-19", topic: lectureTopics[5]!.topic, lectureNumber: 6 },
  { monday: "2026-10-26", topic: lectureTopics[6]!.topic, lectureNumber: 7 },
  { monday: "2026-11-02", topic: lectureTopics[7]!.topic, lectureNumber: 8 },
  { monday: "2026-11-09", topic: lectureTopics[8]!.topic, lectureNumber: 9 },
  { monday: "2026-11-16", topic: lectureTopics[9]!.topic, lectureNumber: 10 },
  { monday: "2026-11-23", topic: lectureTopics[10]!.topic, lectureNumber: 11 },
  { monday: "2026-11-30", topic: lectureTopics[11]!.topic, lectureNumber: 12 },
  { monday: "2026-12-07", topic: lectureTopics[12]!.topic, lectureNumber: 13 },
  { monday: "2026-12-14", topic: lectureTopics[13]!.topic, lectureNumber: 14 },
] as const;

describe("Fall 2026 lectureTopics", () => {
  it("is the 14-week Canvas spine with X1 in Chapter 4 week 2", () => {
    assert.equal(lectureTopics.length, 14);
    assert.match(lectureTopics[0]!.topic, /Chapter 1 week 1/);
    assert.match(lectureTopics[1]!.topic, /Chapter 1 week 2/);
    assert.match(lectureTopics[2]!.topic, /Chapter 2 week 1/);
    assert.match(lectureTopics[3]!.topic, /Chapter 2 week 2/);
    assert.match(lectureTopics[4]!.topic, /Chapter 3 week 1/);
    assert.match(lectureTopics[5]!.topic, /Chapter 3 week 2/);
    assert.match(lectureTopics[6]!.topic, /Chapter 4 week 1/);
    assert.doesNotMatch(lectureTopics[6]!.topic, /midterm\/X1/);
    assert.match(lectureTopics[7]!.topic, /midterm\/X1/);
    assert.equal(lectureTopics[6]!.chapter, 4);
    assert.equal(lectureTopics[6]!.exam, undefined);
    assert.match(lectureTopics[7]!.topic, /Chapter 4 week 2/);
    assert.match(lectureTopics[8]!.topic, /Chapter 5 week 1/);
    assert.match(lectureTopics[9]!.topic, /Chapter 5 week 2/);
    assert.match(lectureTopics[10]!.topic, /Chapter 6 week 1/);
    assert.match(lectureTopics[11]!.topic, /Chapter 6 week 2/);
    assert.match(lectureTopics[11]!.topic, /Atlas/);
    assert.match(lectureTopics[12]!.topic, /^Project grading/);
    assert.match(lectureTopics[12]!.topic, /Integrating with external APIs/);
    assert.match(lectureTopics[12]!.topic, /YouTube/);
    assert.match(lectureTopics[12]!.topic, /ChatGPT/);
    assert.match(lectureTopics[12]!.topic, /Grok/);
    assert.doesNotMatch(lectureTopics[12]!.topic, /Atlas/i);
    assert.doesNotMatch(lectureTopics[12]!.topic, /MongoDB/i);
    assert.doesNotMatch(lectureTopics[12]!.topic, /Napster/i);
    assert.doesNotMatch(lectureTopics[12]!.topic, /OMDb/i);
    assert.equal(lectureTopics[12]!.href, "/2026/fall/webdev/slides");
    assert.equal(lectureTopics[12]!.project, true);
    assert.match(lectureTopics[13]!.topic, /^X2 final/);
    assert.doesNotMatch(lectureTopics[13]!.topic, /project/i);
  });
});

describe("buildAgenda shared week index", () => {
  it("uses September 9 as orientation for CS 4550 only", () => {
    const wed = buildAgenda(BY_ID["cs4550-01"]!);
    assert.equal(wed[0]?.date, "2026-09-09");
    assert.equal(wed[0]?.kind, "orientation");
    assert.equal(wed[0]?.topic, ORIENTATION_TOPIC);
    assert.equal(wed[0]?.lectureNumber, undefined);

    const mon = buildAgenda(BY_ID["cs5610-02"]!);
    const tue = buildAgenda(BY_ID["cs5610-09"]!);
    assert.equal(mon[0]?.date, SHARED_CURRICULUM_START);
    assert.equal(mon[0]?.kind, "lecture");
    assert.equal(tue[0]?.kind, "lecture");
  });

  it("gives Mon/Tue/Wed sections the same topic and lecture number each week", () => {
    const agendas = {
      mon: buildAgenda(BY_ID["cs5610-02"]!),
      tue: buildAgenda(BY_ID["cs5610-09"]!),
      wed: buildAgenda(BY_ID["cs4550-01"]!),
    };

    for (const week of WEEK_MAP) {
      const rows = Object.values(agendas).map((agenda) =>
        agenda.find((row) => mondayOfWeek(row.date) === week.monday),
      );
      assert.equal(rows.length, 3);
      for (const row of rows) {
        assert.ok(row, `missing row for week of ${week.monday}`);
        assert.equal(row.kind, "lecture");
        assert.equal(row.lectureNumber, week.lectureNumber);
        // The online section's X2 window closes Dec 13, so its Dec 14 week
        // row says so instead of repeating the generic X2 topic.
        if (week.monday === "2026-12-14" && row === agendas.tue.at(-1)) {
          assert.match(row.topic, /^X2 final — closed Sun, Dec 13/);
        } else {
          assert.equal(row.topic, week.topic);
        }
      }
    }
  });

  it("does not skip a lecture week for holidays", () => {
    const mon = buildAgenda(BY_ID["cs5610-02"]!);
    const ipd = mon.find((row) => row.date === "2026-10-12");
    assert.equal(ipd?.kind, "lecture");
    assert.equal(ipd?.lectureNumber, 5);
    assert.match(ipd?.topic ?? "", /Chapter 3/);
    assert.match(ipd?.onlineNote ?? "", /Indigenous Peoples/);
    assert.match(ipd?.onlineNote ?? "", /not required to attend/);
    assert.match(ipd?.onlineNote ?? "", /recording will be posted/);
    assert.doesNotMatch(ipd?.onlineNote ?? "", /meets online/);

    const wed = buildAgenda(BY_ID["cs4550-01"]!);
    const veterans = wed.find((row) => row.date === "2026-11-11");
    assert.equal(veterans?.kind, "lecture");
    assert.equal(veterans?.lectureNumber, 9);
    assert.match(veterans?.topic ?? "", /Chapter 5 week 1/);
    assert.match(veterans?.onlineNote ?? "", /Veterans Day/);

    const monBeforeBreak = mon.find((row) => row.date === "2026-11-23");
    assert.equal(monBeforeBreak?.kind, "lecture");
    assert.equal(monBeforeBreak?.lectureNumber, 11);
    assert.match(monBeforeBreak?.topic ?? "", /Chapter 6 week 1/);
    assert.equal(monBeforeBreak?.onlineNote, undefined);

    const fallBreak = wed.find((row) => row.date === "2026-11-25");
    assert.equal(fallBreak?.kind, "lecture");
    assert.equal(fallBreak?.lectureNumber, 11);
    assert.match(fallBreak?.topic ?? "", /Chapter 6 week 1/);
    assert.match(fallBreak?.onlineNote ?? "", /Fall break/);
    assert.match(fallBreak?.onlineNote ?? "", /not required to attend/);
    assert.match(fallBreak?.onlineNote ?? "", /recording will be posted/);
    assert.doesNotMatch(fallBreak?.onlineNote ?? "", /meets online/);
  });

  it("places X2 in the week of December 14", () => {
    for (const section of sections) {
      const rows = buildAgenda(section);
      const lastLecture = [...rows].reverse().find((row) => row.kind === "lecture");
      assert.equal(lastLecture?.lectureNumber, 14);
      assert.match(lastLecture?.topic ?? "", /^X2 final/);
      assert.equal(mondayOfWeek(lastLecture!.date), "2026-12-14");
    }
  });

  it("never emits a holiday-only row that drops the chapter topic", () => {
    for (const section of sections) {
      const rows = buildAgenda(section);
      assert.equal(
        rows.some((row) => (row as { kind: string }).kind === "holiday"),
        false,
      );
      for (const row of rows.filter((item) => item.onlineNote)) {
        assert.equal(row.kind, "lecture");
        assert.match(row.topic, /Chapter|X1|X2/);
      }
    }
  });

  it("precomputes one agenda per official section", () => {
    assert.deepEqual(Object.keys(agendasBySection).sort(), [
      "cs4550-01",
      "cs5610-02",
      "cs5610-09",
    ]);
  });
});

describe("holiday meeting copy", () => {
  it("tells students holidays do not skip the sequence", () => {
    assert.match(holidayMeetingNote, /fall break/);
    assert.match(holidayMeetingNote, /November 25–29/);
    assert.match(holidayMeetingNote, /Chapter 6 week 1/);
    assert.match(holidayMeetingNote, /Chapter 5 week 1/);
    assert.match(holidayMeetingNote, /do not skip a lecture week/);
    assert.match(holidayMeetingNote, /not required to attend/);
    assert.match(holidayMeetingNote, /recording of the lecture will be posted/);
    assert.match(holidayMeetingNote, /responsible for that content/);
    assert.doesNotMatch(holidayMeetingNote, /meets online/);
    assert.doesNotMatch(holidayMeetingNote, /stays on track/);
    assert.doesNotMatch(holidayMeetingNote, /blackout/);
    assert.doesNotMatch(holidayMeetingNote, /November 22/);
  });
});

describe("agenda Week of labels and chapter groups", () => {
  it("uses the same Week of Monday for Mon/Tue/Wed dates", () => {
    assert.equal(formatWeekOf("2026-09-14"), "Week of Sep 14");
    assert.equal(formatWeekOf("2026-09-15"), "Week of Sep 14");
    assert.equal(formatWeekOf("2026-09-16"), "Week of Sep 14");
    assert.equal(SHARED_CURRICULUM_START, "2026-09-14");
  });

  it("groups weeks under real book titles, merged X1+Ch4, project grading, and X2", () => {
    const groups = buildAgendaGroups(findSection("cs5610-02"));
    assert.deepEqual(
      groups.map((group) => group.kind),
      ["chapter", "chapter", "chapter", "chapter", "chapter", "chapter", "project", "exam"],
    );
    assert.equal(groups[0]?.heading, bookChapterHeading(1));
    assert.match(groups[0]?.heading ?? "", /^Chapter 1: /);
    assert.match(groups[0]?.heading ?? "", /HTML/);
    assert.equal(groups[1]?.heading, bookChapterHeading(2));
    assert.equal(groups[2]?.heading, bookChapterHeading(3));
    assert.equal(groups[3]?.heading, CHAPTER_4_MIDTERM_HEADING);
    assert.equal(groups[3]?.kind, "chapter");
    assert.equal(groups[3]?.chapter, 4);
    assert.equal(groups[4]?.heading, bookChapterHeading(5));
    assert.equal(groups[5]?.heading, bookChapterHeading(6));
    assert.equal(groups[6]?.heading, "Project grading");
    assert.equal(groups[7]?.heading, examModuleHeading("X2"));
    assert.equal(groups.filter((group) => group.kind === "exam").length, 1);
    assert.equal(
      groups.some((group) => /^Midterm/i.test(group.heading ?? "")),
      false,
    );

    assert.equal(groups[0]?.rows.length, 2);
    assert.equal(mondayOfWeek(groups[0]!.rows[0]!.date), "2026-09-14");
    assert.equal(groups[2]?.rows.length, 2);
    assert.equal(mondayOfWeek(groups[2]!.rows[0]!.date), "2026-10-12");
    assert.equal(mondayOfWeek(groups[2]!.rows[1]!.date), "2026-10-19");
    assert.equal(groups[3]?.rows.length, 2);
    assert.match(groups[3]?.rows[0]?.topic ?? "", /Chapter 4 week 1/);
    assert.match(groups[3]?.rows[1]?.topic ?? "", /midterm\/X1/);
    assert.equal(mondayOfWeek(groups[3]!.rows[0]!.date), "2026-10-26");
    assert.match(groups[3]?.rows[1]?.topic ?? "", /Chapter 4 week 2/);
    assert.equal(mondayOfWeek(groups[3]!.rows[1]!.date), "2026-11-02");
    assert.equal(mondayOfWeek(groups[4]!.rows[0]!.date), "2026-11-09");
    assert.equal(mondayOfWeek(groups[5]!.rows[0]!.date), "2026-11-23");
    assert.equal(mondayOfWeek(groups[6]!.rows[0]!.date), "2026-12-07");
    assert.match(groups[6]?.rows[0]?.topic ?? "", /Project grading/);
    assert.match(groups[6]?.rows[0]?.topic ?? "", /Integrating with external APIs/);
    assert.equal(groups[6]?.rows[0]?.href, "/2026/fall/webdev/slides");
    assert.doesNotMatch(groups[6]?.rows[0]?.topic ?? "", /Atlas/i);
    assert.equal(mondayOfWeek(groups[7]!.rows[0]!.date), "2026-12-14");
    assert.equal(SHARED_CURRICULUM_END, "2026-12-14");
  });

  it("puts quizzes on the Monday after each chapter, the week after the assignment due", () => {
    const mon = buildAgenda(BY_ID["cs5610-02"]!);
    const quizById = (id: string) =>
      deadlines.find((deadline) => deadline.label.startsWith(`${id} `));
    const expected = [
      { id: "Q1", monday: "2026-09-28" },
      { id: "Q2", monday: "2026-10-12" },
      { id: "Q3", monday: "2026-10-26" },
      { id: "Q4", monday: "2026-11-09" },
      { id: "Q5", monday: "2026-11-23" },
      { id: "Q6", monday: "2026-12-07" },
    ];
    for (const { id, monday } of expected) {
      const quiz = quizById(id);
      assert.equal(quiz?.date, monday);
      const row = mon.find((item) => mondayOfWeek(item.date) === monday);
      assert.ok(row, `missing agenda row for ${id} week ${monday}`);
      assert.ok(
        row.deadlines.some((deadline) => deadline.label.startsWith(`${id} `)),
        `${id} should appear on the week of ${monday}`,
      );
    }
    const x1 = mon.find((row) => mondayOfWeek(row.date) === "2026-11-02");
    const x2 = mon.find((row) => mondayOfWeek(row.date) === "2026-12-14");
    const x1Deadline = x1?.deadlines.find((deadline) =>
      deadline.label.startsWith("X1"),
    );
    assert.equal(x1Deadline?.date, "2026-11-02");
    assert.match(x1Deadline?.label ?? "", /2nd half of lecture/);
    assert.doesNotMatch(x1Deadline?.label ?? "", /\bdue\b/i);
    assert.doesNotMatch(x1Deadline?.label ?? "", /unlock/i);
    assert.ok(x2?.deadlines.some((deadline) => deadline.label.startsWith("X2")));
    const q6Row = mon.find((row) => mondayOfWeek(row.date) === "2026-12-07");
    assert.ok(
      q6Row?.deadlines.some((deadline) => /^Q6 .*take-home on Canvas/.test(deadline.label)),
    );

    const assignmentSundays = [
      { id: "A1", sunday: "2026-09-27", monday: "2026-09-21" },
      { id: "A2", sunday: "2026-10-11", monday: "2026-10-05" },
      { id: "A3", sunday: "2026-10-25", monday: "2026-10-19" },
      { id: "A5", sunday: "2026-11-29", monday: "2026-11-23" },
    ];
    for (const { id, sunday, monday } of assignmentSundays) {
      const due = deadlines.find(
        (deadline) =>
          deadline.kind === "assignment" && deadline.label.includes(`${id} due`),
      );
      assert.equal(due?.date, sunday);
      const row = mon.find((item) => mondayOfWeek(item.date) === monday);
      assert.ok(
        row?.deadlines.some((deadline) => deadline.label.includes(`${id} due`)),
        `${id} due should appear on the week of ${monday}`,
      );
    }
    const a6 = deadlines.find(
      (deadline) =>
        deadline.kind === "assignment" && deadline.label.includes("A6 due"),
    );
    assert.equal(a6?.date, "2026-12-06");
    for (const section of sections) {
      const nov30 = buildAgenda(section).find(
        (item) => mondayOfWeek(item.date) === "2026-11-30",
      );
      assert.ok(
        nov30?.deadlines.some((deadline) => deadline.label.includes("A6 due")),
        `A6 due should appear on the week of Nov 30 for ${section.id}`,
      );
    }
    for (const id of ["A4"]) {
      assert.equal(
        deadlines.some(
          (deadline) =>
            deadline.kind === "assignment" && deadline.label.includes(`${id} due`),
        ),
        false,
        `${id} Sunday due differs by section on Canvas, so it stays unlisted`,
      );
    }
    const project = deadlines.find((deadline) => deadline.kind === "project");
    assert.equal(project?.date, "2026-12-06");
    const projectWeek = mon.find((item) => mondayOfWeek(item.date) === "2026-11-30");
    assert.ok(
      projectWeek?.deadlines.some((deadline) => deadline.kind === "project"),
      "project due Sunday should appear on the week of Nov 30",
    );
  });

  it("keeps CS 4550 Sep 9 as an orientation group before Chapter 1", () => {
    const groups = buildAgendaGroups(findSection("cs4550-01"));
    assert.equal(groups[0]?.kind, "orientation");
    assert.equal(groups[0]?.rows[0]?.date, "2026-09-09");
    assert.equal(groups[1]?.kind, "chapter");
    assert.equal(groups[1]?.chapter, 1);
    assert.equal(mondayOfWeek(groups[1]!.rows[0]!.date), "2026-09-14");
    assert.equal(Object.keys(agendaGroupsBySection).length, sections.length);
  });
});

describe("final weeks: Nov 30, Dec 7, Dec 14", () => {
  const x2 = (sectionId: string) =>
    deadlines.find(
      (deadline) =>
        deadline.kind === "exam" && deadline.sectionIds?.includes(sectionId),
    );
  const week = (sectionId: string, monday: string) =>
    buildAgenda(BY_ID[sectionId]!).find(
      (row) => mondayOfWeek(row.date) === monday,
    );

  it("pins each section's X2 take-home window", () => {
    assert.equal(x2("cs5610-02")?.date, "2026-12-07");
    assert.equal(x2("cs5610-02")?.endDate, "2026-12-14");
    assert.equal(x2("cs4550-01")?.date, "2026-12-09");
    assert.equal(x2("cs4550-01")?.endDate, "2026-12-16");
    assert.equal(x2("cs5610-09")?.date, "2026-12-07");
    assert.equal(x2("cs5610-09")?.endDate, "2026-12-13");
    for (const id of ["cs5610-02", "cs4550-01", "cs5610-09"]) {
      assert.match(x2(id)?.label ?? "", /take-home, open book, on Canvas/);
    }
    assert.match(x2("cs4550-01")?.label ?? "", /Dec 9 lecture/);
    assert.match(x2("cs5610-02")?.label ?? "", /Dec 7 lecture/);
    assert.match(x2("cs5610-02")?.label ?? "", /online sync Dec 14/);
  });

  it("shows only a section's own X2 window on its agenda", () => {
    const wed7 = week("cs4550-01", "2026-12-07")!;
    const wed14 = week("cs4550-01", "2026-12-14")!;
    assert.equal(wed7.date, "2026-12-09");
    assert.equal(wed14.date, "2026-12-16");
    for (const row of [wed7, wed14]) {
      assert.ok(row.deadlines.some((d) => d.label.includes("CS 4550-01")));
      assert.ok(!row.deadlines.some((d) => d.label.includes("CS 5610")));
    }
    const mon7 = week("cs5610-02", "2026-12-07")!;
    assert.equal(mon7.date, "2026-12-07");
    assert.ok(mon7.deadlines.some((d) => d.label.includes("CS 5610-02")));
    assert.ok(!mon7.deadlines.some((d) => d.label.includes("CS 4550")));
    const mon14 = week("cs5610-02", "2026-12-14")!;
    assert.ok(mon14.deadlines.some((d) => d.label.includes("CS 5610-02")));
  });

  it("puts project demos and Q6 in the week of Dec 7 for every section", () => {
    for (const section of sections) {
      const row = week(section.id, "2026-12-07")!;
      assert.match(row.topic, /^Project grading and demos/);
      assert.ok(row.deadlines.some((d) => /^Project demos all week/.test(d.label)));
      assert.ok(row.deadlines.some((d) => d.label.startsWith("Q6 ")));
      assert.ok(!row.deadlines.some((d) => /Project due/.test(d.label)));
    }
  });

  it("puts A6 and the project due Sunday Dec 6 in the week of Nov 30", () => {
    for (const section of sections) {
      const row = week(section.id, "2026-11-30")!;
      assert.ok(row.deadlines.some((d) => d.label === "A6 due"));
      assert.ok(row.deadlines.some((d) => d.label === "Project due"));
    }
  });

  it("does not show an open X2 in the online section after it closes Dec 13", () => {
    const row = week("cs5610-09", "2026-12-14")!;
    assert.match(row.topic, /closed Sun, Dec 13/);
    assert.equal(row.deadlines.length, 0);
  });

  it("keeps stale final-week copy and private details off the syllabus", () => {
    const copy = [
      ...deadlines.map((d) => d.label),
      deadlinesNote,
    ].join("\n");
    assert.doesNotMatch(copy, /X2 due/);
    assert.doesNotMatch(copy, /Dec(ember)? 20/);
    assert.doesNotMatch(copy, /extra time|accommodation|passcode|meeting id/i);
  });
});
