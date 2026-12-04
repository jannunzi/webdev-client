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
  emailsOnOtherTeams,
  normalizeProjectEmail,
  studentVisibleReview,
  toProjectSubmissionView,
  type ProjectSubmissionDoc,
} from "@/lib/project/submission";
import { projectSubmissionStore } from "@/lib/project/submissions";
import type {
  ProjectChecklist,
  ProjectClassmate,
  ProjectOption,
  ProjectSubmissionView,
} from "@/lib/project/types";
import { resolveProjectActor } from "../checklist-auth";
import ProjectChecklistPanel from "./ProjectChecklistPanel";
import ProjectOptionNav from "./ProjectOptionNav";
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

const NOTICE_CLASS =
  "mb-4 rounded border border-amber-400 bg-amber-50 p-3 font-sans text-sm text-neutral-900";

/**
 * The project submission and rubric page. Students pick their project,
 * submit links and same-section teammates, and self-check. Staff see every
 * team and grade one team at a time (open by ?team= or any member's
 * ?student=email); the grade is shared by the whole team.
 */
export default async function ProjectChecklistView({
  initialOption,
  team,
  student,
}: {
  initialOption: ProjectOption | null;
  team?: string;
  student?: string;
}) {
  const checklists = allChecklists();
  const actor = await resolveProjectActor();
  let notice: string | null = null;
  let staffRows: ProjectTeamRow[] = [];
  let staffTeam: ProjectSubmissionView | null = null;
  let studentTeam: ProjectSubmissionView | null = null;
  let classmates: ProjectClassmate[] = [];

  if (actor.kind === "signed_out" || actor.kind === "blocked") {
    notice = actor.message;
  } else if (isAssignmentProgressConfigured()) {
    try {
      const store = await projectSubmissionStore();
      const docs = await store.list();
      if (actor.kind === "staff") {
        staffRows = docs.map(teamRow);
        let found: ProjectSubmissionDoc | null = null;
        if (team) found = docs.find((doc) => doc.teamId === team) ?? null;
        else if (student) {
          const email = normalizeProjectEmail(student);
          found =
            docs.find((doc) => doc.participants.some((person) => person.email === email)) ??
            null;
        }
        if (found) staffTeam = toProjectSubmissionView(found, { includeStaffReview: true });
        else if (team || student) notice = "No team submission found for that team or student.";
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
            every teammate sees the same submission. During the demo the TA or
            instructor checks each rubric item; only their checks count, and
            the whole team gets the same grade.
          </p>
        }
      />
      <ProjectOptionNav current={initialOption ?? "hub"} />

      {notice ? (
        <p role="status" className={NOTICE_CLASS}>
          {notice}
        </p>
      ) : null}

      {actor.kind === "staff" && !staffTeam ? (
        <>
          <form method="get" className="mb-4 flex flex-wrap items-end gap-2 font-sans text-sm">
            <label className="block">
              Open a student&apos;s team by email
              <input
                name="student"
                type="email"
                className="ml-2 rounded border border-neutral-400 px-2 py-1"
                placeholder="student@northeastern.edu"
              />
            </label>
            <button
              type="submit"
              className="rounded border border-neutral-800 px-3 py-1"
            >
              Open
            </button>
          </form>
          <ProjectTeamQueue rows={staffRows} currentOption={initialOption ?? "quizzes"} />
        </>
      ) : null}

      {actor.kind === "staff" && staffTeam ? (
        <>
          <p className="mb-4 font-sans text-sm">
            <Link href={initialOption ? projectChecklistHref(initialOption) : `${PROJECT_BASE_PATH}/checklist`}>
              ← All teams
            </Link>
          </p>
          <ProjectChecklistPanel
            key={staffTeam.teamKey}
            mode="staff"
            checklists={checklists}
            initialOption={staffTeam.option}
            submission={staffTeam}
            initialReview={staffTeam.staffReview ?? emptyStaffReview()}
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
