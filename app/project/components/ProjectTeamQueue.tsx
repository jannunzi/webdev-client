import Link from "next/link";
import { projectChecklistHref } from "@/lib/project/links";
import type { ProjectOption } from "@/lib/project/types";

export type ProjectTeamRow = {
  teamKey: string;
  option: ProjectOption;
  names: string[];
  section: string;
  updatedAt: string;
  percent: number | null;
  earnedPoints: number | null;
  totalPoints: number | null;
  released: boolean;
  reviewedByEmail: string;
};

const OPTION_LABEL: Record<ProjectOption, string> = {
  quizzes: "Quizzes",
  pazza: "Pazza",
  "open-ended": "Open-ended",
};

function formatWhen(iso: string): string {
  const date = new Date(iso);
  return Number.isNaN(date.getTime())
    ? ""
    : date.toLocaleString("en-US", { timeZone: "America/New_York" });
}

/** Staff-only list of every team's submission. Open one to grade the demo. */
export default function ProjectTeamQueue({
  rows,
  currentOption,
}: {
  rows: ProjectTeamRow[];
  currentOption: ProjectOption;
}) {
  const sorted = [...rows].sort((a, b) => {
    const mine = Number(b.option === currentOption) - Number(a.option === currentOption);
    return mine !== 0 ? mine : a.names.join().localeCompare(b.names.join());
  });
  return (
    <section aria-labelledby="project-teams" className="mb-8 font-sans">
      <h2 id="project-teams" className="mb-1 text-xl font-semibold">
        Teams (staff)
      </h2>
      <p className="mb-3 text-sm text-neutral-700">
        Open a team to check requirements, adjust points, add comments, and see
        the computed project grade. {rows.length} team
        {rows.length === 1 ? "" : "s"} submitted.
      </p>
      {rows.length === 0 ? (
        <p className="text-sm text-neutral-600">No team has submitted yet.</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-neutral-400">
                <th className="py-2 pr-3">Team</th>
                <th className="py-2 pr-3">Option</th>
                <th className="py-2 pr-3">Section</th>
                <th className="py-2 pr-3">Submitted (ET)</th>
                <th className="py-2 pr-3">Grade</th>
                <th className="py-2 pr-3">Shown to team</th>
              </tr>
            </thead>
            <tbody>
              {sorted.map((row) => (
                <tr key={row.teamKey} className="border-b border-neutral-200 align-top">
                  <td className="py-2 pr-3">
                    <Link href={projectChecklistHref(row.option, row.teamKey)}>
                      {row.names.join(", ") || "Unnamed team"}
                    </Link>
                  </td>
                  <td className="py-2 pr-3">{OPTION_LABEL[row.option]}</td>
                  <td className="py-2 pr-3">{row.section || "—"}</td>
                  <td className="py-2 pr-3">{formatWhen(row.updatedAt)}</td>
                  <td className="py-2 pr-3">
                    {row.percent === null
                      ? "Not graded"
                      : `${row.earnedPoints} / ${row.totalPoints} (${row.percent}%)`}
                  </td>
                  <td className="py-2 pr-3">{row.released ? "Yes" : "No"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
