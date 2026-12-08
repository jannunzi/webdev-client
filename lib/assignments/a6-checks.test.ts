/**
 * A6 checker against a Chapter 6 client and an in-memory server that
 * implements the book's Mongo routes (fixtures/a6-student-build.ts).
 * Writes are the checker's own kambaz-a6-check- records; the fixture
 * asserts they are gone when the run finishes.
 */
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { A6_RUBRIC } from "./a6";
import { A6_CHECKER, A6_SEED_PATHS, A6_VERIFY_PATHS } from "./a6-checker";
import { A6_DATA_IDS, A6_PROBE_PREFIX, A6_WAKE, mongoConnected, serverCandidates, wakeA6 } from "./a6-structure";
import { recheckLimitMessage } from "./run-checker";
import { criterionCoverage, getChecker } from "./checkers";
import { latestResultByCriterion, runConfiguredChecks } from "./checks";
import type { AssignmentCheckResult, HtmlFetchResult } from "./checks";
import { supportsUrlSubmission } from "./access";
import { getAssignment } from "./catalog";
import { formatPointsPercent } from "./grade";
import { stripWdIds } from "./html";
import { resolveNameQuery } from "./names";
import {
  A6_CLIENT_HOST,
  A6_SERVER_HOST,
  a6Pages,
  createA6BookServer,
  type A6BookServer,
  type A6ServerOptions,
} from "./fixtures/a6-student-build";

const TREE = "https://github.com/quentin-student/webdev-client/tree/a6";
const CRITERIA = A6_RUBRIC.groups.flatMap((group) => group.criteria);
const TOTAL = CRITERIA.reduce((sum, row) => sum + row.points, 0);
const NOT_FOUND = { status: 404, html: "<html><body>404: This page could not be found.</body></html>" };
const BOILERPLATE = `<html><head><title>Create Next App</title></head><body><main><h1>To get started, edit the page.tsx file.</h1><p>Looking for a starting point or more instructions? Head over to Templates or the Learning center.</p></main></body></html>`;

const SERVER_ROWS = ["a6-lab-server", "a6-lab-mongo", ...A6_DATA_IDS];

A6_WAKE.sleep = async () => {};

type Pages = Record<string, string>;

async function grade(options: A6ServerOptions = {}, edit?: (pages: Pages) => void, previousResults?: AssignmentCheckResult[]) {
  const server = createA6BookServer(options);
  const pages = a6Pages();
  edit?.(pages);
  const results = await runChecks(server, pages, previousResults);
  return { ...summarize(results), server };
}

async function gradeNetwork(previousResults?: AssignmentCheckResult[]) {
  const server = createA6BookServer();
  const results = await runChecks(server, a6Pages(), previousResults, true);
  return { ...summarize(results), server };
}

async function runChecks(
  server: A6BookServer,
  pages: Pages,
  previousResults?: AssignmentCheckResult[],
  network = false,
) {
  return runConfiguredChecks("a6", {
    githubUrl: TREE,
    vercelUrl: `https://${A6_CLIENT_HOST}`,
    nameQuery: resolveNameQuery({ firstName: "Quentin", lastName: "Student" }),
    previousResults,
    probes: {
      getHtml: async (raw) => pageResult(raw, pages),
      request: async (raw, init) => {
        const url = new URL(raw);
        if (network || url.hostname === "asleep.onrender.com") {
          return { ok: false, code: "network", message: "timeout" };
        }
        const res = server.handle(init?.method ?? "GET", url.pathname + url.search, init?.json);
        if (res.status >= 200 && res.status < 300) {
          return { ok: true, status: res.status, finalUrl: raw, html: res.body };
        }
        return { ok: false, status: res.status, finalUrl: raw, html: res.body, code: "http_error", message: `HTTP ${res.status}` };
      },
      probeUrl: async () => ({ ok: true, status: 200 }),
    },
  });
}

