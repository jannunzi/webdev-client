import { formatLongDate, formatMeetingPattern } from "../data/dates";
import { deadlines } from "../data/deadlines";
import { holidayMeetingNote, lectureRecordingNote } from "../data/holidays";
import { isBannerMeetingLabelNote } from "../data/sections";
import type { CourseSection, SemesterDates } from "../data/types";
import SyllabusSection from "./SyllabusSection";

export default function MeetingInfo({
  section,
  semester,
}: {
  section: CourseSection;
  semester: SemesterDates;
}) {
  const x2 = deadlines.find(
    (deadline) =>
      deadline.kind === "exam" &&
      deadline.endDate !== undefined &&
      deadline.sectionIds?.includes(section.id),
  );
  return (
    <SyllabusSection id="meetings" title="Meeting information">
      <p className="rounded-md border border-neutral-200 bg-neutral-50 px-3 py-2 text-sm">
        Each section meets once a week at 6:00–9:00pm ET — Monday, Tuesday, or
        Wednesday. In-person sections (CS 4550-01 and CS 5610-02) meet in
        Shillman Hall 105. CS 5610-09 meets online Tuesdays, 6:00–9:00pm ET.
      </p>
      <dl className="grid grid-cols-1 gap-x-8 gap-y-3 sm:grid-cols-2">
        <div>
          <dt className="font-sans text-sm font-semibold uppercase tracking-wide text-neutral-500">
            Section
          </dt>
          <dd>
            {section.code}-{section.sectionNumber} · CRN {section.crn}
          </dd>
        </div>
        <div>
          <dt className="font-sans text-sm font-semibold uppercase tracking-wide text-neutral-500">
            Pattern
          </dt>
          <dd>Once a week · {formatMeetingPattern(section.daysOfWeek)}</dd>
        </div>
        <div>
          <dt className="font-sans text-sm font-semibold uppercase tracking-wide text-neutral-500">
            Time
          </dt>
          <dd>{section.time}</dd>
        </div>
        <div>
          <dt className="font-sans text-sm font-semibold uppercase tracking-wide text-neutral-500">
            Location
          </dt>
          <dd>{section.location}</dd>
        </div>
        {section.zoomUrl ? (
          <div>
            <dt className="font-sans text-sm font-semibold uppercase tracking-wide text-neutral-500">
              Zoom
            </dt>
            <dd>
              <a
                href={section.zoomUrl}
                target="_blank"
                rel="noopener noreferrer"
              >
                Join class (Zoom)
              </a>
            </dd>
          </div>
        ) : null}
        <div>
          <dt className="font-sans text-sm font-semibold uppercase tracking-wide text-neutral-500">
            First class
          </dt>
          <dd>{formatLongDate(section.firstClass)}</dd>
        </div>
        <div>
          <dt className="font-sans text-sm font-semibold uppercase tracking-wide text-neutral-500">
            {x2 ? "X2 final window (take-home on Canvas)" : "Final exam window"}
          </dt>
          <dd>
            {x2?.date && x2.endDate ? (
              <>
                {formatLongDate(x2.date)} — {formatLongDate(x2.endDate)}. The
                university final exam period is{" "}
                {formatLongDate(semester.finalExamPeriod.start)} —{" "}
                {formatLongDate(semester.finalExamPeriod.end)}.{" "}
              </>
            ) : (
              <>
                {formatLongDate(semester.finalExamPeriod.start)} —{" "}
                {formatLongDate(semester.finalExamPeriod.end)}{" "}
              </>
            )}
            <a href="#academic-calendar" className="font-sans text-sm">
              Academic calendar
            </a>
          </dd>
        </div>
      </dl>
      <p>{lectureRecordingNote}</p>
      <p>{holidayMeetingNote}</p>
      {section.notes.map((note) =>
        isBannerMeetingLabelNote(note) ? (
          <p
            key={note.slice(0, 40)}
            className="rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-neutral-900"
          >
            {note}
          </p>
        ) : (
          <p key={note.slice(0, 40)}>{note}</p>
        ),
      )}
    </SyllabusSection>
  );
}
