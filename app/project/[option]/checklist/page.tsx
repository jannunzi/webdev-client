import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import CourseInfoFooter from "@/app/course-info/CourseInfoFooter";
import CourseInfoHeader from "@/app/course-info/CourseInfoHeader";
import { isAssignmentProgressConfigured } from "@/lib/config";
import {
  computeProjectGrade,
  emptyStaffReview,
  isProjectOption,
  projectChecklistFor,
} from "@/lib/project/checklist";
import { projectChecklistHref, PROJECT_BASE_PATH } from "@/lib/project/links";
import {
  studentVisibleReview,
  toProjectSubmissionView,
  type ProjectSubmissionDoc,
} from "@/lib/project/submission";
import { projectSubmissionStore } from "@/lib/project/submissions";
import type { ProjectSubmissionView } from "@/lib/project/types";
import ProjectChecklistPanel from "../../components/ProjectChecklistPanel";
import ProjectOptionNav from "../../components/ProjectOptionNav";
import ProjectTeamQueue, {
  type ProjectTeamRow,
} from "../../components/ProjectTeamQueue";
import { resolveProjectActor } from "../../checklist-auth";
import { getProjectDoc } from "../../docs";

export const dynamic = "force-dynamic";

type PageProps = {
  params: Promise<{ option: string }>;
  searchParams: Promise<{ team?: string }>;
};

export async function generateMetadata({
  params,
}: PageProps): Promise<Metadata> {
  const { option } = await params;
  const doc = getProjectDoc(option);
  return {
    title: doc
      ? `${doc.title} checklist — Final Project`
      : "Final Project checklist",
  };
}

function teamRow(doc: ProjectSubmissionDoc): ProjectTeamRow {
  const checklist = projectChecklistFor(doc.option);
  const review = doc.staffReview;
  const grade =
    checklist && review ? computeProjectGrade(checklist, review) : null;
  return {
    teamKey: doc.clerkUserId,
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

export default async function ProjectChecklistPage({
  params,
  searchParams,
}: PageProps) {
  const { option } = await params;
  const { team } = await searchParams;
  if (!isProjectOption(option)) notFound();
  const doc = getProjectDoc(option);
  const checklist = projectChecklistFor(option);
  if (!doc || !checklist) notFound();

  const actor = await resolveProjectActor();
  let notice: string | null = null;
  let staffRows: ProjectTeamRow[] = [];
  let staffTeam: ProjectSubmissionView | null = null;
  let staffTeamChecklistOption = option;
  let studentSubmission: ProjectSubmissionView | null = null;
  let studentOtherOption: string | null = null;

  if (actor.kind === "signed_out" || actor.kind === "blocked") {
    notice = actor.message;
  } else if (isAssignmentProgressConfigured()) {
    try {
      const store = await projectSubmissionStore();
      if (actor.kind === "staff") {
        const docs = await store.list();
        staffRows = docs.map(teamRow);
        if (team) {
          const found = docs.find((entry) => entry.clerkUserId === team);
          if (found) {
            staffTeam = toProjectSubmissionView(found, { includeStaffReview: true });
            staffTeamChecklistOption = found.option;
          } else {
            notice = "That team has no submission.";
          }
        }
      } else {
        const found =
          (await store.find(actor.userId)) ??
          (await store.findByParticipantEmails(actor.emails));
        if (found) {
          const view = toProjectSubmissionView(found, { includeStaffReview: false });
          const visible = studentVisibleReview(found.staffReview);
          if (found.option === option) {
            studentSubmission = visible ? { ...view, staffReview: visible } : view;
          } else {
            studentOtherOption = found.option;
          }
        }
      }
    } catch (error) {
      console.error(
        "project checklist load failed",
        error instanceof Error ? error.message : error,
      );
      notice = "Could not load submissions right now. Reload in a moment.";
    }
  }

  const activeChecklist =
    staffTeam && staffTeamChecklistOption !== option
      ? projectChecklistFor(staffTeamChecklistOption)
      : checklist;

  return (
    <article className="page-content">
      <p className="mb-4 font-sans text-sm">
        <Link href={PROJECT_BASE_PATH}>← Final Project</Link>
        {" · "}
        <Link href={`${PROJECT_BASE_PATH}/${option}`}>{doc.title} requirements</Link>
      </p>
      <CourseInfoHeader
        title={`${doc.title} — Project checklist`}
        lede={
          <p className="mt-4 text-[1.05rem] text-neutral-800">
            Submit your frontend and backend links and your team, and check off
            each requirement before your demo. The TA or instructor checks the
            requirements during your demo; only their checks count toward your
            project grade.
          </p>
        }
      />
      <ProjectOptionNav current={doc.slug} />

      {notice ? (
        <p
          role="status"
          className="mb-4 rounded border border-amber-400 bg-amber-50 p-3 font-sans text-sm text-neutral-900"
        >
          {notice}
        </p>
      ) : null}

      {actor.kind === "staff" && !staffTeam ? (
        <ProjectTeamQueue rows={staffRows} currentOption={option} />
      ) : null}

      {actor.kind === "staff" && staffTeam && activeChecklist ? (
        <>
          <p className="mb-4 font-sans text-sm">
            <Link href={projectChecklistHref(option)}>← All teams</Link>
          </p>
          <ProjectChecklistPanel
            key={staffTeam.teamKey}
            mode="staff"
            option={staffTeamChecklistOption}
            checklist={activeChecklist}
            submission={staffTeam}
            initialReview={staffTeam.staffReview ?? emptyStaffReview()}
          />
        </>
      ) : null}

      {actor.kind === "student" ? (
        <>
          {studentOtherOption ? (
            <p
              role="status"
              className="mb-4 rounded border border-amber-400 bg-amber-50 p-3 font-sans text-sm text-neutral-900"
            >
              Your team already submitted under another project option. Submitting
              here moves your team to {doc.title}.{" "}
              <Link href={projectChecklistHref(studentOtherOption as typeof option)}>
                Open that checklist
              </Link>
            </p>
          ) : null}
          <ProjectChecklistPanel
            mode="student"
            option={option}
            checklist={checklist}
            submission={studentSubmission}
            canPersist={actor.canPersist}
            defaultParticipant={actor.identity.name ?? ""}
          />
        </>
      ) : null}

      {actor.kind === "signed_out" || actor.kind === "blocked" ? (
        <ProjectChecklistPanel
          mode="readonly"
          option={option}
          checklist={checklist}
          submission={null}
        />
      ) : null}

      <CourseInfoFooter current="/project" />
    </article>
  );
}
