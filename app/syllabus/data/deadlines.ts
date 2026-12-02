import { formatWeekOf } from "./dates";
import type { Deadline, IsoDate } from "./types";

/**
 * Shared calendar dates for every section. Do not shift assignment, exam, or
 * project dates per section.
 *
 * Assignment dues are Canvas Sunday 23:59 ET (`all_day_date`). Keep the
 * published A1–A3 Sundays. A5 is due Sunday, November 29, 2026 at
 * 11:59pm America/New_York (Jose, Nov 20). A6 and the project are both due
 * Sunday, December 6. The exact A4 due date is in Canvas; do not invent a
 * Sunday due for it here.
 *
 * Quizzes (Piazza Post 33) are the week after that chapter’s assignment is
 * due. The quiz `date` is the shared Monday of that week. Student-facing
 * calendar and schedule entries keep that “week of” label. Confirmed
 * per-section Canvas windows (not the website lock or answer dates) are
 * listed beside Q4 and Q5 in `quiz-windows.ts`. How a quiz is taken
 * (in person at the end of lecture, online open for the whole week) is
 * stated once on the Evaluation Quizzes row.
 *
 * Q1 is the week of Sep 28 (the Monday after A1 due Sun Sep 27). Q3 stays in
 * the week of Oct 26. X1 moved to the week of Nov 2 (Jose, Oct 19); it is the
 * second half of lecture that week. Q6 is take-home on Canvas. Project due is
 * 2026-12-06; project demos run all week of Dec 7 (remote, TA signup).
 *
 * X2 is take-home and open book on Canvas, and its window is per section
 * (`sectionIds`): Monday section Dec 7–14, Wednesday section Dec 9–16, online
 * section Dec 7–13 (from Canvas).
 */

function quizLabel(title: string, date: IsoDate): string {
  const week = formatWeekOf(date).replace(/^Week of /, "week of ");
  return `${title} · ${week}`;
}

export const deadlines: Deadline[] = [
  { date: "2026-09-14", kind: "assignment", label: "A1 assigned — HTML" },
  {
    date: "2026-09-27",
    kind: "assignment",
    label: "A1 due · A2 assigned — CSS & Tailwind",
  },
  {
    date: "2026-09-28",
    kind: "quiz",
    label: quizLabel("Q1 — HTML", "2026-09-28"),
  },
  {
    date: "2026-10-11",
    kind: "assignment",
    label: "A2 due · A3 assigned — JavaScript",
  },
  {
    date: "2026-10-12",
    kind: "quiz",
    label: quizLabel("Q2 — CSS & Tailwind", "2026-10-12"),
  },
  {
    date: "2026-10-25",
    kind: "assignment",
    label: "A3 due · A4 assigned — Client state",
  },
  {
    date: "2026-11-02",
    kind: "exam",
    label: "X1 — Midterm (2nd half of lecture)",
  },
  {
    date: "2026-10-26",
    kind: "quiz",
    label: quizLabel("Q3 — JavaScript", "2026-10-26"),
  },
  {
    date: "2026-11-08",
    kind: "assignment",
    label: "A5 assigned — RESTful Web APIs",
  },
  {
    date: "2026-11-09",
    kind: "quiz",
    label: quizLabel("Q4 — Client state", "2026-11-09"),
  },
  {
    date: "2026-11-23",
    kind: "quiz",
    label: quizLabel("Q5 — REST APIs", "2026-11-23"),
  },
  {
    date: "2026-11-29",
    kind: "assignment",
    label: "A5 due — RESTful Web APIs",
  },
  { date: "2026-12-06", kind: "assignment", label: "A6 due" },
  { date: "2026-12-06", kind: "project", label: "Project due" },
  {
    date: "2026-12-07",
    kind: "project",
    weekOf: true,
    label:
      "Project demos all week — remote on Zoom or Teams. Sign up for a TA slot on the signup spreadsheet (up to 1 hour).",
  },
  {
    date: "2026-12-07",
    kind: "quiz",
    label: quizLabel("Q6 — MongoDB (take-home on Canvas)", "2026-12-07"),
  },
  {
    date: "2026-12-07",
    endDate: "2026-12-14",
    kind: "exam",
    sectionIds: ["cs5610-02"],
    label:
      "X2 final · CS 5610-02 (Mondays) — take-home, open book, on Canvas, Dec 7–14. Optional in person: second half of the Dec 7 lecture (the first half is required). Optional online sync Dec 14.",
  },
  {
    date: "2026-12-07",
    endDate: "2026-12-13",
    kind: "exam",
    sectionIds: ["cs5610-09"],
    label:
      "X2 final · CS 5610-09 (online) — take-home, open book, on Canvas, Dec 7–13 (closes Sunday 11:59pm ET).",
  },
  {
    date: "2026-12-09",
    endDate: "2026-12-16",
    kind: "exam",
    sectionIds: ["cs4550-01"],
    label:
      "X2 final · CS 4550-01 (Wednesdays) — take-home, open book, on Canvas, Dec 9–16. Optional in person: second half of the Dec 9 lecture (the first half is required). If you take it on Canvas on your own time, you may leave after the first half.",
  },
];

export const deadlinesNote =
  "Assignment, quiz, and project dates are one Canvas calendar for every section. Assignments are due Sunday 11:59pm ET. A5 is due Sunday, November 29, 2026 at 11:59pm ET. A6 and the project are both due Sunday, December 6. Quizzes (Q1–Q6) are the week after each chapter’s assignment is due; Q6 is take-home on Canvas the week of December 7. X1 is taken in the second half of lecture the week of November 2. Project demos run all week of December 7, remotely on Zoom or Teams. X2 is a take-home, open-book exam on Canvas, and its window depends on your section: CS 5610-02 (Mondays) December 7–14, CS 4550-01 (Wednesdays) December 9–16, CS 5610-09 (online) December 7–13. Exact assignment due dates are in Canvas.";
