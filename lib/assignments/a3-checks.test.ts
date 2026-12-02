/**
 * A3 checker against a student project built from the Chapter 3 listings
 * in book order with the reference JSON (fixtures/a3-student-build.json,
 * scripts stripped). Each variant edits that build the way a real
 * submission could differ; ids are used only to simulate removals, never
 * by the checks.
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { A3_RUBRIC } from "./a3";
import { A3_CHECKER, A3_SEED_PATHS, A3_VERIFY_PATHS } from "./a3-checker";
import { criterionCoverage, getChecker } from "./checkers";
import { latestResultByCriterion, runA3Checks } from "./checks";
import type { AssignmentCheckResult, HtmlFetchResult } from "./checks";
import { supportsUrlSubmission } from "./access";
import { formatPointsPercent } from "./grade";
import { stripWdIds } from "./html";
import { resolveNameQuery, studentNameVerdict } from "./names";

const ORIGIN = "https://webdev-client-git-a3-jane-doe.vercel.app";
const TREE = "https://github.com/jane-doe/webdev-client/tree/a3";

type Page = { status: number; html: string };
const BUILD: Record<string, Page> = JSON.parse(
  readFileSync(new URL("./fixtures/a3-student-build.json", import.meta.url), "utf8"),
);

const CRITERIA = A3_RUBRIC.groups.flatMap((group) => group.criteria);
const TOTAL = CRITERIA.reduce((sum, row) => sum + row.points, 0);

/** A page source: returns a page, or a fetch failure. */
type Serve = (path: string) => Page | HtmlFetchResult;
const fromBuild: Serve = (path) => BUILD[path] ?? { status: 404, html: "<html><body><h1>404</h1><p>This page could not be found.</p></body></html>" };

async function grade(serve: Serve): Promise<{ results: AssignmentCheckResult[]; points: number; failed: string[]; review: string[]; recheck: string[] }> {
  const results = await runA3Checks({
    githubUrl: TREE,
    vercelUrl: ORIGIN,
    nameQuery: resolveNameQuery({ firstName: "Jane", lastName: "Doe" }),
    probes: {
      getHtml: async (url) => {
        const path = new URL(url).pathname;
        const page = serve(path);
        if ("ok" in page) return page;
        if (page.status >= 200 && page.status < 300) {
          return { ok: true, status: page.status, finalUrl: ORIGIN + path, html: page.html };
        }
        return { ok: false, status: page.status, finalUrl: ORIGIN + path, html: page.html, code: "http_error", message: `HTTP ${page.status}` };
      },
      probeUrl: async () => ({ ok: true, status: 200 }),
    },
  });
  const byCriterion = latestResultByCriterion(results);
  let points = 0;
  const failed: string[] = [];
  const review: string[] = [];
  const recheck: string[] = [];
  for (const row of CRITERIA) {
    const result = byCriterion.get(row.id);
    if (result?.passed && !result.skipped) points += row.points;
    else failed.push(row.id);
    if (result?.needsReview) (/re-check/i.test(result.message) ? recheck : review).push(row.id);
  }
  return { results, points, failed, review, recheck };
}

/* ---------------------------- variant helpers ---------------------------- */

function removeElement(html: string, attribute: RegExp): string {
  const open = new RegExp(`<([a-zA-Z0-9]+)\\b[^>]*${attribute.source}[^>]*>`).exec(html);
  if (!open) throw new Error(`no element matching ${attribute}`);
  const tag = open[1];
  const re = new RegExp(`<(/?)${tag}\\b[^>]*>`, "gi");
  re.lastIndex = open.index + open[0].length;
  let depth = 1;
  let match: RegExpExecArray | null;
  while ((match = re.exec(html))) {
    if (!match[1] && /\/>$/.test(match[0])) continue;
    depth += match[1] ? -1 : 1;
    if (depth === 0) return html.slice(0, open.index) + html.slice(re.lastIndex);
  }
  throw new Error("unbalanced");
}
const byId = (id: string) => new RegExp(`\\bid="${id}"`);

