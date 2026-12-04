import Link from "next/link";
import CourseInfoFooter from "@/app/course-info/CourseInfoFooter";
import CourseInfoHeader from "@/app/course-info/CourseInfoHeader";
import { isAssignmentProgressConfigured } from "@/lib/config";
import {
  computeProjectGrade,
  emptyStaffReview,
  PROJECT_OPTIONS,
  projectChecklistFor,
} from "@/lib/project/checklist";
import { projectChecklistHref, PROJECT_BASE_PATH } from "@/lib/project/links";
import { loadSectionClassmates } from "@/lib/project/roster";
import {
  buildProjectStaffQueue,
  projectStaffHref,
  projectTerms,
  resolveProjectStaffView,
  resolveProjectStaffViewMode,
  resolveProjectTerm,
  PROJECT_ROSTER_TERM_ID,
  visibleProjectQueue,
  visibleTeamIds,
  type ProjectStaffRow,
  type ProjectStaffTeam,
} from "@/lib/project/staff-queue";
import {
  emailsOnOtherTeams,
  MAX_TEAM_MEMBERS,
  normalizeProjectEmail,
  studentVisibleReview,
  toProjectSubmissionView,
  type ProjectSubmissionDoc,
} from "@/lib/project/submission";
import { projectSubmissionStore } from "@/lib/project/submissions";
import { listCanvasRoster } from "@/lib/roster/list";
import type {
  ProjectChecklist,
  ProjectClassmate,
  ProjectOption,
  ProjectSubmissionView,
} from "@/lib/project/types";
import { resolveProjectActor } from "../checklist-auth";
import ProjectChecklistPanel from "./ProjectChecklistPanel";
import ProjectOptionNav from "./ProjectOptionNav";
import ProjectStaffNav from "./ProjectStaffNav";
import ProjectTeamQueue, { type ProjectTeamRow } from "./ProjectTeamQueue";

function allChecklists(): Record<ProjectOption, ProjectChecklist> {
  const entries = PROJECT_OPTIONS.map((option) => {
    const checklist = projectChecklistFor(option);
    if (!checklist) throw new Error(`Missing rubric for ${option}`);
    return [option, checklist] as const;
  });
  return Object.fromEntries(entries) as Record<ProjectOption, ProjectChecklist>;
}

function teamRow(doc: ProjectSubmissionDoc): ProjectTeamRow {
  const checklist = projectChecklistFor(doc.option);
  const review = doc.staffReview;
  const grade = checklist && review ? computeProjectGrade(checklist, review) : null;
  return {
    teamKey: doc.teamId,
    option: doc.option,
    names: doc.participants.map((person) => person.name),
    section: doc.section ?? "",
    updatedAt: new Date(doc.updatedAt).toISOString(),
    percent: grade ? grade.percent : null,
    earnedPoints: grade ? grade.earnedPoints : null,
    totalPoints: grade ? grade.totalPoints : null,
    released: Boolean(review?.released),
    reviewedByEmail: review?.reviewedByEmail ?? "",
  };
}

function staffTeam(doc: ProjectSubmissionDoc): ProjectStaffTeam {
  const checklist = projectChecklistFor(doc.option);
  const review = doc.staffReview;
  const grade = checklist && review ? computeProjectGrade(checklist, review) : null;
  return {
    teamId: doc.teamId,
    option: doc.option,
    section: doc.section,
    participants: doc.participants.map((person) => ({ name: person.name, email: person.email })),
    graded: Boolean(review?.reviewedAt),
    percent: grade ? grade.percent : null,
    earnedPoints: grade ? grade.earnedPoints : null,
    totalPoints: grade ? grade.totalPoints : null,
    released: Boolean(review?.released),
  };
}

/** Same-section classmates for one student, flagged when already on another team. */
async function classmatePickerFor(
  docs: ProjectSubmissionDoc[],
  mine: ProjectSubmissionDoc | null,
  student: { email?: string; section?: string },
): Promise<ProjectClassmate[]> {
  const taken = emailsOnOtherTeams(docs, mine?.teamId);
  const people = await loadSectionClassmates(student);
  return people.map((person) => ({
    name: person.name,
    email: person.email,
    onOtherTeam: taken.has(person.email),
  }));
}

/** Query string of the project checklist pages. Staff use every field. */
export type ProjectSearchParams = {
  team?: string;
  student?: string;
  term?: string;
  section?: string;
  filter?: string;
  view?: string;
};

const NOTICE_CLASS =
  "mb-4 rounded border border-amber-400 bg-amber-50 p-3 font-sans text-sm text-neutral-900";