function pageResult(raw: string, pages: Pages): Promise<HtmlFetchResult> {
  const url = new URL(raw);
  if (url.hostname !== A6_CLIENT_HOST) {
    return Promise.resolve({ ok: false, code: "network", message: "not the client" });
  }
  const html = pages[url.pathname];
  if (html == null) {
    return Promise.resolve({ ok: false, status: 404, finalUrl: raw, html: NOT_FOUND.html, code: "http_error", message: "HTTP 404" });
  }
  return Promise.resolve({ ok: true, status: 200, finalUrl: raw, html });
}

function summarize(results: AssignmentCheckResult[]) {
  const byCriterion = latestResultByCriterion(results);
  let points = 0;
  const failed: string[] = [];
  const recheck: string[] = [];
  for (const row of CRITERIA) {
    const result = byCriterion.get(row.id);
    if (result?.passed && !result.skipped) points += row.points;
    else failed.push(row.id);
    if (result?.needsReview) recheck.push(row.id);
  }
  return { results, points, failed, recheck };
}

const pointsOf = (ids: string[]) => CRITERIA.filter((row) => ids.includes(row.id)).reduce((sum, row) => sum + row.points, 0);
const ordered = (ids: string[]) => CRITERIA.map((row) => row.id).filter((id) => ids.includes(id));