const on = (match: (path: string) => boolean, edit: (html: string, path: string) => string): Serve => (path) => {
  const page = fromBuild(path) as Page;
  return match(path) && page.status === 200 ? { ...page, html: edit(page.html, path) } : page;
};
const is = (target: string) => (path: string) => path === target;
const remove = (path: string, id: string) => on(is(path), (html) => removeElement(html, byId(id)));
const notFound = (match: (path: string) => boolean): Serve => (path) => (match(path) ? { status: 404, html: "<html><body>404</body></html>" } : fromBuild(path));
const serveAs = (match: (path: string) => boolean, target: (path: string) => string): Serve => (path) =>
  match(path) ? fromBuild(target(path)) : fromBuild(path);

const BOILERPLATE = `<html><head><title>Create Next App</title></head><body><main><img src="/next.svg" alt="Next.js logo"/><h1>To get started, edit the page.tsx file.</h1><p>Looking for a starting point or more instructions? Head over to Templates or the Learning center.</p></main></body></html>`;
const SKELETON_IDS = ["wd-lab3", "wd-dashboard", "wd-dashboard-courses", "wd-courses", "wd-courses-navigation", "wd-modules", "wd-assignments", "wd-assignment-list", "wd-assignments-editor", "wd-people-table", "wd-labs", "wd-github", "wd-kambaz-link", "wd-path-parameters", "wd-styles", "wd-classes", "wd-house", "wd-todo-list", "wd-kambaz-navigation"];
const SKELETON = `<html><body>${SKELETON_IDS.map((id) => `<div id="${id}"></div>`).join("")}</body></html>`;

const RENAMES: [RegExp, string][] = [
  [/Rocket Propulsion/g, "Intro to Painting"],
  [/Aerodynamics/g, "Ceramics"],
  [/Spacecraft Design/g, "Sculpture"],
  [/Tony/g, "Mia"],
  [/Stark/g, "Wong"],
  [/>A1</g, ">Color wheel<"],
  [/value="A1"/g, 'value="Color wheel"'],
];
const relabel: Serve = on(() => true, (html) => {
  let out = html;
  for (const [from, to] of RENAMES) out = out.replace(from, to);
  return out.replace(/>Published Courses/g, ">Live classes").replace(/>Lab 3</g, ">Third lab<");
});

/** The pre-fix book logic: Dashboard is also highlighted inside a course. */
const doubleHighlight = on(
  (path) => path.startsWith("/courses/"),
  (html) => html.replace(/(id="wd-dashboard-link" class="[^"]*?)bg-black text-white/, "$1bg-white text-red-600"),
);

const LAB3_ROWS = CRITERIA.filter((row) => row.id.startsWith("a3-lab-")).map((row) => row.id);

/* -------------------------------- tests -------------------------------- */

