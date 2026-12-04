"use client";

import { useMemo, useState, useTransition } from "react";
import {
  previewProjectTeamSubmission,
  saveProjectStaffReview,
  saveProjectTeamSubmission,
} from "../checklist-actions";
import {
  computeProjectGrade,
  effectivePoints,
  emptyStaffReview,
} from "@/lib/project/checklist";
import { PRACTICE_CHECKLIST_LABEL } from "@/lib/project/grade-access";
import type {
  ProjectChecklist,
  ProjectChecklistItem,
  ProjectClassmate,
  ProjectOption,
  ProjectStaffReview,
  ProjectSubmissionView,
} from "@/lib/project/types";

type PanelMode = "student" | "staff" | "readonly";

type PanelProps = {
  mode: PanelMode;
  /** Rubric per project option; the form can switch between them. */
  checklists: Record<ProjectOption, ProjectChecklist>;
  initialOption: ProjectOption | null;
  submission: ProjectSubmissionView | null;
  initialReview?: ProjectStaffReview;
  canPersist?: boolean;
  /** Same-section students from the course roster (student mode). */
  classmates?: ProjectClassmate[];
  /** The signed-in student, always on their own team. */
  self?: { name: string; email: string };
  /** Staff preview: the student (email) whose form this shows. Never saves. */
  previewAs?: string;
};

const OPTION_LABELS: Record<ProjectOption, string> = {
  quizzes: "Kambaz Quizzes",
  pazza: "Kambaz Pazza",
  "open-ended": "Open-Ended Web Application",
};

const OPTION_ORDER: ProjectOption[] = ["quizzes", "pazza", "open-ended"];

const inputClass =
  "w-full rounded border border-neutral-400 bg-white px-2 py-1 text-sm";

function formatPoints(value: number): string {
  return String(Math.round(value * 100) / 100);
}

