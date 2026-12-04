"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  staffNavButtonClass,
  staffNavSectionClass,
  staffSelectClass,
} from "@/app/assignments/components/staff-nav-style";
import {
  adjacentProjectStudentKeys,
  countProjectStaffFilters,
  filterProjectQueueBySection,
  filterProjectQueueByStatus,
  findProjectStaffStudent,
  listProjectStaffSections,
  PROJECT_STAFF_FILTERS,
  projectStaffFilterLabel,
  projectStaffHref,
  projectStudentOptionLabel,
  resolveProjectSectionFilter,
  resolveProjectStaffFilter,
  type ProjectStaffFilter,
  type ProjectStaffRow,
  type ProjectStaffView,
  type ProjectTerm,
} from "@/lib/project/staff-queue";

/**
 * Term, Section, Show, Student and Previous / Next for staff, built like the
 * assignment grader (StaffGraderNav): same classes, same ?section= &filter=
 * &student= parameters. Term is the extra dropdown above Section.
 */
export default function ProjectStaffNav({
  basePath,
  terms,
  selectedTerm,
  queue,
  selectedKey,
  selectedSection,
  selectedFilter,
  view,
}: {
  basePath: string;
  terms: ProjectTerm[];
  selectedTerm: string;
  queue: ProjectStaffRow[];
  selectedKey?: string;
  selectedSection?: string;
  selectedFilter?: string;
  view: ProjectStaffView;
}) {
  const router = useRouter();
  const sections = listProjectStaffSections(queue);
  const section = resolveProjectSectionFilter(selectedSection, queue);
  const filter: ProjectStaffFilter = resolveProjectStaffFilter(selectedFilter);
  const sectionQueue = filterProjectQueueBySection(queue, section);
  const counts = countProjectStaffFilters(sectionQueue);
  const visible = filterProjectQueueByStatus(sectionQueue, filter);
  const { previous, next, index } = adjacentProjectStudentKeys(visible, selectedKey);
  const submitted = visible.filter((row) => row.hasSubmission).length;
  const selectedRow =
    findProjectStaffStudent(visible, selectedKey) ?? findProjectStaffStudent(queue, selectedKey);

  function go(
    key: string | null,
    nextSection = section,
    nextFilter: ProjectStaffFilter = filter,
    nextTerm = selectedTerm,
    nextView: ProjectStaffView = view,
  ) {
    router.push(
      projectStaffHref(basePath, {
        term: nextTerm,
        section: nextSection,
        student: key,
        filter: nextFilter,
        view: nextView,
      }),
    );
  }

  function onTermChange(value: string) {
    go(null, undefined, "all", value, "grade");
  }

  function onSectionChange(value: string) {
    const nextSection = value || undefined;
    const nextQueue = filterProjectQueueByStatus(
      filterProjectQueueBySection(queue, nextSection),
      filter,
    );
    const keep = findProjectStaffStudent(nextQueue, selectedKey)?.key ?? null;
    go(keep, nextSection, filter);
  }

  function onFilterChange(value: string) {
    const nextFilter = resolveProjectStaffFilter(value);
    const nextQueue = filterProjectQueueByStatus(sectionQueue, nextFilter);
    const keep = findProjectStaffStudent(nextQueue, selectedKey)?.key ?? null;
    go(keep, section, nextFilter);
  }

  const termLabel = terms.find((term) => term.id === selectedTerm)?.label ?? selectedTerm;

  return (
    <section className={staffNavSectionClass} aria-label="Staff project grading">
      <h2 className="mt-0 mb-1 text-lg font-semibold text-sky-950">Staff grading</h2>
      <p className="mt-0 mb-3 text-sm text-sky-950">
        {queue.length === 0
          ? `No roster students or team submissions for ${termLabel} yet.`
          : `${submitted} of ${visible.length} students are on a submitted team.${
              selectedKey && index >= 0
                ? ` Viewing ${index + 1} of ${visible.length}.`
                : " Select a student to open their team."
            }`}
      </p>
      <div className="flex flex-nowrap items-end gap-2">
        <label className="w-40 shrink-0 text-sm font-semibold">
          Term
          <select
            className={staffSelectClass}
            value={selectedTerm}
            onChange={(event) => onTermChange(event.target.value)}
          >
            {terms.map((term) => (
              <option key={term.id} value={term.id}>
                {term.label}
              </option>
            ))}
          </select>
        </label>
        <label className="w-52 shrink-0 text-sm font-semibold">
          Section
          <select
            className={staffSelectClass}
            value={section ?? ""}
            onChange={(event) => onSectionChange(event.target.value)}
          >
            <option value="">All sections</option>
            {sections.map((label) => (
              <option key={label} value={label}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <label htmlFor="project-staff-show-filter" className="w-52 shrink-0 text-sm font-semibold">
          Show
          <select
            id="project-staff-show-filter"
            className={staffSelectClass}
            value={filter}
            onChange={(event) => onFilterChange(event.target.value)}
          >
            {PROJECT_STAFF_FILTERS.map((id) => (
              <option key={id} value={id}>
                {projectStaffFilterLabel(id, counts[id])}
              </option>
            ))}
          </select>
        </label>
        <label className="min-w-0 flex-1 text-sm font-semibold">
          Student
          <select
            className={staffSelectClass}
            value={selectedKey ?? ""}
            onChange={(event) => go(event.target.value || null)}
          >
            <option value="">All teams</option>
            {visible.map((row) => (
              <option key={row.key} value={row.key}>
                {projectStudentOptionLabel(row)}
              </option>
            ))}
          </select>
        </label>
        <button
          type="button"
          className={staffNavButtonClass}
          disabled={!previous}
          onClick={() => go(previous)}
        >
          Previous
        </button>
        <button
          type="button"
          className={staffNavButtonClass}
          disabled={!next}
          onClick={() => go(next)}
        >
          Next
        </button>
      </div>
      {selectedRow ? (
        <div className="mt-3 flex flex-wrap items-center gap-2 text-sm text-sky-950">
          <span className="font-semibold">Showing:</span>
          <Link
            href={projectStaffHref(basePath, {
              term: selectedTerm,
              section,
              filter,
              student: selectedRow.key,
              view: "grade",
            })}
            aria-current={view === "grade" ? "page" : undefined}
            className={`rounded border px-3 py-1 no-underline ${
              view === "grade"
                ? "border-neutral-800 bg-neutral-800 text-white"
                : "border-neutral-400 bg-white text-neutral-900"
            }`}
          >
            Grade team
          </Link>
          <Link
            href={projectStaffHref(basePath, {
              term: selectedTerm,
              section,
              filter,
              student: selectedRow.key,
              view: "preview",
            })}
            aria-current={view === "preview" ? "page" : undefined}
            className={`rounded border px-3 py-1 no-underline ${
              view === "preview"
                ? "border-amber-800 bg-amber-800 text-white"
                : "border-neutral-400 bg-white text-neutral-900"
            }`}
          >
            Preview as this student
          </Link>
        </div>
      ) : null}
    </section>
  );
}
