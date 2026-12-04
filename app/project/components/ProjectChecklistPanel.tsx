"use client";

import { useMemo, useState, useTransition } from "react";
import {
  saveProjectSelfCheck,
  saveProjectStaffReview,
  saveProjectTeamSubmission,
} from "../checklist-actions";
import {
  computeProjectGrade,
  effectivePoints,
  emptyStaffReview,
} from "@/lib/project/checklist";
import { formatParticipants } from "@/lib/project/submission";
import type {
  ProjectChecklist,
  ProjectChecklistItem,
  ProjectOption,
  ProjectStaffReview,
  ProjectSubmissionView,
} from "@/lib/project/types";

type PanelMode = "student" | "staff" | "readonly";

type PanelProps = {
  mode: PanelMode;
  option: ProjectOption;
  checklist: ProjectChecklist;
  submission: ProjectSubmissionView | null;
  initialReview?: ProjectStaffReview;
  canPersist?: boolean;
  defaultParticipant?: string;
};

const inputClass =
  "w-full rounded border border-neutral-400 bg-white px-2 py-1 text-sm";

function formatPoints(value: number): string {
  return String(Math.round(value * 100) / 100);
}

export default function ProjectChecklistPanel({
  mode,
  option,
  checklist,
  submission,
  initialReview,
  canPersist = true,
  defaultParticipant = "",
}: PanelProps) {
  const [frontendUrl, setFrontendUrl] = useState(submission?.frontendUrl ?? "");
  const [backendUrl, setBackendUrl] = useState(submission?.backendUrl ?? "");
  const [frontendRepoUrl, setFrontendRepoUrl] = useState(
    submission?.frontendRepoUrl ?? "",
  );
  const [backendRepoUrl, setBackendRepoUrl] = useState(
    submission?.backendRepoUrl ?? "",
  );
  const [participantsText, setParticipantsText] = useState(
    submission ? formatParticipants(submission.participants) : "",
  );
  const [selfChecked, setSelfChecked] = useState<string[]>(
    submission?.selfChecked ?? [],
  );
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
    if (hasSubmission && canPersist) {
      startTransition(async () => {
        await saveProjectSelfCheck({ option, selfChecked: next });
      });
    }
  }

  function submitTeam(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage(null);
    startTransition(async () => {
      const result = await saveProjectTeamSubmission({
        option,
        frontendUrl,
        backendUrl,
        frontendRepoUrl,
        backendRepoUrl,
        participantsText,
        selfChecked,
      });
      if (!result.ok) {
        setMessage({ kind: "error", text: result.message });
        return;
      }
      setHasSubmission(true);
      setParticipantsText(formatParticipants(result.submission.participants));
      setMessage({
        kind: "ok",
        text: result.persisted
          ? "Submitted. You can update these links any time before your demo."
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
        ["Frontend deployed URL", submission.frontendUrl],
        ["Backend deployed URL", submission.backendUrl],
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
            One submission per team. Submit from any one team member&apos;s
            account and list everyone on the team; teammates who sign in with
            a listed email see and can update the same submission. All four
            links are required (use the same repository URL twice if your
            frontend and backend share one repository).
          </p>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block text-sm">
              Frontend deployed URL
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
              Backend deployed URL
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
          <label className="mt-3 block text-sm">
            Team members (up to 5, one per line as &quot;Name &lt;email&gt;&quot;).
            You are added automatically.
            <textarea
              className={`${inputClass} min-h-24`}
              placeholder={`${defaultParticipant || "Your Name"}\nTeammate Name <teammate.n@northeastern.edu>`}
              value={participantsText}
              onChange={(event) => setParticipantsText(event.target.value)}
            />
          </label>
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
        <p className="mb-4 text-sm text-neutral-700">
          Sign in to submit your links and team. You can read the requirement
          checklist below without an account.
        </p>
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
          aria-label="Your project grade"
          className="mb-6 rounded-lg border-2 border-green-700 bg-green-50 p-4"
        >
          <h2 className="mt-0 mb-1 text-lg font-semibold">
            Project grade: {formatPoints(teamGrade.earnedPoints)} /{" "}
            {formatPoints(teamGrade.totalPoints)} ({formatPoints(teamGrade.percent)}%)
          </h2>
          <p className="my-1 text-sm">
            Set by your TA or instructor during the demo.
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

      <h2 className="mb-1 text-xl font-semibold">Requirement checklist</h2>
      <p className="mt-0 mb-4 text-sm text-neutral-700">
        {mode === "staff"
          ? "Staff checks decide the grade. The team's own self-check is shown as a small mark."
          : mode === "student"
            ? "Your checks are a self-check to prepare for the demo. They do not count toward the grade. Staff check each requirement during the demo."
            : "Teams use this list to prepare for the demo."}
      </p>

      {checklist.sections.map((section) => (
        <details
          key={section.id}
          open={mode === "staff" || section.id.endsWith("-section-1")}
          className="mb-3 rounded border border-neutral-300 bg-white"
        >
          <summary className="cursor-pointer px-3 py-2 text-sm font-semibold">
            {section.title}{" "}
            <span className="font-normal text-neutral-600">
              (
              {mode === "staff"
                ? section.items.filter((item) => !item.isGroup && staffChecked.has(item.id)).length
                : section.items.filter((item) =>
                      !item.isGroup &&
                      (mode === "student" ? selfCheckedSet : new Set<string>()).has(item.id),
                    ).length}
              /{section.items.filter((item) => !item.isGroup).length})
            </span>
          </summary>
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
                        {selfCheckedSet.has(item.id) ? (
                          <span
                            className="ml-2 text-xs text-neutral-500"
                            title="The team checked this themselves"
                          >
                            (team ✓)
                          </span>
                        ) : null}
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
                ) : mode === "student" ? (
                  <div>
                    <label className="flex items-start gap-2">
                      <input
                        type="checkbox"
                        className="mt-1"
                        checked={selfCheckedSet.has(item.id)}
                        onChange={() => toggleSelf(item)}
                      />
                      <span className="flex-1">{item.text}</span>
                      {teamReview ? (
                        <span
                          className="text-xs text-neutral-700"
                          aria-label={
                            teamChecked.has(item.id) ? "Staff checked" : "Staff did not check"
                          }
                        >
                          {teamChecked.has(item.id) ? "✅ staff" : "⬜ staff"}
                        </span>
                      ) : null}
                    </label>
                    {teamReview?.comments[item.id] ? (
                      <p className="my-1 ml-6 text-xs text-neutral-700">
                        Staff: {teamReview.comments[item.id]}
                      </p>
                    ) : null}
                  </div>
                ) : (
                  <p className="m-0">☐ {item.text}</p>
                )}
              </li>
            ))}
          </ul>
        </details>
      ))}
    </div>
  );
}
