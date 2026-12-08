/**
 * Checker versions stored with every saved check run and shown in the staff
 * export.
 *
 * Bump the rules version whenever a check changes what it passes or fails.
 * A1 history:
 *   v1: rules through Oct 7, 2026 (stored results did not record a version).
 *   v2: wd-* ids are optional (structure fallbacks, "Needs TA review"),
 *       Lab 4/5 links by href, TOC read on /labs/lab1, Assignments list must
 *       contain links, unreachable deploys are "Needs re-check". Before
 *       merge (PR #209 QA): an id counts only with real content, structure
 *       is read on one page (never summed, never the home page), template
 *       boilerplate is ignored, a 404 page fails its items, TA review keeps
 *       points only behind its core item, and the Assignments list needs
 *       at least one assignment link with text (three recommended, never
 *       required). A miss on a page that couldn't
 *       be opened (timeout, 5xx, login wall), including any Lab page, is a
 *       re-check with points kept; it is never graded against other pages.
 */
export const A1_CHECKER_RULES_VERSION = "a1-rules-v2";
/**
 * A2 history:
 *   v2: lab rows judged from the compiled CSS; ids never read.
 *   v3: Kambaz rows judged from the compiled CSS of the crawled screens
 *       (they were manual); a screen with some of its styling is Needs TA
 *       review, one with none fails; People off the book's route is review
 *       only when the other Kambaz screens are real.
 *   v4: the GitHub URL item accepts any URL of the student's repository
 *       (root or any branch); it no longer has to be …/tree/a2 (Jose,
 *       Oct 19, 2026). The Vercel a2 preview rule is unchanged.
 *   v5: the Vercel item accepts any working Vercel deployment URL; the
 *       branch preview URL is an example, not a requirement (Jose,
 *       Dec 7, 2026).
 */
export const A2_CHECKER_RULES_VERSION = "a2-rules-v5";
/**
 * A3 history:
 *   v1: structure-only checks (no ids, no fixed text), cross-screen
 *       consistency for Kambaz, path-parameter probes, Needs re-check for
 *       pages that couldn't be opened.
 *   v2: the GitHub URL item accepts any URL of the student's repository
 *       (root or any branch), same rule as A2 v4.
 */
export const A3_CHECKER_RULES_VERSION = "a3-rules-v5";
/**
 * A4 history:
 *   v1: structure-only checks on the first (signed-out) render: Lab 4
 *       state widgets, path-parameter probes, Dashboard CRUD controls,
 *       Modules controls, and the signed-out account screens.
 *   v2: turned on for URL submit. Checked against the current Chapter 4
 *       (store-based components, CourseCard course prop, ModuleEditor owns
 *       + Module, FaCheckCircle); lowercase routes as A3.
 *   v3: a signed-out course card still counts when its link stays on
 *       /dashboard. The card needs a heading or an image and a button;
 *       sidebar links to /dashboard are not cards. Links to the same
 *       /courses/<id>/home still count once.
 */
export const A4_CHECKER_RULES_VERSION = "a4-rules-v3";
/**
 * A5 history:
 *   v1: Lab pages graded on structure; the student's Node server (found
 *       from the Lab 5 links) graded on read-only GET routes with the
 *       checker's own numbers; Next.js Route Handlers on the deploy.
 *       Turned on for URL submit (Jose, Nov 20, 2026). Due Sunday,
 *       November 29, 2026 at 11:59pm ET.
 */
export const A5_CHECKER_RULES_VERSION = "a5-rules-v1";
/**
 * A6 history:
 *   v1: Lab 6 page on structure; the Node server (from Lab 6 links, Lab 5
 *       links, or the Labs server-root link) graded on /lab6/status and on
 *       read-only collection queries. Writes run only after status reports
 *       Mongo, and only for a `kambaz-a6-check-` record that is deleted
 *       before the item returns. A 5xx or a dropped connection during a
 *       create, update, or delete keeps the points as a re-check and still
 *       tries to delete the probe record. Turned on for URL submit
 *       (Jose, Dec 2, 2026).
 *   v2: a sleeping server gets a longer wake (40 s per try, 90 s, all linked
 *       hosts at once) and a timeout or 502/503/504 is asked again before
 *       it counts. A todo update may be PUT /lab6/todos/:id or PUT
 *       /lab6/todos with the id in the body, and ?completed=false only has to
 *       answer (the book teaches no filter; ?completed=true is still checked)
 *       (Piazza @149, Dec 3, 2026).
 *   v3: Modules by course also reads the book's seed course ids (RS101–
 *       RS106) after the listed courses, so deleting the seed courses while
 *       testing (their modules still in the modules collection) does not
 *       fail a correct route (Piazza CS4550-01 @160, Dec 6, 2026).
 *   v4: the Vercel item accepts any working Vercel deployment URL; the
 *       branch preview URL is an example, not a requirement (Jose,
 *       Dec 7, 2026, as for A2).
 */
export const A6_CHECKER_RULES_VERSION = "a6-rules-v4";

/** Short commit of the running deployment, when Vercel provides it. */
export function deployedCommit(env: Record<string, string | undefined> = process.env): string {
  return (env.VERCEL_GIT_COMMIT_SHA ?? env.NEXT_PUBLIC_VERCEL_GIT_COMMIT_SHA ?? "")
    .trim()
    .slice(0, 7);
}

/** `a1-rules-v2+abc1234` (or just the rules version off Vercel). */
export function checkerVersionLabel(
  rulesVersion: string,
  env: Record<string, string | undefined> = process.env,
): string {
  const commit = deployedCommit(env);
  return commit ? `${rulesVersion}+${commit}` : rulesVersion;
}