/**
 * The project submission and rubric page. Students pick their project,
 * submit links and same-section teammates, and may tick a local practice
 * checklist. Only staff can save the official grade. Staff see every
 * team and grade one team at a time (open by ?team= or any member's
 * ?student=email); the grade is shared by the whole team.
 */
export default async function ProjectChecklistView({
  initialOption,
  team,
  student,
  term,
  section,
  filter,
  view,
}: {
  initialOption: ProjectOption | null;
  team?: string;
  student?: string;
  term?: string;
  section?: string;
  filter?: string;
  view?: string;
}) {
  const checklists = allChecklists();
  const actor = await resolveProjectActor();
  let notice: string | null = null;
  let staffRows: ProjectTeamRow[] = [];
  let staffTeamView: ProjectSubmissionView | null = null;
  let staffNav: {
    terms: ReturnType<typeof projectTerms>;
    term: string;
    queue: ProjectStaffRow[];
    section?: string;
    filter: string;
    student?: ProjectStaffRow;
    view: "grade" | "preview";
  } | null = null;
  let preview: {
    row: ProjectStaffRow;
    submission: ProjectSubmissionView | null;
    classmates: ProjectClassmate[];
  } | null = null;
  const basePath = initialOption
    ? projectChecklistHref(initialOption)
    : `${PROJECT_BASE_PATH}/checklist`;
  let studentTeam: ProjectSubmissionView | null = null;
  let classmates: ProjectClassmate[] = [];

  if (actor.kind === "signed_out" || actor.kind === "blocked") {
    notice = actor.message;
  } else if (isAssignmentProgressConfigured()) {
    try {
      const store = await projectSubmissionStore();
      const docs = await store.list();
      if (actor.kind === "staff") {
        const terms = projectTerms();
        const termId = resolveProjectTerm(term, terms);
        const roster = await listCanvasRoster();
        const queue: ProjectStaffRow[] =
          termId === PROJECT_ROSTER_TERM_ID
            ? buildProjectStaffQueue(
                roster.status === "ok" ? roster.entries : [],
                docs.map(staffTeam),
              )
            : [];
        const resolved = resolveProjectStaffView({
          queue,
          section,
          filter,
          studentKey: student ? normalizeProjectEmail(student) : null,
        });
        const viewMode = resolveProjectStaffViewMode(view);
        staffNav = {
          terms,
          term: termId,
          queue,
          section: resolved.section,
          filter: resolved.filter,
          student: resolved.student,
          view: viewMode,
        };
        const rowsOf = (list: ProjectSubmissionDoc[]) => list.map(teamRow);

        let found: ProjectSubmissionDoc | null = null;
        if (team) found = docs.find((doc) => doc.teamId === team) ?? null;
        else if (resolved.student?.teamId) {
          found = docs.find((doc) => doc.teamId === resolved.student?.teamId) ?? null;
        }

        if (resolved.student && viewMode === "preview") {
          const row = resolved.student;
          const mine = found;
          let submissionView: ProjectSubmissionView | null = null;
          if (mine) {
            const teamView = toProjectSubmissionView(mine, { includeStaffReview: false });
            const visible = studentVisibleReview(mine.staffReview);
            submissionView = visible ? { ...teamView, staffReview: visible } : teamView;
          }
          preview = {
            row,
            submission: submissionView,
            classmates: await classmatePickerFor(docs, mine, {
              email: row.email,
              section: row.section,
            }),
          };
        } else if (found) {
          staffTeamView = toProjectSubmissionView(found, { includeStaffReview: true });
        } else if (team || (student && !resolved.student)) {
          notice = "No team submission found for that team or student.";
        } else if (resolved.student) {
          notice = `${resolved.student.name} is not on a submitted team yet. Use Preview as this student to see their submit form.`;
        }

        // The Teams table follows the same Term / Section / Show dropdowns.
        const visibleIds = visibleTeamIds(visibleProjectQueue(queue, resolved.section, resolved.filter));
        staffRows = rowsOf(
          termId === PROJECT_ROSTER_TERM_ID
            ? docs.filter((doc) => visibleIds.has(doc.teamId))
            : [],
        );
      } else {
        const emails = [actor.identity.rosterEmail, actor.identity.email, ...actor.emails]
          .filter((email): email is string => Boolean(email))
          .map(normalizeProjectEmail);
        const mine =
          docs.find((doc) => doc.participants.some((person) => person.email && emails.includes(person.email))) ??
          null;
        if (mine) {
          const view = toProjectSubmissionView(mine, { includeStaffReview: false });
          const visible = studentVisibleReview(mine.staffReview);
          studentTeam = visible ? { ...view, staffReview: visible } : view;
        }
        const taken = emailsOnOtherTeams(docs, mine?.teamId);
        const people = await loadSectionClassmates({
          email: actor.identity.rosterEmail ?? actor.identity.email,
          section: actor.identity.section,
        });
        classmates = people.map((person) => ({
          name: person.name,
          email: person.email,
          onOtherTeam: taken.has(person.email),
        }));
      }
    } catch (error) {
      console.error(
        "project checklist load failed",
        error instanceof Error ? error.message : error,
      );
      notice = "Could not load submissions right now. Reload in a moment.";
    }
  }

  return (
    <article className="page-content">
      <p className="mb-4 font-sans text-sm">
        <Link href={PROJECT_BASE_PATH}>← Final Project</Link>
      </p>
      <CourseInfoHeader
        title="Final Project — Submission and rubric"
        lede={
          <p className="mt-4 text-[1.05rem] text-neutral-800">
            Pick your project, submit your live demo and GitHub links, and add
            your teammates from your section. Only one team member submits;
            every teammate sees the same submission. You can tick the practice
            checklist to see a potential grade; those ticks are not saved.
            During the demo the TA or instructor fills in the official grade,
            and the whole team gets the same grade.
          </p>
        }
      />
      <ProjectOptionNav current={initialOption ?? "hub"} />

      {notice ? (
        <p role="status" className={NOTICE_CLASS}>
          {notice}
        </p>
      ) : null}

      {actor.kind === "staff" && staffNav ? (
        <ProjectStaffNav
          basePath={basePath}
          terms={staffNav.terms}
          selectedTerm={staffNav.term}
          queue={staffNav.queue}
          selectedKey={staffNav.student?.key}
          selectedSection={staffNav.section}
          selectedFilter={staffNav.filter}
          view={staffNav.view}
        />
      ) : null}

      {actor.kind === "staff" && preview ? (
        <>
          <p
            role="status"
            className="mb-4 rounded border border-amber-500 bg-amber-50 p-3 font-sans text-sm text-amber-950"
          >
            Previewing as <strong>{preview.row.name}</strong>
            {preview.row.section ? ` · ${preview.row.section}` : ""}. This is the form
            this student sees, with their same-section classmates and the{" "}
            {MAX_TEAM_MEMBERS}-person team cap. It is read-only: nothing you do here
            is saved.
          </p>
          <ProjectChecklistPanel
            key={`preview-${preview.row.key}`}
            mode="student"
            checklists={checklists}
            initialOption={initialOption}
            submission={preview.submission}
            canPersist={false}
            classmates={preview.classmates}
            self={{ name: preview.row.name, email: preview.row.email }}
            previewAs={preview.row.email}
          />
        </>
      ) : null}

      {actor.kind === "staff" && !staffTeamView && !preview ? (
        <>
          <ProjectTeamQueue rows={staffRows} currentOption={initialOption ?? "quizzes"} />
          <details className="mb-6 font-sans text-sm">
            <summary className="cursor-pointer text-neutral-700">Open a team by student email</summary>
            <form method="get" className="mt-2 flex flex-wrap items-end gap-2">
              <label className="block">
                Student email
                <input
                  name="student"
                  type="email"
                  className="ml-2 rounded border border-neutral-400 px-2 py-1"
                  placeholder="student@northeastern.edu"
                />
              </label>
              <button type="submit" className="rounded border border-neutral-800 px-3 py-1">
                Open
              </button>
            </form>
          </details>
        </>
      ) : null}

      {actor.kind === "staff" && staffTeamView ? (
        <>
          <p className="mb-4 font-sans text-sm">
            <Link
              href={projectStaffHref(basePath, {
                term: staffNav?.term,
                section: staffNav?.section,
                filter: staffNav?.filter,
              })}
            >
              ← All teams
            </Link>
          </p>
          <ProjectChecklistPanel
            key={staffTeamView.teamKey}
            mode="staff"
            checklists={checklists}
            initialOption={staffTeamView.option}
            submission={staffTeamView}
            initialReview={staffTeamView.staffReview ?? emptyStaffReview()}
          />
        </>
      ) : null}

      {actor.kind === "student" ? (
        <ProjectChecklistPanel
          mode="student"
          checklists={checklists}
          initialOption={initialOption}
          submission={studentTeam}
          canPersist={actor.canPersist}
          classmates={classmates}
          self={{
            name: actor.identity.name ?? "You",
            email: normalizeProjectEmail(actor.identity.rosterEmail ?? actor.identity.email ?? ""),
          }}
        />
      ) : null}

      {actor.kind === "signed_out" || actor.kind === "blocked" ? (
        <ProjectChecklistPanel
          mode="readonly"
          checklists={checklists}
          initialOption={initialOption}
          submission={null}
        />
      ) : null}

      <CourseInfoFooter current="/project" />
    </article>
  );
}