export default function ProjectChecklistPanel({
  mode,
  checklists,
  initialOption,
  submission,
  initialReview,
  canPersist = true,
  classmates = [],
  self,
  previewAs,
}: PanelProps) {
  const [option, setOption] = useState<ProjectOption | null>(
    submission?.option ?? initialOption,
  );
  const checklist = checklists[option ?? "quizzes"];
  const [memberEmails, setMemberEmails] = useState<string[]>(
    (submission?.participants ?? [])
      .map((person) => person.email ?? "")
      .filter((email) => email && email !== self?.email),
  );
  const [memberFilter, setMemberFilter] = useState("");
  const [frontendUrl, setFrontendUrl] = useState(submission?.frontendUrl ?? "");
  const [backendUrl, setBackendUrl] = useState(submission?.backendUrl ?? "");
  const [frontendRepoUrl, setFrontendRepoUrl] = useState(
    submission?.frontendRepoUrl ?? "",
  );
  const [backendRepoUrl, setBackendRepoUrl] = useState(
    submission?.backendRepoUrl ?? "",
  );
  const [selfChecked, setSelfChecked] = useState<string[]>([]);
  const [hasSubmission, setHasSubmission] = useState(submission !== null);
  const [review, setReview] = useState<ProjectStaffReview>(
    initialReview ?? emptyStaffReview(),
  );
  const [dirty, setDirty] = useState(false);
  const [message, setMessage] = useState<{ kind: "ok" | "error"; text: string } | null>(null);
  const [pending, startTransition] = useTransition();

  const grade = useMemo(
    () => computeProjectGrade(checklist, review),
    [checklist, review],
  );
  const staffChecked = useMemo(() => new Set(review.checked), [review.checked]);
  const selfCheckedSet = useMemo(() => new Set(selfChecked), [selfChecked]);
  const teamReview = mode === "student" ? submission?.staffReview : undefined;
  const teamChecked = useMemo(
    () => new Set(teamReview?.checked ?? []),
    [teamReview],
  );
  const teamGrade = useMemo(
    () => (teamReview ? computeProjectGrade(checklist, teamReview) : null),
    [checklist, teamReview],
  );
  const practiceGrade = useMemo(
    () => computeProjectGrade(checklist, { ...emptyStaffReview(), checked: selfChecked }),
    [checklist, selfChecked],
  );
  const showPractice = mode === "student" || mode === "readonly";

  function updateReview(patch: Partial<ProjectStaffReview>) {
    setReview((current) => ({ ...current, ...patch }));
    setDirty(true);
    setMessage(null);
  }

  function toggleStaff(item: ProjectChecklistItem) {
    const next = staffChecked.has(item.id)
      ? review.checked.filter((id) => id !== item.id)
      : [...review.checked, item.id];
    updateReview({ checked: next });
  }

  function setPoints(item: ProjectChecklistItem, raw: string) {
    const overrides = { ...review.pointOverrides };
    const value = Number(raw);
    if (raw.trim() === "" || !Number.isFinite(value) || value === item.points) {
      delete overrides[item.id];
    } else {
      overrides[item.id] = value;
    }
    updateReview({ pointOverrides: overrides });
  }

  function setComment(item: ProjectChecklistItem, text: string) {
    updateReview({ comments: { ...review.comments, [item.id]: text } });
  }

  function toggleSelf(item: ProjectChecklistItem) {
    const next = selfCheckedSet.has(item.id)
      ? selfChecked.filter((id) => id !== item.id)
      : [...selfChecked, item.id];
    setSelfChecked(next);
  }

  function submitTeam(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage(null);
    if (!option) {
      setMessage({ kind: "error", text: "Pick your project first." });
      return;
    }
    startTransition(async () => {
      const payload = {
        option,
        frontendUrl,
        backendUrl,
        frontendRepoUrl,
        backendRepoUrl,
        participantEmails: memberEmails,
      };
      const result = previewAs
        ? await previewProjectTeamSubmission({ ...payload, asEmail: previewAs })
        : await saveProjectTeamSubmission(payload);
      if (!result.ok) {
        setMessage({ kind: "error", text: result.message });
        return;
      }
      setHasSubmission(true);
      setMemberEmails(
        result.submission.participants
          .map((person) => person.email ?? "")
          .filter((email) => email && email !== self?.email),
      );
      setMessage({
        kind: "ok",
        text: result.persisted
          ? "Submitted. You can update these links any time before your demo."
          : previewAs
            ? "Preview only. These checks passed and nothing was saved."
            : "Checked only. Nothing was saved while you view as a student.",
      });
    });
  }

  function saveReview() {
    if (!submission) return;
    startTransition(async () => {
      const result = await saveProjectStaffReview({
        teamKey: submission.teamKey,
        review,
      });
      if (!result.ok) {
        setMessage({ kind: "error", text: result.message });
        return;
      }
      setReview(result.review);
      setDirty(false);
      setMessage({ kind: "ok", text: "Review saved." });
    });
  }

  const links: Array<[string, string]> = submission
    ? [
        ["Frontend live demo URL", submission.frontendUrl],
        ["Backend live URL", submission.backendUrl],
        ["Frontend GitHub repository", submission.frontendRepoUrl],
        ["Backend GitHub repository", submission.backendRepoUrl],
      ]
    : [];

  return (
    <div className="font-sans">
      {mode === "staff" && submission ? (
        <section
          aria-label="Team submission"
          className="mb-6 rounded-lg border border-neutral-300 bg-white p-4 shadow-sm"
        >
          <h2 className="mt-0 mb-2 text-lg font-semibold">
            {submission.participants.map((person) => person.name).join(", ")}
          </h2>
          <p className="my-1 text-sm text-neutral-700">
            Submitted by {submission.submitterName ?? "unknown"}
            {submission.submitterEmail ? ` (${submission.submitterEmail})` : ""}
            {submission.section ? ` · ${submission.section}` : ""} ·{" "}
            {new Date(submission.updatedAt).toLocaleString("en-US", {
              timeZone: "America/New_York",
            })}{" "}
            ET
          </p>
          <ul className="my-2 list-none space-y-1 p-0 text-sm">
            {links.map(([label, url]) => (
              <li key={label}>
                <strong>{label}:</strong>{" "}
                <a href={url} target="_blank" rel="noreferrer">
                  {url}
                </a>
              </li>
            ))}
          </ul>
          <p className="my-1 text-sm text-neutral-700">
            Team: {submission.participants
              .map((person) =>
                person.email ? `${person.name} <${person.email}>` : person.name,
              )
              .join("; ")}
          </p>
        </section>
      ) : null}

      {mode === "student" ? (
        <form
          onSubmit={submitTeam}
          className="mb-6 rounded-lg border border-neutral-300 bg-white p-4 shadow-sm"
        >
          <h2 className="mt-0 mb-1 text-lg font-semibold">Submit your project</h2>
          <p className="mt-0 mb-3 text-sm text-neutral-700">
            Only one team member submits. Add your teammates below; when they
            open this page they see and can update the same submission, and
            the whole team gets the same grade.
          </p>
          <fieldset className="mb-3 border-0 p-0">
            <legend className="mb-1 text-sm font-semibold">Project</legend>
            <div className="flex flex-wrap gap-x-5 gap-y-1">
              {OPTION_ORDER.map((value) => (
                <label key={value} className="flex items-center gap-2 text-sm">
                  <input
                    type="radio"
                    name="project-option"
                    value={value}
                    checked={option === value}
                    onChange={() => {
                      setOption(value);
                      setSelfChecked([]);
                    }}
                  />
                  {OPTION_LABELS[value]}
                </label>
              ))}
            </div>
          </fieldset>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block text-sm">
              Frontend live demo URL
              <input
                className={inputClass}
                type="url"
                required
                placeholder="https://your-app.vercel.app"
                value={frontendUrl}
                onChange={(event) => setFrontendUrl(event.target.value)}
              />
            </label>
            <label className="block text-sm">
              Backend live URL
              <input
                className={inputClass}
                type="url"
                required
                placeholder="https://your-api.onrender.com"
                value={backendUrl}
                onChange={(event) => setBackendUrl(event.target.value)}
              />
            </label>
            <label className="block text-sm">
              Frontend GitHub repository URL
              <input
                className={inputClass}
                type="url"
                required
                placeholder="https://github.com/you/frontend"
                value={frontendRepoUrl}
                onChange={(event) => setFrontendRepoUrl(event.target.value)}
              />
            </label>
            <label className="block text-sm">
              Backend GitHub repository URL
              <input
                className={inputClass}
                type="url"
                required
                placeholder="https://github.com/you/backend"
                value={backendRepoUrl}
                onChange={(event) => setBackendRepoUrl(event.target.value)}
              />
            </label>
          </div>
          <p className="mb-0 mt-1 text-xs text-neutral-600">
            Use the same repository URL twice if your frontend and backend
            share one repository.
          </p>
          <fieldset className="mt-3 border-0 p-0">
            <legend className="mb-1 text-sm font-semibold">
              Team members (up to 5, from your section)
            </legend>
            <p className="my-1 text-sm">
              {self ? `${self.name} (you)` : "You"}
              {memberEmails.length > 0
                ? `, ${memberEmails
                    .map(
                      (email) =>
                        classmates.find((person) => person.email === email)?.name ??
                        submission?.participants.find((person) => person.email === email)?.name ??
                        email,
                    )
                    .join(", ")}`
                : ""}
            </p>
            {classmates.length === 0 ? (
              <p className="my-1 text-xs text-neutral-600">
                No classmates found for your section on the course roster. Submit
                as a solo team, or ask staff on Piazza to refresh the roster.
              </p>
            ) : (
              <>
                <input
                  className={`${inputClass} mb-2`}
                  type="search"
                  placeholder="Filter classmates by name"
                  aria-label="Filter classmates by name"
                  value={memberFilter}
                  onChange={(event) => setMemberFilter(event.target.value)}
                />
                <ul className="m-0 max-h-56 list-none overflow-y-auto rounded border border-neutral-300 p-2">
                  {classmates
                    .filter((person) =>
                      person.name.toLowerCase().includes(memberFilter.trim().toLowerCase()),
                    )
                    .map((person) => {
                      const picked = memberEmails.includes(person.email);
                      const full = !picked && memberEmails.length >= 4;
                      const disabled = (person.onOtherTeam && !picked) || full;
                      return (
                        <li key={person.email}>
                          <label
                            className={`flex items-center gap-2 py-0.5 text-sm ${
                              disabled ? "text-neutral-400" : ""
                            }`}
                          >
                            <input
                              type="checkbox"
                              checked={picked}
                              disabled={disabled}
                              onChange={() =>
                                setMemberEmails(
                                  picked
                                    ? memberEmails.filter((email) => email !== person.email)
                                    : [...memberEmails, person.email],
                                )
                              }
                            />
                            {person.name}
                            {person.onOtherTeam && !picked ? " (already on a team)" : ""}
                          </label>
                        </li>
                      );
                    })}
                </ul>
              </>
            )}
          </fieldset>
          <div className="mt-3 flex items-center gap-3">
            <button
              type="submit"
              disabled={pending}
              className="rounded border border-neutral-800 bg-neutral-800 px-3 py-2 text-sm text-white disabled:opacity-60"
            >
              {hasSubmission ? "Update submission" : "Submit project"}
            </button>
            {pending ? <span className="text-sm">Saving…</span> : null}
          </div>
        </form>
      ) : null}

      {mode === "readonly" ? (
        <>
          <p className="mb-2 text-sm text-neutral-700">
            Sign in to submit your project, links and team. You can read each
            project&apos;s rubric below without an account.
          </p>
          <div className="mb-4 flex flex-wrap gap-x-5 gap-y-1" role="radiogroup" aria-label="Project">
            {OPTION_ORDER.map((value) => (
              <label key={value} className="flex items-center gap-2 text-sm">
                <input
                  type="radio"
                  name="project-option-view"
                  value={value}
                  checked={(option ?? "quizzes") === value}
                  onChange={() => setOption(value)}
                />
                {OPTION_LABELS[value]}
              </label>
            ))}
          </div>
        </>
      ) : null}

      {message ? (
        <p
          role="status"
          className={`mb-4 rounded border p-3 text-sm ${
            message.kind === "ok"
              ? "border-green-600 bg-green-50"
              : "border-red-500 bg-red-50"
          }`}
        >
          {message.text}
        </p>
      ) : null}

      {mode === "staff" ? (
        <section
          aria-label="Project grade"
          className="sticky top-0 z-10 mb-6 rounded-lg border-2 border-neutral-800 bg-white p-4 shadow"
        >
          <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
            <p className="m-0 text-2xl font-semibold" data-testid="project-grade">
              {formatPoints(grade.earnedPoints)} / {formatPoints(grade.totalPoints)}{" "}
              ({formatPoints(grade.percent)}%)
            </p>
            <p className="m-0 text-sm text-neutral-700">
              {grade.checkedCount} of {grade.leafCount} requirements checked
              {dirty ? " · unsaved changes" : ""}
            </p>
            <button
              type="button"
              onClick={saveReview}
              disabled={pending || !dirty}
              className="rounded border border-neutral-800 bg-neutral-800 px-3 py-2 text-sm text-white disabled:opacity-60"
            >
              {pending ? "Saving…" : "Save review"}
            </button>
          </div>
          <div className="mt-3 grid gap-3 sm:grid-cols-[8rem_1fr]">
            <label className="block text-sm">
              Adjustment (points)
              <input
                className={inputClass}
                type="number"
                step="0.5"
                value={review.adjustment}
                onChange={(event) =>
                  updateReview({ adjustment: Number(event.target.value) || 0 })
                }
              />
            </label>
            <label className="block text-sm">
              Adjustment reason
              <input
                className={inputClass}
                type="text"
                value={review.adjustmentReason}
                onChange={(event) =>
                  updateReview({ adjustmentReason: event.target.value })
                }
              />
            </label>
          </div>
          <label className="mt-3 block text-sm">
            Overall comment
            <textarea
              className={`${inputClass} min-h-16`}
              value={review.overallComment}
              onChange={(event) =>
                updateReview({ overallComment: event.target.value })
              }
            />
          </label>
          <label className="mt-3 flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={review.released}
              onChange={(event) => updateReview({ released: event.target.checked })}
            />
            Show the grade and comments to the team
          </label>
          {review.reviewedAt ? (
            <p className="mb-0 mt-2 text-xs text-neutral-600">
              Last saved by {review.reviewedByEmail ?? "staff"} on{" "}
              {new Date(review.reviewedAt).toLocaleString("en-US", {
                timeZone: "America/New_York",
              })}{" "}
              ET
            </p>
          ) : null}
        </section>
      ) : null}

      {mode === "student" && teamReview && teamGrade ? (
        <section
          aria-label="Official project grade"
          data-testid="official-project-grade"
          className="mb-6 rounded-lg border-2 border-green-700 bg-green-50 p-4"
        >
          <h2 className="mt-0 mb-1 text-lg font-semibold">
            Official project grade: {formatPoints(teamGrade.earnedPoints)} /{" "}
            {formatPoints(teamGrade.totalPoints)} ({formatPoints(teamGrade.percent)}%)
          </h2>
          <p className="my-1 text-sm">
            Set by your TA or instructor during the demo. This is the official
            grade. The practice checklist below is only a preview.
          </p>
          {teamReview.adjustment !== 0 ? (
            <p className="my-1 text-sm">
              Adjustment: {teamReview.adjustment > 0 ? "+" : ""}
              {teamReview.adjustment}
              {teamReview.adjustmentReason ? ` — ${teamReview.adjustmentReason}` : ""}
            </p>
          ) : null}
          {teamReview.overallComment ? (
            <p className="my-1 whitespace-pre-wrap text-sm">
              {teamReview.overallComment}
            </p>
          ) : null}
        </section>
      ) : null}

      {showPractice ? (
        <section
          aria-label="Practice checklist"
          data-testid="practice-checklist"
          className="mb-6 rounded-lg border border-amber-500 bg-amber-50 p-4"
        >
          <h2 className="mt-0 mb-1 text-lg font-semibold">{PRACTICE_CHECKLIST_LABEL}</h2>
          <p className="my-1 text-sm text-neutral-800" data-testid="practice-grade">
            Potential grade: {formatPoints(practiceGrade.earnedPoints)} /{" "}
            {formatPoints(practiceGrade.totalPoints)} ({formatPoints(practiceGrade.percent)}%)
            {" "}— not official
          </p>
          <p className="mb-0 mt-1 text-sm text-neutral-700">
            Tick the items below to see a potential score. These ticks stay in
            this browser only and are never saved. Only a TA or the instructor
            can edit and save the official grade during your demo.
          </p>
        </section>
      ) : null}

      <h2 className="mb-1 text-xl font-semibold">
        {OPTION_LABELS[checklist.option]} rubric ({formatPoints(checklist.totalPoints)} points)
      </h2>
      {mode === "student" && !option ? (
        <p className="mt-0 mb-2 text-sm font-semibold">
          Pick your project above to see its rubric.
        </p>
      ) : null}
      <p className="mt-0 mb-4 text-sm text-neutral-700">
        {mode === "staff"
          ? "Staff checks decide the official grade for the whole team. Save the review after the demo."
          : PRACTICE_CHECKLIST_LABEL + "."}
      </p>

      {checklist.sections.map((section) => (
        <details
          key={section.id}
          open
          className="mb-3 rounded border border-neutral-300 bg-white"
        >
          <summary className="cursor-pointer px-3 py-2 text-sm font-semibold">
            {section.title} — {formatPoints(section.points)} pts{" "}
            <span className="font-normal text-neutral-600">
              (
              {mode === "staff"
                ? section.items.filter((item) => !item.isGroup && staffChecked.has(item.id)).length
                : section.items.filter((item) =>
                      !item.isGroup &&
                      (mode === "student" ? selfCheckedSet : new Set<string>()).has(item.id),
                    ).length}
              /{section.items.filter((item) => !item.isGroup).length} checked)
            </span>
          </summary>
          <p className="m-0 px-3 text-xs text-neutral-600">
            Requirements:{" "}
            <a href={`/2026/fall/webdev/project/${checklist.option}`}>{section.cite}</a>
          </p>
          <ul className="m-0 list-none space-y-2 px-3 pb-3 pt-1">
            {section.items.map((item) => (
              <li
                key={item.id}
                style={{ marginLeft: `${item.depth * 1.25}rem` }}
                className="text-sm"
              >
                {item.isGroup ? (
                  <p className="m-0 font-medium text-neutral-800">{item.text}</p>
                ) : mode === "staff" ? (
                  <div>
                    <div className="flex items-start gap-2">
                      <input
                        id={item.id}
                        type="checkbox"
                        className="mt-1"
                        checked={staffChecked.has(item.id)}
                        onChange={() => toggleStaff(item)}
                      />
                      <label htmlFor={item.id} className="flex-1">
                        {item.text}
                      </label>
                      <label className="flex items-center gap-1 text-xs text-neutral-600">
                        pts
                        <input
                          className="w-16 rounded border border-neutral-400 px-1 py-0.5 text-sm"
                          type="number"
                          step="0.05"
                          min="0"
                          aria-label={`Points for ${item.text}`}
                          value={formatPoints(effectivePoints(item, review))}
                          onChange={(event) => setPoints(item, event.target.value)}
                        />
                      </label>
                    </div>
                    <input
                      className={`${inputClass} mt-1 ml-6 w-[calc(100%-1.5rem)]`}
                      type="text"
                      placeholder="Comment"
                      aria-label={`Comment on ${item.text}`}
                      value={review.comments[item.id] ?? ""}
                      onChange={(event) => setComment(item, event.target.value)}
                    />
                  </div>
                ) : (
                  <div>
                    <label className="flex items-start gap-2">
                      <input
                        type="checkbox"
                        className="mt-1"
                        checked={selfCheckedSet.has(item.id)}
                        onChange={() => toggleSelf(item)}
                      />
                      <span className="flex-1">{item.text}</span>
                      <span className="text-xs text-neutral-600">
                        {formatPoints(item.points)} pts
                      </span>
                      {teamReview ? (
                        <span
                          className="text-xs text-neutral-700"
                          aria-label={
                            teamChecked.has(item.id)
                              ? "Official staff check"
                              : "Official staff did not check"
                          }
                        >
                          {teamChecked.has(item.id) ? "✅ official" : "⬜ official"}
                        </span>
                      ) : null}
                    </label>
                    {teamReview?.comments[item.id] ? (
                      <p className="my-1 ml-6 text-xs text-neutral-700">
                        Official: {teamReview.comments[item.id]}
                      </p>
                    ) : null}
                  </div>
                )}
              </li>
            ))}
          </ul>
        </details>
      ))}
    </div>
  );
}