describe("A6 checker (Lab 6 + Mongo routes)", () => {
  it("accepts a non-preview Vercel URL: the branch preview is an example, never a requirement", async () => {
    const PROD_HOST = "quentin-webdev-client.vercel.app";
    const server = createA6BookServer();
    const pages = a6Pages();
    const results = await runConfiguredChecks("a6", {
      githubUrl: TREE,
      vercelUrl: `https://${PROD_HOST}`,
      nameQuery: resolveNameQuery({ firstName: "Quentin", lastName: "Student" }),
      probes: {
        getHtml: async (raw) => {
          const url = new URL(raw);
          if (url.hostname !== PROD_HOST) return { ok: false, code: "network", message: "not the client" };
          const html = pages[url.pathname];
          if (html == null) return { ok: false, status: 404, finalUrl: raw, html: NOT_FOUND.html, code: "http_error", message: "HTTP 404" };
          return { ok: true, status: 200, finalUrl: raw, html };
        },
        request: async (raw, init) => {
          const url = new URL(raw);
          const res = server.handle(init?.method ?? "GET", url.pathname + url.search, init?.json);
          if (res.status >= 200 && res.status < 300) return { ok: true, status: res.status, finalUrl: raw, html: res.body };
          return { ok: false, status: res.status, finalUrl: raw, html: res.body, code: "http_error", message: `HTTP ${res.status}` };
        },
        probeUrl: async () => ({ ok: true, status: 200 }),
      },
    });
    const vercel = latestResultByCriterion(results).get("a6-delivery-vercel");
    assert.equal(vercel?.passed, true);
    assert.deepEqual(server.residue(), []);
  });

  it("scores the book build 100 / 100 and deletes every probe record", async () => {
    const graded = await grade();
    assert.deepEqual(graded.failed, []);
    assert.deepEqual(graded.recheck, []);
    assert.equal(TOTAL, 100);
    assert.equal(formatPointsPercent(graded.points, TOTAL), "100 / 100 (100.0%)");
    assert.deepEqual(graded.server.residue(), []);
    assert.ok(graded.server.mutations() > 0);
  });

  it("gives full credit with wd-* ids removed and with renamed headings", async () => {
    const stripped = await grade({}, (pages) => {
      for (const path of Object.keys(pages)) pages[path] = stripWdIds(pages[path]);
    });
    assert.deepEqual(stripped.failed, []);
    assert.deepEqual(stripped.server.residue(), []);
    const renamed = await grade({}, (pages) => {
      pages["/labs/lab6"] = pages["/labs/lab6"]
        .replace("Database connection", "Link status")
        .replace("Todos", "Tasks")
        .replace("Users", "People");
    });
    assert.deepEqual(renamed.failed, []);
  });

  it("gives nothing beyond the submitted URLs for the create-next-app template", async () => {
    const graded = await grade({}, (pages) => {
      for (const path of Object.keys(pages)) pages[path] = BOILERPLATE;
    });
    assert.equal(graded.points, 6);
    assert.equal(graded.server.mutations(), 0);
  });

  it("scores only the GitHub URL for an empty deploy (every page 404)", async () => {
    const graded = await grade({}, (pages) => {
      for (const path of Object.keys(pages)) delete pages[path];
    });
    assert.equal(graded.points, 3);
  });

  it("does not write when status says the connection string is unset", async () => {
    const graded = await grade({ status: "unset" });
    const fails = ["a6-lab-mongo", ...A6_DATA_IDS];
    assert.deepEqual(graded.failed, ordered(fails));
    assert.equal(graded.points, TOTAL - pointsOf(fails));
    assert.equal(graded.server.mutations(), 0);
    assert.deepEqual(graded.server.residue(), []);
  });

  it("does not write when /lab6/status is missing", async () => {
    const graded = await grade({ status: "missing" });
    assert.deepEqual(graded.failed, ordered(SERVER_ROWS));
    assert.equal(graded.server.mutations(), 0);
  });

  const MISSES: { name: string; options?: A6ServerOptions; edit?: (pages: Pages) => void; fails: string[] }[] = [
    {
      name: "Lab 6 link removed from Labs",
      edit: (pages) => {
        pages["/labs"] = pages["/labs"].replace(/<a\b[^>]*href="\/labs\/lab6"[^>]*>[\s\S]*?<\/a>/g, "");
      },
      fails: ["a6-delivery-labs-nav"],
    },
    {
      name: "server links removed",
      edit: (pages) => {
        pages["/labs"] = pages["/labs"]
          .replace(/<a\b[^>]*href="https:\/\/github.com\/quentin-student\/webdev-server"[^>]*>[\s\S]*?<\/a>/, "")
          .replace(/<a\b[^>]*href="https:\/\/[^"]+\/"[^>]*>[\s\S]*?<\/a>/, "");
        pages["/labs/lab5"] = "<html><body><h2>Lab 5</h2><p>No server link on this page at all, just the exercise text.</p></body></html>";
        pages["/labs/lab6"] = pages["/labs/lab6"].replace(/<a\b[^>]*>[\s\S]*?<\/a>/g, "");
      },
      fails: ["a6-delivery-server-links", ...SERVER_ROWS],
    },
    {
      name: "writes are not stored",
      options: { forgetWrites: true },
      fails: ["a6-lab-todos", "a6-kambaz-course-crud", "a6-kambaz-module-crud", "a6-kambaz-enroll", "a6-kambaz-account", "a6-kambaz-assignments-oyo"],
    },
    {
      name: "role filter ignored",
      options: { ignoreRole: true },
      fails: ["a6-lab-users"],
    },
    {
      name: "name filter ignored",
      options: { ignoreName: true },
      fails: ["a6-lab-users"],
    },
    {
      name: "only 2 courses",
      options: { courseCount: 2 },
      fails: ["a6-kambaz-courses"],
    },
    {
      name: "modules not filtered by course",
      options: { sameModules: true },
      fails: ["a6-kambaz-modules", "a6-kambaz-module-crud"],
    },
    {
      name: "no modules in the database",
      options: { noModules: true },
      fails: ["a6-kambaz-modules"],
    },
    {
      name: "assignment routes missing",
      options: { noAssignments: true },
      fails: ["a6-kambaz-assignments-oyo"],
    },
    {
      name: "duplicate signup inserts another user",
      options: { allowDuplicate: true },
      fails: ["a6-kambaz-account"],
    },
    {
      name: "sign in rejects the user it just stored",
      options: { signinFails: true },
      fails: ["a6-kambaz-account"],
    },
    {
      name: "Lab 6 page 404",
      edit: (pages) => {
        delete pages["/labs/lab6"];
      },
      fails: ["a6-lab-page"],
    },
  ];

  it("passes modules by course from the book seed ids when the listed courses have no modules (@160)", async () => {
    const graded = await grade({ orphanSeedModules: true });
    assert.deepEqual(graded.failed, []);
    assert.equal(graded.points, TOTAL);
    assert.deepEqual(graded.server.residue(), []);
  });

  for (const variant of MISSES) {
    it(`catches: ${variant.name}`, async () => {
      const graded = await grade(variant.options, variant.edit);
      assert.deepEqual(graded.failed, ordered(variant.fails), graded.results.filter((row) => variant.fails.includes(row.criterionId ?? "")).map((row) => `${row.criterionId}: ${row.message}`).join("\n"));
      assert.equal(graded.points, TOTAL - pointsOf(variant.fails));
      assert.deepEqual(graded.server.residue(), [], variant.name);
    });
  }

  it("accepts a todo update sent as PUT /lab6/todos with the id in the body", async () => {
    const graded = await grade({ todoPutInBody: true });
    assert.deepEqual(graded.failed, []);
    assert.equal(graded.points, TOTAL);
    assert.deepEqual(graded.server.residue(), []);
  });

  it("does not require ?completed=false to filter when ?completed=true does", async () => {
    const graded = await grade({ ignoreCompletedFalse: true });
    assert.deepEqual(graded.failed, []);
    assert.equal(graded.points, TOTAL);
  });

  it("still fails the todo item when neither update route exists", async () => {
    const graded = await grade({ noTodoUpdate: true });
    assert.deepEqual(graded.failed, ordered(["a6-lab-todos"]));
    assert.equal(graded.points, TOTAL - pointsOf(["a6-lab-todos"]));
    assert.deepEqual(graded.server.residue(), []);
  });

  it("still deletes the probe course when update answers 500", async () => {
    const graded = await grade({ coursePutFails: true });
    assert.deepEqual(graded.recheck, ["a6-kambaz-course-crud"]);
    assert.equal(graded.points, TOTAL);
    assert.deepEqual(graded.server.residue(), []);
  });

  it("fails every server item when the links point at localhost", async () => {
    const graded = await grade({}, (pages) => {
      for (const path of Object.keys(pages)) pages[path] = pages[path].replaceAll(`https://${A6_SERVER_HOST}`, "http://localhost:4000");
    });
    assert.deepEqual(graded.failed, ordered(["a6-delivery-server-links", ...SERVER_ROWS]));
    assert.ok(graded.results.some((row) => /NEXT_PUBLIC_HTTP_SERVER on Vercel/.test(row.message)));
    assert.equal(graded.server.mutations(), 0);
  });

  it("uses the server that reports Mongo when another linked host is asleep", async () => {
    const graded = await grade({}, (pages) => {
      pages["/labs/lab6"] = pages["/labs/lab6"].replaceAll(A6_SERVER_HOST, "asleep.onrender.com");
    });
    assert.deepEqual(graded.failed, []);
    assert.deepEqual(graded.server.residue(), []);
  });

  it("keeps points and asks for a re-check when the server is asleep", async () => {
    const graded = await gradeNetwork();
    assert.deepEqual(graded.failed, []);
    assert.deepEqual(graded.recheck, ordered(SERVER_ROWS));
    assert.equal(graded.points, TOTAL);
  });

  it("never names an element id in a message", async () => {
    const runs = [await grade(), await grade({ status: "unset" }), await grade({ forgetWrites: true }), await grade({ signinFails: true })];
    for (const graded of runs) {
      for (const row of graded.results) assert.doesNotMatch(row.message, /wd-|\sids?[\s.,]/i, `${row.id}: ${row.message}`);
    }
    for (const row of CRITERIA) assert.doesNotMatch(row.description, /wd-/, row.id);
  });
});

