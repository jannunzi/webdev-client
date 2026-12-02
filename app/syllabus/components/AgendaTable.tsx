import Link from "next/link";
import { holidayMeetingNote } from "../data/holidays";
import { formatAgendaDate, formatWeekOf } from "../data/dates";
import { CANVAS_QUIZ_WINDOWS_NOTE } from "../data/quiz-windows";
import type { AgendaGroup, AgendaRow, CourseSection } from "../data/types";
import QuizSectionWindows from "./QuizSectionWindows";
import SyllabusSection from "./SyllabusSection";

function rowClass(row: AgendaRow): string {
  if (row.onlineNote) {
    return "border-b border-amber-200 bg-amber-50 text-neutral-700";
  }
  if (
    row.topic.startsWith("X1") ||
    row.topic.startsWith("X2") ||
    row.deadlines.some((deadline) => deadline.kind === "exam")
  ) {
    return "border-b border-neutral-200 bg-sky-50";
  }
  if (row.kind === "orientation") {
    return "border-b border-neutral-200 bg-neutral-50";
  }
  return "border-b border-neutral-200";
}

function dateLabel(row: AgendaRow): string {
  if (row.kind === "orientation") {
    return formatAgendaDate(row.date);
  }
  return formatWeekOf(row.date);
}

export default function AgendaTable({
  section,
  groups,
}: {
  section: CourseSection;
  groups: AgendaGroup[];
}) {
  return (
    <SyllabusSection id="agenda" title="Agenda">
      <p>
        Every section follows the same Canvas module sequence from the week of
        September 14, 2026, grouped by chapter. Dates are the shared Monday —
        Week of Sep 14 through Week of Dec 14. CS 4550’s September 9 meeting is
        orientation only and does not start Chapter 1. Each chapter spans two
        weeks. Chapter 4 is one Canvas module — “Ch 4 — Client state,
        Midterm/X1” — covering the weeks of Oct 26 and Nov 2. X1 is taken
        in the second half of lecture the week of Nov 2, not a separate
        midterm module. Chapter 5 is Nov 9 and Nov
        16; Chapter 6 is Nov 23 and Nov 30. Project grading and demos are the
        week of Dec 7 (A6 and the project are due Sunday, Dec 6; demos are
        remote, all week), with room for the{" "}
        <Link href="/2026/fall/webdev/slides">Project — Integrating with External APIs</Link>{" "}
        lecture slides (
        <Link href="/2026/fall/webdev/slides/youtube-api">YouTube API</Link>,{" "}
        <Link href="/2026/fall/webdev/slides/chatgpt-api">ChatGPT API</Link>, and{" "}
        <Link href="/2026/fall/webdev/slides/grok-api">Grok API</Link>
        ). Quizzes are the week after each chapter’s
        assignment is due; Q6 is take-home on Canvas the week of Dec 7. X2 is
        a take-home, open-book exam on Canvas. Your section’s window is in the
        last column: CS 5610-02 Dec 7–14, CS 4550-01 Dec 9–16, CS 5610-09
        Dec 7–13.
      </p>
      <p>{holidayMeetingNote}</p>
      <p className="font-sans text-sm text-neutral-600">
        Showing {section.tabLabel}. The last column lists the Canvas dates (and your
        section’s X2 window) that fall in that week.
      </p>
      <p>{CANVAS_QUIZ_WINDOWS_NOTE}</p>
      <div
        id="syllabus-agenda-panel"
        className="overflow-x-auto rounded-md border border-neutral-200"
      >
        <table className="w-full border-collapse text-left text-sm">
          <thead>
            <tr className="border-b border-neutral-300 bg-neutral-100 font-sans">
              <th className="px-3 py-2 font-semibold">Date</th>
              <th className="px-3 py-2 font-semibold">#</th>
              <th className="px-3 py-2 font-semibold">Topic</th>
              <th className="px-3 py-2 font-semibold">Due that week</th>
            </tr>
          </thead>
          {groups.map((group) => (
            <tbody key={`${section.id}-${group.id}`}>
              {group.heading ? (
                <tr className="border-b border-neutral-300 bg-neutral-200">
                  <th
                    colSpan={4}
                    scope="colgroup"
                    className="px-3 py-2 font-sans text-sm font-semibold text-neutral-900"
                  >
                    {group.heading}
                  </th>
                </tr>
              ) : null}
              {group.rows.map((row, index) => (
                <tr
                  key={`${section.id}-${group.id}-${row.date}-${row.kind}-${index}`}
                  className={rowClass(row)}
                >
                  <td className="px-3 py-2 align-top font-sans">
                    {dateLabel(row)}
                  </td>
                  <td className="px-3 py-2 align-top tabular-nums text-neutral-600">
                    {row.kind === "orientation" ? "—" : row.lectureNumber}
                  </td>
                  <td className="px-3 py-2 align-top">
                    {row.kind === "orientation" ? (
                      <span className="font-medium italic">{row.topic}</span>
                    ) : row.href ? (
                      <Link href={row.href}>{row.topic}</Link>
                    ) : (
                      row.topic
                    )}
                    {row.onlineNote ? (
                      <div className="mt-1 font-medium italic text-amber-900">
                        {row.onlineNote}
                      </div>
                    ) : null}
                  </td>
                  <td className="px-3 py-2 align-top">
                    {row.deadlines.map((deadline, deadlineIndex) => (
                      <div key={`${deadline.kind}-${deadline.label}`}>
                        {deadlineIndex > 0 ? " · " : null}
                        {deadline.label}
                        {deadline.kind === "quiz" ? (
                          <QuizSectionWindows label={deadline.label} />
                        ) : null}
                      </div>
                    ))}
                  </td>
                </tr>
              ))}
            </tbody>
          ))}
        </table>
      </div>
    </SyllabusSection>
  );
}
