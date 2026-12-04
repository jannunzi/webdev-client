/**
 * Class names for the staff dropdown bar. Shared by the assignment grader
 * (StaffGraderNav) and the project checklist (ProjectStaffNav) so both look
 * and size the same.
 */

/** Closed dropdown. Tailwind only; no size and no multiple. */
export const staffSelectClass =
  "mt-1 box-border block h-10 w-full truncate rounded border border-neutral-400 bg-white px-3 font-normal";

/** Previous / Next buttons. */
export const staffNavButtonClass =
  "h-10 shrink-0 rounded border border-neutral-800 bg-white px-3 text-sm hover:bg-neutral-50 disabled:opacity-50";

export const staffNavSectionClass =
  "mb-6 rounded-lg border border-sky-300 bg-sky-50 p-4 font-sans shadow-sm";