describe("A3 checker (structure only, ids optional)", () => {
  it("scores the full build 100 / 100 with points and percentage", async () => {
    const { points, failed, review, recheck, results } = await grade(fromBuild);
    assert.deepEqual(failed, []);
    assert.deepEqual(review, []);
    assert.deepEqual(recheck, []);
    assert.equal(TOTAL, 100);
    assert.equal(formatPointsPercent(points, TOTAL), "100 / 100 (100.0%)");
    assert.equal(results.filter((row) => row.criterionId?.startsWith("a3-")).length, results.length);
  });

  it("gives the same score with every wd-* id stripped", async () => {
    const stripped = await grade(on(() => true, (html) => stripWdIds(html)));
    assert.deepEqual(stripped.failed, []);
    assert.equal(stripped.points, 100);
  });

  it("does not depend on the reference text or data", async () => {
    const renamed = await grade(relabel);
    assert.deepEqual(renamed.failed, []);
  });

  it("gives nothing for empty elements that only carry the ids", async () => {
    const skeleton = await grade(() => ({ status: 200, html: SKELETON }));
    // Only the submitted URLs themselves (a3 branch, -git-a3- host) can pass.
    assert.deepEqual(
      CRITERIA.map((row) => row.id).filter((id) => !skeleton.failed.includes(id)),
      ["a3-delivery-branch", "a3-delivery-vercel"],
    );
    assert.equal(skeleton.points, 6);
  });

  it("gives nothing for the create-next-app template", async () => {
    const template = await grade(() => ({ status: 200, html: BOILERPLATE }));
    assert.equal(template.points, 6);
    assert.deepEqual(template.review, []);
  });

  it("scores nothing on the site for an empty deploy (every page 404)", async () => {
    const empty = await grade(() => ({ status: 404, html: "<html><body>404: This page could not be found.</body></html>" }));
    assert.equal(empty.points, 3); // the a3 branch on GitHub still loads
    assert.ok(empty.results.some((row) => row.needsRecheck));
  });

  const REMOVALS: { name: string; serve: Serve; fails: string[] }[] = [
    {
      name: "Lab 3 link removed from Labs",
      serve: on((path) => path.startsWith("/labs"), (html) => html.replace(/<a\b[^>]*href="\/labs\/lab3"[^>]*>[\s\S]*?<\/a>/g, "")),
      // The TOC loses its Lab 3 link too, so the highlight can't move there.
      fails: ["a3-delivery-labs-nav", "a3-lab-toc-highlight"],
    },
    { name: "GitHub link removed", serve: remove("/labs", "wd-github"), fails: ["a3-delivery-name-github"] },
    { name: "House JSON removed", serve: remove("/labs/lab3", "wd-house"), fails: ["a3-lab-json", "a3-lab-oyo-owners"] },
    { name: "imports table removed", serve: remove("/labs/lab3", "wd-destructuring-imports"), fails: ["a3-lab-imports-table", "a3-lab-oyo-imports-row"] },
    { name: "Styles removed", serve: remove("/labs/lab3", "wd-styles"), fails: ["a3-lab-styles", "a3-lab-oyo-styles"] },
    { name: "Classes removed", serve: remove("/labs/lab3", "wd-classes"), fails: ["a3-lab-classes", "a3-lab-oyo-classes"] },
    { name: "Client Component removed", serve: remove("/labs/lab3", "wd-client-component-demo"), fails: ["a3-lab-client-server", "a3-lab-oyo-pathname-length"] },
    { name: "Server Component removed", serve: remove("/labs/lab3", "wd-server-component-demo"), fails: ["a3-lab-client-server", "a3-lab-oyo-arch"] },
    {
      name: "Chapter 1 TOC (no highlight)",
      serve: on((path) => path.startsWith("/labs"), (html) => html.replace(/ style="background-color:#2563eb[^"]*"/g, "").replace(/ aria-current="page"/g, "")),
      fails: ["a3-lab-toc-highlight"],
    },
    { name: "Path Parameters links removed", serve: remove("/labs/lab3", "wd-path-parameters"), fails: ["a3-lab-path-params", "a3-lab-oyo-path-link"] },
    { name: "add/[a]/[b] route 404", serve: notFound((path) => path.startsWith("/labs/lab3/add/")), fails: ["a3-lab-path-params"] },
    {
      name: "add route ignores its parameters",
      serve: serveAs((path) => path.startsWith("/labs/lab3/add/"), () => "/labs/lab3/add/1/2"),
      fails: ["a3-lab-path-params"],
    },
    { name: "Todo list removed", serve: on(is("/labs/lab3"), (html) => removeElement(html, /\bclass="list-none[^"]*"/)), fails: ["a3-lab-todos", "a3-lab-oyo-todos"] },
    { name: "Lab 3 page 404", serve: notFound(is("/labs/lab3")), fails: LAB3_ROWS },
    {
      name: "Dashboard without course cards",
      serve: remove("/dashboard", "wd-dashboard-courses"),
      // Course screens are still found from the crawl; only the card checks fail.
      fails: ["a3-kambaz-dashboard", "a3-kambaz-courses"],
    },
    {
      name: "courses ignore the URL (always RS101)",
      serve: serveAs((path) => /^\/courses\/(?!RS101\/)[^/]+\/home$/.test(path), () => "/courses/RS101/home"),
      fails: ["a3-kambaz-courses", "a3-kambaz-course-nav"],
    },
    { name: "Course Navigation removed", serve: on((path) => path.startsWith("/courses/"), (html) => removeElement(html, byId("wd-courses-navigation"))), fails: ["a3-kambaz-course-nav"] },
    {
      name: "breadcrumb without the section",
      serve: on((path) => path.startsWith("/courses/"), (html) => html.replace(/<!-- --> &gt; <!-- -->[^<]*<\/span>/, "</span>")),
      fails: ["a3-kambaz-breadcrumb"],
    },
    { name: "Modules hardcoded", serve: serveAs((path) => /^\/courses\/[^/]+\/modules$/.test(path), () => "/courses/RS101/modules"), fails: ["a3-kambaz-modules"] },
    {
      name: "Assignments hardcoded",
      serve: serveAs((path) => /^\/courses\/[^/]+\/assignments$/.test(path), () => "/courses/RS101/assignments"),
      fails: ["a3-kambaz-assignments"],
    },
    {
      name: "Editor hardcoded (always A101)",
      serve: serveAs((path) => /^\/courses\/[^/]+\/assignments\/[^/]+$/.test(path), () => "/courses/RS101/assignments/A101"),
      fails: ["a3-kambaz-editor"],
    },
    { name: "People hardcoded", serve: serveAs((path) => /^\/courses\/[^/]+\/people\/table$/.test(path), () => "/courses/RS101/people/table"), fails: ["a3-kambaz-people"] },
    { name: "Dashboard and Courses both highlighted in a course", serve: doubleHighlight, fails: ["a3-kambaz-nav"] },
  ];

  for (const variant of REMOVALS) {
    it(`catches: ${variant.name}`, async () => {
      const { failed, points } = await grade(variant.serve);
      assert.deepEqual(failed, variant.fails);
      const lost = CRITERIA.filter((row) => variant.fails.includes(row.id)).reduce((sum, row) => sum + row.points, 0);
      assert.equal(points, 100 - lost);
    });
  }

  it("keeps points and asks for a re-check when Lab 3 can't be opened (503)", async () => {
    const { failed, recheck, points } = await grade((path) => (path === "/labs/lab3" ? { status: 503, html: "Service Unavailable" } : fromBuild(path)));
    assert.deepEqual(failed, []);
    assert.deepEqual(recheck, LAB3_ROWS);
    assert.equal(points, 100);
  });

  it("keeps points when the add page times out", async () => {
    const { failed, recheck } = await grade((path) =>
      path === "/labs/lab3/add/12/30" ? { ok: false, code: "network", message: "timeout" } : fromBuild(path),
    );
    assert.deepEqual(failed, []);
    assert.deepEqual(recheck, ["a3-lab-path-params"]);
  });

  it("keeps points behind a login wall on the course screens", async () => {
    const { failed, recheck } = await grade((path) =>
      path.startsWith("/courses/RS102/") ? { status: 401, html: "<html><body>Log in to Vercel</body></html>" } : fromBuild(path),
    );
    assert.deepEqual(failed, []);
    assert.ok(recheck.includes("a3-kambaz-modules"));
    assert.ok(recheck.includes("a3-kambaz-people"));
  });

  it("fails the TOC highlight when /labs/lab1 is a 404", async () => {
    const { failed } = await grade(notFound(is("/labs/lab1")));
    assert.deepEqual(failed, ["a3-lab-toc-highlight"]);
  });

  it("finds courses with renamed ids and sends the unreached editor to TA review", async () => {
    const renameIds = (text: string) => text.replace(/RS101/g, "CS1").replace(/RS102/g, "CS2").replace(/RS103/g, "CS3");
    const serve: Serve = (path) => {
      const original = path.replace(/CS1/g, "RS101").replace(/CS2/g, "RS102").replace(/CS3/g, "RS103");
      if (/RS10[123]/.test(path)) return { status: 404, html: "<html><body>404</body></html>" };
      const page = fromBuild(original) as Page;
      return { ...page, html: renameIds(page.html) };
    };
    const { failed, review } = await grade(serve);
    assert.deepEqual(failed, []);
    assert.deepEqual(review, ["a3-kambaz-editor"]);
  });

  it("never names an id or wd- in any message", async () => {
    const variants: Serve[] = [fromBuild, () => ({ status: 200, html: SKELETON }), () => ({ status: 200, html: BOILERPLATE }), ...REMOVALS.map((variant) => variant.serve)];
    for (const serve of variants) {
      const { results } = await grade(serve);
      for (const row of results) {
        assert.doesNotMatch(row.message, /wd-|\sids?[\s.,]/i, `${row.id}: ${row.message}`);
      }
    }
    for (const row of CRITERIA) assert.doesNotMatch(row.description, /wd-/, row.id);
  });
});

describe("A3 wiring", () => {
  it("is registered like A1/A2 and opens URL submissions", () => {
    assert.equal(getChecker("a3"), A3_CHECKER);
    assert.equal(criterionCoverage("a3", "a3-kambaz-editor"), "auto");
    assert.equal(supportsUrlSubmission("a3"), true);
  });

  it("verifies every rubric item at a seeded path, with no element ids", () => {
    for (const row of CRITERIA) {
      assert.ok(A3_VERIFY_PATHS[row.id], row.id);
      assert.ok((A3_SEED_PATHS as readonly string[]).includes(A3_VERIFY_PATHS[row.id]), row.id);
    }
    assert.deepEqual(A3_CHECKER.verifyHashes, {});
  });
});

/* ------------------- reliability variants (Oct 19 pass) ------------------- */
/*
 * Each variant mirrors a live build that was run through the checker: the
 * Chapter 3 reference project (100/100), and copies with every wd-* id
 * removed, renamed course/assignment ids, different text, Tailwind classes,
 * a class-only TOC, extra wrappers and Client Components (all 100/100), plus
 * one false negative found on a public student a3 branch (an extra sidebar
 * link whose classes are the same words in a different order).
 */
const NAV_EXTRA = (classes: string) =>
  on(
    (path) => path === "/dashboard" || path.startsWith("/courses/"),
    (html) => html.replace(/(<a id="wd-labs-link"[^>]*>[\s\S]*?<\/a>)/, `$1<a class="${classes}" href="/labs">Lab Help</a>`),
  );
const TAILWIND_CLASSES = on(is("/labs/lab3"), (html) =>
  html
    .replace(/wd-bg-yellow/g, "bg-yellow-200")
    .replace(/wd-bg-blue/g, "bg-blue-200")
    .replace(/wd-bg-red/g, "bg-red-300")
    .replace(/wd-bg-green/g, "bg-green-200")
    .replace(/ wd-fg-black wd-padding-10px/g, " text-black p-2.5"),
);
const TOC_CLASS_ONLY = on((path) => path.startsWith("/labs"), (html) =>
  html
    .replace(/ style="background-color:#2563eb[^"]*"/g, ' class="rounded bg-blue-600 px-2 text-white"')
    .replace(/ aria-current="page"/g, ""),
);
const TOC_ARIA_ONLY = on((path) => path.startsWith("/labs"), (html) => html.replace(/ style="background-color:#2563eb[^"]*"/g, ""));
const WRAPPED = on(() => true, (html) =>
  html.replace(/(<body[^>]*>)/, '$1<main class="p-4"><section class="wrapper"><div class="inner">').replace(/<\/body>/, "</div></section></main></body>"),
);

describe("A3 reliability: alternative builds keep full credit", () => {
  const FULL: { name: string; serve: Serve }[] = [
    { name: "extra sidebar link, same classes in a different order", serve: NAV_EXTRA("block bg-black py-3 text-center text-sm text-white no-underline") },
    { name: "extra sidebar link styled differently on every page", serve: NAV_EXTRA("block bg-red-700 py-3 text-center text-sm text-white") },
    { name: "Tailwind utility classes instead of the book's stylesheet classes", serve: TAILWIND_CLASSES },
    { name: "TOC highlight by className only", serve: TOC_CLASS_ONLY },
    { name: "TOC highlight by aria-current only", serve: TOC_ARIA_ONLY },
    { name: "extra wrapper elements around every page", serve: WRAPPED },
    { name: "ids stripped and text relabeled together", serve: (path) => { const page = relabel(path); return "html" in page && page.status === 200 ? { ...page, html: stripWdIds(page.html ?? "") } : page; } },
  ];
  for (const variant of FULL) {
    it(`keeps 100 / 100: ${variant.name}`, async () => {
      const { failed, points } = await grade(variant.serve);
      assert.deepEqual(failed, []);
      assert.equal(points, 100);
    });
  }

  it("still fails a double highlight when an extra sidebar link is present", async () => {
    const both: Serve = (path) => {
      const page = NAV_EXTRA("block bg-black py-3 text-center text-sm text-white no-underline")(path);
      return "html" in page && page.status === 200 ? (doubleHighlight(path) as Page).status === 200 && path.startsWith("/courses/")
        ? { ...page, html: (page.html ?? "").replace(/(id="wd-dashboard-link" class="[^"]*?)bg-black text-white/, "$1bg-white text-red-600") }
        : page : page;
    };
    const { failed } = await grade(both);
    assert.deepEqual(failed, ["a3-kambaz-nav"]);
  });
});

/* ------------- On your own (only steps with an exact book result) ------------- */
describe("A3 On your own rows", () => {
  const lab3 = (edit: (html: string) => string) => on(is("/labs/lab3"), edit);
  const CASES: { name: string; serve: Serve; fails: string }[] = [
    { name: "no not false1 paragraph", serve: lab3((h) => h.replace("<p>not false1</p>", "")), fails: "a3-lab-oyo-not-false1" },
    { name: "no Good morning", serve: lab3((h) => h.replace(/Good morning/g, "Hello")), fails: "a3-lab-oyo-good-morning" },
    { name: "no Guest Inline", serve: lab3((h) => h.replace(/Guest Inline/g, "")), fails: "a3-lab-oyo-guest-inline" },
    { name: "no owners heading", serve: lab3((h) => h.replace("<h5>owners</h5>", "")), fails: "a3-lab-oyo-owners" },
    { name: "no arch key", serve: lab3((h) => h.replace(/&quot;arch&quot;|"arch"/g, "&quot;cpu&quot;")), fails: "a3-lab-oyo-arch" },
    { name: "no third add link", serve: lab3((h) => h.replace(/<a\b[^>]*href="\/labs\/lab3\/add\/10\/15"[^>]*>[\s\S]*?<\/a>/, "")), fails: "a3-lab-oyo-path-link" },
    { name: "no Pathname length line", serve: lab3((h) => h.replace(/Pathname length/g, "Path")), fails: "a3-lab-oyo-pathname-length" },
  ];
  for (const row of CASES) {
    it(`only ${row.fails} fails: ${row.name}`, async () => {
      const { failed, points } = await grade(row.serve);
      assert.deepEqual(failed, [row.fails]);
      assert.equal(points, 99);
    });
  }

  it("worth 14 points of 100, all in the Lab group and marked On your own", () => {
    const oyo = CRITERIA.filter((row) => row.id.startsWith("a3-lab-oyo-"));
    assert.equal(oyo.length, 14);
    assert.ok(oyo.every((row) => row.onYourOwn && row.points === 1));
    assert.equal(TOTAL, 100);
  });

  it("a Todo list's checkboxes never count as class-colored boxes", async () => {
    const { failed } = await grade(remove("/labs/lab3", "wd-classes"));
    assert.ok(failed.includes("a3-lab-classes"));
  });
});

describe("A3 routes are lowercase only", () => {
  it("never requests /Courses/... spellings", async () => {
    const asked: string[] = [];
    await grade((path) => {
      asked.push(path);
      return fromBuild(path);
    });
    assert.ok(asked.length > 0);
    assert.ok(!asked.some((path) => /^\/Courses\//.test(path)), asked.filter((path) => /^\/Courses\//.test(path)).join(","));
  });

  it("warns before submit, with no credit, when /labs/lab3 404s but /Labs/Lab3 loads", async () => {
    const capital: Serve = (path) => (path === "/labs/lab3" ? { status: 404, html: "<html><body>404</body></html>" } : path === "/Labs/Lab3" ? fromBuild("/labs/lab3") : fromBuild(path));
    const { results, failed } = await grade(capital);
    const warning = results.find((row) => row.id === "route-case-warning");
    assert.ok(warning?.warning && warning.skipped && !warning.passed && !warning.criterionId);
    assert.match(warning!.message, /\/Labs\/Lab3/);
    assert.ok(failed.includes("a3-lab-page"));
    const clean = await grade(fromBuild);
    assert.ok(!clean.results.some((row) => row.id === "route-case-warning"));
  });
});

describe("A3 name check (whole words on visible text)", () => {
  const verdict = (first: string, last: string, html: string) => studentNameVerdict(html, resolveNameQuery({ firstName: first, lastName: last }));
  const roster = (name: string, html: string) => studentNameVerdict(html, resolveNameQuery({ rosterName: name }));
  it("does not match inside words, tags, or attributes", () => {
    assert.equal(verdict("Li", "Wu", '<ul><li><a href="/wu">Home</a></li></ul>'), "missing");
    assert.equal(verdict("Ann", "Lee", '<div class="planner annlee">Plans</div>'), "missing");
    assert.equal(roster("M, N", "<p>in my lab</p>"), "review");
  });
  it("passes the full name, or first and last as separate words", () => {
    assert.equal(verdict("Ann", "Lee", "<h1>Ann Lee</h1>"), "found");
    assert.equal(roster("Lee, Ann", "<p>Lee</p><p>Ann</p>"), "found");
    assert.equal(roster("Núñez, José", "<h1>José Núñez</h1>"), "found");
  });
  it("sends partial names and one-word roster names to TA review", () => {
    assert.equal(roster("Lee, Ann", "<p>Ann's Labs</p>"), "review");
    assert.equal(roster("Cher", "<p>Cher</p>"), "review");
  });
  it("is used by A3 only (A1/A2 keep their saved name rule)", () => {
    assert.equal(A3_CHECKER.strictNames, true);
    assert.equal(getChecker("a2")?.strictNames, undefined);
    assert.equal(getChecker("a1")?.strictNames, undefined);
  });
});

describe("A3 owners step accepts any heading text", () => {
  it("passes an <h5> with different text when the owners follow it", async () => {
    const { failed } = await grade(on(is("/labs/lab3"), (h) => h.replace("<h5>owners</h5>", "<h5>houseowner</h5>")));
    assert.deepEqual(failed, []);
  });
});

describe("A3 student copy stays in plain terms", () => {
  it("never says hostname or preview URL on the A3 page", () => {
    const vercel = CRITERIA.find((row) => row.id === "a3-delivery-vercel")!;
    for (const text of [vercel.description, A3_CHECKER.delivery.previewHostMessage ?? ""]) {
      assert.doesNotMatch(text, /hostname|preview url/i);
      assert.match(text, /webdev-client-git-ch3-yourname\.vercel\.app/);
    }
  });
});

describe("A3 review fixes (Quentin, ffbc2b8)", () => {
  const roster = (name: string, html: string) => studentNameVerdict(html, resolveNameQuery({ rosterName: name }));
  it("ignores accents in names", () => {
    assert.equal(roster("Núñez, José", "<h1>Jose Nunez</h1>"), "found");
    assert.equal(roster("Nunez, Jose", "<h1>José Núñez</h1>"), "found");
  });
  it("does not count a name that is only in <title>", () => {
    assert.equal(roster("Lee, Ann", "<html><head><title>Ann Lee</title></head><body><p>Labs</p></body></html>"), "missing");
    assert.equal(roster("Lee, Ann", "<html><head><title>Ann Lee</title></head><body><p>Ann Lee</p></body></html>"), "found");
  });

  const lab3 = (edit: (html: string) => string) => on(is("/labs/lab3"), edit);
  const line = (from: RegExp, to: string) => lab3((h) => h.replace(from, to));
  const NULL_LINE = "nullValue ?? &quot;default&quot; = <!-- -->default";
  it("accepts other quote styles and separators on the ?? lines", async () => {
    for (const text of ["nullValue ?? 'default': default", "nullValue ?? “default” is default", "nullValue ?? `default` → default"]) {
      const { failed, review } = await grade(lab3((h) => {
        assert.ok(h.includes(NULL_LINE));
        return h.replace(NULL_LINE, text);
      }));
      assert.deepEqual(failed, [], text);
      assert.ok(!review.includes("a3-lab-oyo-null-default"), text);
    }
    const garage = await grade(lab3((h) => h.replace(/house\.garage\?\.cars \?\? 0 = (<!-- -->)?0/, "house.garage?.cars ?? 0 → 0")));
    assert.deepEqual(garage.failed, []);
  });
  it("sends a different ?? line to TA review instead of failing it", async () => {
    const { failed, review } = await grade(lab3((h) => h.replace(/house\.garage\?\.cars \?\? 0 = (<!-- -->)?0/, "house.garage?.cars ?? 0 gives zero")));
    assert.deepEqual(failed, []);
    assert.ok(review.includes("a3-lab-oyo-garage"));
    void line;
  });
  it("counts todo checkboxes only, checked or not", async () => {
    const { failed } = await grade(lab3((h) => {
      assert.ok(h.includes(' checked=""'));
      return h.replace(/ checked=""/g, "");
    }));
    assert.deepEqual(failed, []);
  });
});