describe("A6 helpers", () => {
  it("reads the book's status payload", () => {
    assert.equal(mongoConnected(JSON.stringify({ mongo: true, database: "configured" })), true);
    assert.equal(mongoConnected(JSON.stringify({ mongo: false, database: "configured" })), false);
    assert.equal(mongoConnected(JSON.stringify({ mongo: false, database: "not configured", note: "DATABASE_CONNECTION_STRING is not set." })), false);
    assert.equal(A6_PROBE_PREFIX, "kambaz-a6-check-");
  });

  it("finds the server from lab links and ignores localhost", () => {
    const html = `<a href="https://${A6_SERVER_HOST}/lab6/status">s</a><a href="http://localhost:4000/lab6/todos">l</a><a href="https://${A6_CLIENT_HOST}/lab6/status">self</a>`;
    assert.deepEqual(serverCandidates(html, A6_CLIENT_HOST), { origins: [`https://${A6_SERVER_HOST}`], local: true });
  });
});

describe("A6 wiring", () => {
  it("is published for URL submit, with its syllabus due date", () => {
    assert.equal(getChecker("a6"), A6_CHECKER);
    assert.equal(criterionCoverage("a6", "a6-kambaz-course-crud"), "auto");
    assert.equal(criterionCoverage("a6", "a6-kambaz-assignments-oyo"), "auto");
    assert.equal(supportsUrlSubmission("a6"), true);
    assert.equal(getAssignment("a6")?.status, "ready");
    assert.equal(getAssignment("a6")?.rubric?.assignmentId, "a6");
    assert.equal(getAssignment("a6")?.dueDate, "2026-12-06");
    const points = getAssignment("a6")?.rubric?.groups.flatMap((group) => group.criteria).reduce((sum, row) => sum + row.points, 0);
    assert.equal(points, 100);
  });

  it("verifies every rubric item at a seeded path", () => {
    for (const row of CRITERIA) {
      assert.ok(A6_VERIFY_PATHS[row.id], row.id);
      assert.ok((A6_SEED_PATHS as readonly string[]).includes(A6_VERIFY_PATHS[row.id]), row.id);
    }
  });

  it("gives a sleeping server a long first request", async () => {
    const timeouts: (number | undefined)[] = [];
    await wakeA6(`https://${A6_SERVER_HOST}`, async (_url, init) => {
      timeouts.push(init?.timeoutMs);
      return { ok: true, missing: false, text: "hi", status: 200 };
    });
    assert.deepEqual(timeouts, [A6_WAKE.timeoutMs]);
    assert.ok(A6_WAKE.timeoutMs >= 40_000);
  });

  it("keeps knocking on a sleeping server before probing", async () => {
    const seen: string[] = [];
    let calls = 0;
    const awake = await wakeA6(`https://${A6_SERVER_HOST}`, async (url) => {
      seen.push(url);
      calls += 1;
      return calls < 3 ? { ok: false, missing: false, text: "" } : { ok: true, missing: false, text: "hi", status: 200 };
    });
    assert.equal(awake, true);
    assert.deepEqual(seen, [`https://${A6_SERVER_HOST}/`, `https://${A6_SERVER_HOST}/?wake=1`, `https://${A6_SERVER_HOST}/?wake=2`]);
  });

  it("a server that stays down goes to TA review with no points after 3 runs", async () => {
    let previous: AssignmentCheckResult[] | undefined;
    for (const run of [1, 2]) {
      const graded = await gradeNetwork(previous);
      assert.deepEqual(graded.recheck, ordered(SERVER_ROWS), `run ${run}`);
      assert.deepEqual(graded.failed, [], `run ${run} keeps points`);
      assert.equal(graded.results.find((row) => row.criterionId === "a6-lab-todos")?.recheckStreak, run);
      previous = graded.results;
    }
    const third = await gradeNetwork(previous);
    assert.deepEqual(third.failed, ordered(SERVER_ROWS));
    assert.deepEqual(third.recheck, ordered(SERVER_ROWS));
    assert.equal(third.points, TOTAL - pointsOf(SERVER_ROWS));
    assert.equal(third.results.find((row) => row.criterionId === "a6-lab-todos")?.message, recheckLimitMessage(3));
    const back = await grade({}, undefined, third.results);
    assert.equal(back.points, TOTAL);
    assert.equal(back.results.find((row) => row.criterionId === "a6-lab-todos")?.recheckStreak, undefined);
    assert.deepEqual(back.server.residue(), []);
  });
});
