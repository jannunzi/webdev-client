/**
 * A6 checks (Chapter 6: MongoDB, Mongoose, and the Kambaz collections).
 *
 * The Lab pages are graded on structure, the same way A5 grades Lab 5.
 * The Node server is found from https links on those pages. Reads are
 * always safe. Writes run only after GET /lab6/status reports that
 * Mongoose is connected, and only for a document whose name starts with
 * `kambaz-a6-check-`. Each write is deleted before the item returns,
 * including when a later step fails. Nothing else in the database is
 * deleted.
 *
 * A timeout or 5xx on the way in is a re-check (points kept). A 404, a
 * status object that is not connected, or a round-trip that does not
 * stick is a fail. Messages never name an element id.
 */
import { randomUUID } from "node:crypto";
import type { StructureContext, StructureFallback, StructureTarget } from "./a1-structure";
import type { AutoJudgeContext, AutoVerdict, RemoteReply } from "./checker-types";
import { isBoilerplatePage, a3GithubLinkStructurePassed, a3IdHasContent } from "./a3-structure";
import { parseJson } from "./a5-structure";
import { headings, links, rendered, samePath } from "./structure-dom";

export { a3GithubLinkStructurePassed as a6GithubLinkStructurePassed, a3IdHasContent as a6IdHasContent };

/** Every grading write uses this prefix. Delete a leftover by this name. */
export const A6_PROBE_PREFIX = "kambaz-a6-check-";

export const A6_LAB_PATHS = ["/labs/lab1", "/labs/lab2", "/labs/lab3", "/labs/lab4", "/labs/lab5", "/labs/lab6"] as const;

export const A6_MIN_LAB_HEADINGS = 3;

const LOCAL_HOST = /^(localhost|127\.0\.0\.1|\[::1\]|0\.0\.0\.0)$/i;
const HOSTED = /\.(onrender\.com|herokuapp\.com)$/i;
const LAB_API = /^\/lab[56](\/|$)/i;

const RECHECK =
  "We couldn't reach your Node server (it may have been asleep or slow to start). Points are kept for now; the check will be re-run.";

const NO_MONGO =
  "Your server's /lab6/status did not report a MongoDB connection, so this check did not create or change a record. Courses, modules, users, and todos have to come from MongoDB, not the in-memory arrays from the previous assignment.";

export function a6LabsNavStructurePassed(labsHtml: string, siteHost?: string): boolean {
  const paths = links(rendered(labsHtml), siteHost)
    .map((link) => link.path)
    .filter((path): path is string => Boolean(path));
  const labs = A6_LAB_PATHS.every((lab) => paths.some((path) => samePath(path, lab)));
  const kambaz = paths.some((path) => !/^\/labs(\/|$)/i.test(path));
  return labs && kambaz;
}

export function lab6HasSections(html: string): boolean {
  return !isBoilerplatePage(html) && headings(rendered(html)).length >= A6_MIN_LAB_HEADINGS;
}

type Rec = Record<string, unknown>;

const isObject = (value: unknown): value is Rec => Boolean(value) && typeof value === "object" && !Array.isArray(value);

export function docKey(doc: Rec): string {
  const raw = doc._id ?? doc.id;
  if (typeof raw === "string" || typeof raw === "number") return String(raw);
  if (isObject(raw) && (typeof raw.$oid === "string" || typeof raw.$oid === "number")) return String(raw.$oid);
  return "";
}

function asArray(value: unknown): Rec[] {
  return Array.isArray(value) ? value.filter(isObject) : [];
}

/** Book status: `{ mongo: true, database: "configured" }` and no “not set” note. */
export function mongoConnected(text: string): boolean {
  const value = parseJson(text);
  if (!isObject(value)) return false;
  if (typeof value.note === "string" && /not set/i.test(value.note)) return false;
  if (value.database === "not configured") return false;
  if (value.mongo === false || value.connected === false) return false;
  return value.mongo === true || value.connected === true;
}

export function isStatusPayload(text: string): boolean {
  const value = parseJson(text);
  if (!isObject(value)) return false;
  return "mongo" in value || "database" in value || "connected" in value || "note" in value;
}

function probeToken(kind: string): string {
  return `${A6_PROBE_PREFIX}${kind}-${randomUUID().slice(0, 8)}`;
}

function leftoverNote(name: string | undefined): string {
  if (!name) return "";
  return ` Delete the document named ${name} if it is still in your database (a grading probe; names start with ${A6_PROBE_PREFIX}).`;
}

/* ------------------------------------------------------------------ */
/* where the server is                                                 */
/* ------------------------------------------------------------------ */

export type ServerCandidates = { origins: string[]; local: boolean };

function pushUnique(into: string[], origin: string) {
  if (!into.includes(origin)) into.push(origin);
}

/** https origins linked from Lab pages, lab API links first, then the host root. */
export function serverCandidates(html: string, siteHost?: string): ServerCandidates {
  const lab: string[] = [];
  const hosted: string[] = [];
  const roots: string[] = [];
  let local = false;
  for (const link of links(rendered(html))) {
    let url: URL;
    try {
      url = new URL(link.href);
    } catch {
      continue;
    }
    if (LOCAL_HOST.test(url.hostname)) {
      local = true;
      continue;
    }
    if (url.protocol !== "https:") continue;
    if (siteHost && url.hostname.toLowerCase() === siteHost.toLowerCase()) continue;
    const host = url.hostname.toLowerCase().replace(/^www\./, "");
    if (host === "github.com") continue;
    if (LAB_API.test(url.pathname)) pushUnique(lab, url.origin);
    if (HOSTED.test(host)) pushUnique(hosted, url.origin);
    const path = url.pathname.replace(/\/+$/, "") || "/";
    if (path === "/") pushUnique(roots, url.origin);
  }
  const origins: string[] = [];
  for (const origin of [...lab, ...hosted, ...roots]) pushUnique(origins, origin);
  return { origins, local };
}

function githubRepos(html: string): Set<string> {
  const out = new Set<string>();
  for (const link of links(rendered(html))) {
    try {
      const url = new URL(link.href);
      if (url.hostname.toLowerCase().replace(/^www\./, "") !== "github.com") continue;
      const [owner, repo] = url.pathname.split("/").filter(Boolean);
      if (owner && repo && owner.toLowerCase() !== "jannunzi") out.add(`${owner}/${repo}`.toLowerCase().replace(/\.git$/, ""));
    } catch {
      /* not a URL */
    }
  }
  return out;
}

/** Two GitHub repositories and a link to the deployed server. */
export function labsHaveServerLinks(labsHtml: string, ctx: StructureContext): boolean {
  const repos = githubRepos(labsHtml);
  const found = serverCandidates(labsHtml, ctx.siteHost);
  const roots = links(rendered(labsHtml)).some((link) => {
    try {
      const url = new URL(link.href);
      if (url.protocol !== "https:" || LOCAL_HOST.test(url.hostname)) return false;
      if (/github\.com$/i.test(url.hostname.replace(/^www\./, ""))) return false;
      if (ctx.siteHost && url.hostname.toLowerCase() === ctx.siteHost.toLowerCase()) return false;
      if (found.origins.length > 0) return found.origins.includes(url.origin);
      return HOSTED.test(url.hostname);
    } catch {
      return false;
    }
  });
  return repos.size >= 2 && roots;
}

/* ------------------------------------------------------------------ */
/* HTTP                                                                */
/* ------------------------------------------------------------------ */

type StepKind = "ok" | "missing" | "refused" | "rejected" | "down";
type Step = { kind: StepKind; status: number; text: string };

function classify(reply: RemoteReply): Step {
  if (reply.ok) return { kind: "ok", status: reply.status ?? 200, text: reply.text };
  const status = reply.status ?? 0;
  if (status === 404 || status === 410) return { kind: "missing", status, text: reply.text };
  if (status === 401 || status === 403) return { kind: "refused", status, text: reply.text };
  if (status === 400 || status === 409 || status === 422) return { kind: "rejected", status, text: reply.text };
  return { kind: "down", status, text: reply.text };
}

type Ask = (url: string, init?: { method?: "GET" | "POST" | "PUT" | "DELETE"; json?: unknown; timeoutMs?: number }) => Promise<RemoteReply>;

async function call(ask: Ask, server: string, method: "GET" | "POST" | "PUT" | "DELETE", path: string, json?: unknown): Promise<Step> {
  return classify(await ask(`${server}${path}`, { method, json }));
}

/** Wake-up before the server probes. Tests shrink the pauses. */
export const A6_WAKE = {
  attempts: 4,
  pauseMs: 3_000,
  /** Free Render servers take 20-40 s to answer the first request after a nap. */
  timeoutMs: 40_000,
  budgetMs: 90_000,
  sleep: (ms: number) => new Promise<void>((done) => setTimeout(done, ms)),
};

export async function wakeA6(server: string, ask: Ask): Promise<boolean> {
  const started = Date.now();
  for (let attempt = 0; attempt < A6_WAKE.attempts; attempt += 1) {
    const step = classify(await ask(attempt === 0 ? `${server}/` : `${server}/?wake=${attempt}`, { method: "GET", timeoutMs: A6_WAKE.timeoutMs }));
    if (step.kind === "ok" || step.kind === "missing" || step.kind === "refused" || step.kind === "rejected") return true;
    if (Date.now() - started + A6_WAKE.pauseMs >= A6_WAKE.budgetMs) break;
    await A6_WAKE.sleep(A6_WAKE.pauseMs);
  }
  return false;
}

type Chosen =
  | { kind: "none"; local: boolean }
  | { kind: "down" }
  | { kind: "missing" }
  | { kind: "open"; server: string; mongo: boolean };

async function chooseServer(origins: string[], ask: Ask): Promise<Chosen> {
  let sawDown = false;
  let sawMissing = false;
  let idle: { server: string } | null = null;
  const candidates = origins.slice(0, 3);
  // Wake every candidate at once; a sleeping host should not delay the others.
  const wakes = candidates.map((server) => wakeA6(server, ask));
  for (const [index, server] of candidates.entries()) {
    const woke = await wakes[index];
    if (!woke) {
      sawDown = true;
      continue;
    }
    const status = await call(ask, server, "GET", "/lab6/status");
    if (status.kind === "down") {
      sawDown = true;
      continue;
    }
    if (status.kind !== "ok" || !isStatusPayload(status.text)) {
      sawMissing = true;
      continue;
    }
    if (mongoConnected(status.text)) return { kind: "open", server, mongo: true };
    if (!idle) idle = { server };
  }
  // One candidate still asleep: don't grade a different host that isn't Mongo.
  if (sawDown) return { kind: "down" };
  if (idle) return { kind: "open", server: idle.server, mongo: false };
  if (sawMissing) return { kind: "missing" };
  return { kind: "none", local: false };
}

/* ------------------------------------------------------------------ */
/* documents                                                           */
/* ------------------------------------------------------------------ */

type Round = { state: "pass" | "fail" | "missing" | "down"; leftover?: string };

function fieldOf(doc: Rec, field: string): string {
  return String(doc[field] ?? "");
}

function findNamed(docs: Rec[], field: string, name: string): Rec | undefined {
  return docs.find((doc) => fieldOf(doc, field) === name);
}

async function readList(ask: Ask, server: string, path: string): Promise<{ step: Step; docs: Rec[] }> {
  const step = await call(ask, server, "GET", path);
  return { step, docs: step.kind === "ok" ? asArray(parseJson(step.text)) : [] };
}

async function deleteIds(ask: Ask, server: string, pathFor: (key: string) => string, keys: string[]) {
  for (const key of keys) {
    if (!key) continue;
    await call(ask, server, "DELETE", pathFor(key));
  }
}

async function sweepNamed(
  ask: Ask,
  server: string,
  listPath: string,
  field: string,
  names: string[],
  pathFor: (key: string) => string,
): Promise<string | undefined> {
  const listed = await readList(ask, server, listPath);
  if (listed.step.kind !== "ok") return names.find(Boolean);
  const hits = listed.docs.filter((doc) => names.includes(fieldOf(doc, field)));
  await deleteIds(ask, server, pathFor, hits.map(docKey));
  const again = await readList(ask, server, listPath);
  if (again.step.kind !== "ok") return names.find(Boolean);
  const still = again.docs.find((doc) => names.includes(fieldOf(doc, field)));
  return still ? fieldOf(still, field) : undefined;
}

function userBody(username: string): Rec {
  return {
    username,
    password: username,
    firstName: username,
    lastName: "Probe",
    email: `${username}@example.com`,
    section: "S101",
    role: "STUDENT",
  };
}

function mentionsUser(doc: Rec, key: string, username: string): boolean {
  if (docKey(doc) === key || fieldOf(doc, "username") === username) return true;
  if (fieldOf(doc, "user") === key) return true;
  return isObject(doc.user) && (docKey(doc.user) === key || fieldOf(doc.user, "username") === username);
}

/* ------------------------------------------------------------------ */
/* items                                                               */
/* ------------------------------------------------------------------ */

async function todosRound(ask: Ask, server: string): Promise<Round> {
  const title = probeToken("todo");
  const edited = `${title}-edited`;
  let key = "";
  try {
    const created = await call(ask, server, "POST", "/lab6/todos", { title, completed: false, description: title });
    if (created.kind !== "ok") return { state: created.kind === "down" ? "down" : created.kind === "missing" ? "missing" : "fail" };
    const listed = await readList(ask, server, "/lab6/todos");
    if (listed.step.kind !== "ok") return { state: listed.step.kind === "down" ? "down" : "fail" };
    const found = findNamed(listed.docs, "title", title);
    if (!found) return { state: "fail" };
    key = docKey(found);
    if (!key) return { state: "fail" };
    const hidden = await readList(ask, server, "/lab6/todos?completed=true");
    if (hidden.step.kind === "down") return { state: "down" };
    if (hidden.step.kind !== "ok" || findNamed(hidden.docs, "title", title)) return { state: "fail" };
    let updated = await call(ask, server, "PUT", `/lab6/todos/${encodeURIComponent(key)}`, { title: edited, completed: true });
    // The book never fixes the update route. A server that takes the id in the
    // body (PUT /lab6/todos) is as valid as one with :id in the path.
    if (updated.kind === "missing") {
      updated = await call(ask, server, "PUT", "/lab6/todos", { _id: key, id: key, title: edited, completed: true });
    }
    if (updated.kind === "down") return { state: "down" };
    if (updated.kind !== "ok") return { state: "fail" };
    const one = await call(ask, server, "GET", `/lab6/todos/${encodeURIComponent(key)}`);
    if (one.kind === "down") return { state: "down" };
    const body = one.kind === "ok" ? parseJson(one.text) : undefined;
    if (!isObject(body) || fieldOf(body, "title") !== edited || body.completed !== true) return { state: "fail" };
    const done = await readList(ask, server, "/lab6/todos?completed=true");
    if (done.step.kind !== "ok" || !findNamed(done.docs, "title", edited)) return { state: "fail" };
    // The book never teaches a ?completed= filter. ?completed=true is checked above
    // (absent before the update, present after). ?completed=false only has to answer.
    const open = await readList(ask, server, "/lab6/todos?completed=false");
    if (open.step.kind === "down") return { state: "down" };
    if (open.step.kind !== "ok") return { state: "fail" };
    const removed = await call(ask, server, "DELETE", `/lab6/todos/${encodeURIComponent(key)}`);
    if (removed.kind === "down") return { state: "down" };
    if (removed.kind !== "ok") return { state: "fail" };
    const after = await readList(ask, server, "/lab6/todos");
    if (after.step.kind !== "ok" || findNamed(after.docs, "title", edited) || findNamed(after.docs, "title", title)) return { state: "fail" };
    key = "";
    return { state: "pass" };
  } finally {
    const left = await sweepNamed(ask, server, "/lab6/todos", "title", [title, edited], (id) => `/lab6/todos/${encodeURIComponent(id)}`);
    if (key && !left) await call(ask, server, "DELETE", `/lab6/todos/${encodeURIComponent(key)}`);
    if (left) key = left;
  }
}

function containsFold(doc: Rec, fragment: string): boolean {
  const hay = `${fieldOf(doc, "firstName")} ${fieldOf(doc, "lastName")}`.toLowerCase();
  return hay.includes(fragment.toLowerCase());
}

async function usersRead(ask: Ask, server: string): Promise<Round> {
  const listed = await readList(ask, server, "/api/users");
  if (listed.step.kind === "down") return { state: "down" };
  if (listed.step.kind === "missing") return { state: "missing" };
  if (listed.step.kind !== "ok") return { state: "fail" };
  const people = listed.docs.filter((doc) => docKey(doc) && (fieldOf(doc, "username") || fieldOf(doc, "firstName")));
  if (people.length < 2) return { state: "fail" };
  const sample = people[0];
  const key = docKey(sample);
  const one = await call(ask, server, "GET", `/api/users/${encodeURIComponent(key)}`);
  if (one.kind === "down") return { state: "down" };
  if (one.kind !== "ok") return { state: "fail" };
  const single = parseJson(one.text);
  if (!isObject(single) || Array.isArray(parseJson(one.text)) || docKey(single) !== key) return { state: "fail" };
  const roles = [...new Set(people.map((doc) => fieldOf(doc, "role")).filter(Boolean))];
  if (roles.length < 2) return { state: "fail" };
  const role = roles[0];
  const byRole = await readList(ask, server, `/api/users?role=${encodeURIComponent(role)}`);
  if (byRole.step.kind === "down") return { state: "down" };
  if (byRole.step.kind !== "ok" || byRole.docs.length === 0) return { state: "fail" };
  if (byRole.docs.some((doc) => fieldOf(doc, "role") !== role)) return { state: "fail" };
  const outsider = people.find((doc) => fieldOf(doc, "role") !== role);
  if (outsider && byRole.docs.some((doc) => docKey(doc) === docKey(outsider))) return { state: "fail" };
  const named = people.find((doc) => fieldOf(doc, "firstName").length >= 4 || fieldOf(doc, "lastName").length >= 4);
  if (!named) return { state: "fail" };
  const source = fieldOf(named, "firstName").length >= 4 ? fieldOf(named, "firstName") : fieldOf(named, "lastName");
  const fragment = source.slice(0, 4);
  const missed = people.some((doc) => !containsFold(doc, fragment));
  if (!missed) return { state: "fail" };
  const byName = await readList(ask, server, `/api/users?name=${encodeURIComponent(fragment)}`);
  if (byName.step.kind === "down") return { state: "down" };
  if (byName.step.kind !== "ok" || !byName.docs.some((doc) => docKey(doc) === docKey(named))) return { state: "fail" };
  if (byName.docs.some((doc) => !containsFold(doc, fragment))) return { state: "fail" };
  return { state: "pass" };
}

async function coursesRead(ask: Ask, server: string): Promise<Round> {
  const listed = await readList(ask, server, "/api/courses");
  if (listed.step.kind === "down") return { state: "down" };
  if (listed.step.kind === "missing") return { state: "missing" };
  if (listed.step.kind !== "ok") return { state: "fail" };
  const courses = listed.docs.filter((doc) => docKey(doc) && typeof doc.name === "string" && !fieldOf(doc, "name").startsWith(A6_PROBE_PREFIX));
  return courses.length >= 3 ? { state: "pass" } : { state: "fail" };
}

async function courseRound(ask: Ask, server: string): Promise<Round> {
  const name = probeToken("course");
  const edited = `${name}-edited`;
  let key = "";
  try {
    const created = await call(ask, server, "POST", "/api/courses", { name, description: name });
    if (created.kind === "down") return { state: "down" };
    if (created.kind === "missing") return { state: "missing" };
    if (created.kind !== "ok") return { state: "fail" };
    const listed = await readList(ask, server, "/api/courses");
    if (listed.step.kind === "down") return { state: "down" };
    if (listed.step.kind !== "ok") return { state: "fail" };
    const found = findNamed(listed.docs, "name", name);
    if (!found) return { state: "fail" };
    key = docKey(found);
    if (!key) return { state: "fail" };
    const updated = await call(ask, server, "PUT", `/api/courses/${encodeURIComponent(key)}`, { name: edited, description: edited });
    if (updated.kind === "down") return { state: "down" };
    if (updated.kind !== "ok") return { state: "fail" };
    const again = await readList(ask, server, "/api/courses");
    if (again.step.kind !== "ok" || !findNamed(again.docs, "name", edited)) return { state: "fail" };
    const removed = await call(ask, server, "DELETE", `/api/courses/${encodeURIComponent(key)}`);
    if (removed.kind === "down") return { state: "down" };
    if (removed.kind !== "ok") return { state: "fail" };
    const after = await readList(ask, server, "/api/courses");
    if (after.step.kind !== "ok" || findNamed(after.docs, "name", edited) || findNamed(after.docs, "name", name)) return { state: "fail" };
    key = "";
    return { state: "pass" };
  } finally {
    await sweepNamed(ask, server, "/api/courses", "name", [name, edited], (id) => `/api/courses/${encodeURIComponent(id)}`);
  }
}

/** Book seed courses that have modules in modules.json (§6.3 import). */
export const A6_SEED_MODULE_COURSES = ["RS101", "RS102", "RS103", "RS104", "RS105", "RS106"];

async function modulesRead(ask: Ask, server: string): Promise<Round> {
  const listed = await readList(ask, server, "/api/courses");
  if (listed.step.kind === "down") return { state: "down" };
  if (listed.step.kind === "missing") return { state: "missing" };
  const ids = listed.docs.map(docKey).filter((id) => id && !id.startsWith(A6_PROBE_PREFIX));
  // Listed courses first; then the book's seed course ids, so a student who
  // deleted RS101–RS103 from courses while testing (their modules are still
  // in the modules collection) is graded on the route, not on leftover data
  // (Piazza CS4550-01 @160, Dec 6, 2026).
  const listedIds = ids.slice(0, 4);
  const seedIds = A6_SEED_MODULE_COURSES.filter((id) => !listedIds.includes(id));
  const signatures: string[] = [];
  let down = false;
  for (const [index, id] of [...listedIds, ...seedIds].entries()) {
    const seed = index >= listedIds.length;
    const result = await readList(ask, server, `/api/courses/${encodeURIComponent(id)}/modules`);
    if (result.step.kind === "missing") {
      if (seed) continue;
      return { state: "missing" };
    }
    if (result.step.kind === "down") {
      down = true;
      continue;
    }
    if (result.step.kind !== "ok") {
      if (seed) continue;
      return { state: "fail" };
    }
    if (result.docs.some((mod) => fieldOf(mod, "course") && fieldOf(mod, "course") !== id)) return { state: "fail" };
    if (result.docs.length > 0) signatures.push(JSON.stringify(result.docs.map((mod) => docKey(mod) || fieldOf(mod, "name")).sort()));
    if (new Set(signatures).size >= 2) return { state: "pass" };
  }
  return { state: down ? "down" : "fail" };
}

async function moduleRound(ask: Ask, server: string): Promise<Round> {
  const name = probeToken("module");
  const edited = `${name}-edited`;
  let key = "";
  let courseId = "";
  try {
    const listed = await readList(ask, server, "/api/courses");
    if (listed.step.kind === "down") return { state: "down" };
    if (listed.step.kind !== "ok") return { state: "fail" };
    const host = listed.docs.find((doc) => docKey(doc) && !fieldOf(doc, "name").startsWith(A6_PROBE_PREFIX));
    const other = listed.docs.find((doc) => docKey(doc) && host && docKey(doc) !== docKey(host));
    if (!host) return { state: "fail" };
    courseId = docKey(host);
    const created = await call(ask, server, "POST", `/api/courses/${encodeURIComponent(courseId)}/modules`, { name, description: name });
    if (created.kind === "down") return { state: "down" };
    if (created.kind === "missing") return { state: "missing" };
    if (created.kind !== "ok") return { state: "fail" };
    const mine = await readList(ask, server, `/api/courses/${encodeURIComponent(courseId)}/modules`);
    if (mine.step.kind === "down") return { state: "down" };
    if (mine.step.kind !== "ok") return { state: "fail" };
    const found = findNamed(mine.docs, "name", name);
    if (!found) return { state: "fail" };
    key = docKey(found);
    if (!key) return { state: "fail" };
    if (other) {
      const theirs = await readList(ask, server, `/api/courses/${encodeURIComponent(docKey(other))}/modules`);
      if (theirs.step.kind === "ok" && findNamed(theirs.docs, "name", name)) return { state: "fail" };
    }
    const updated = await call(ask, server, "PUT", `/api/modules/${encodeURIComponent(key)}`, { name: edited, description: edited });
    if (updated.kind === "down") return { state: "down" };
    if (updated.kind !== "ok") return { state: "fail" };
    const again = await readList(ask, server, `/api/courses/${encodeURIComponent(courseId)}/modules`);
    if (again.step.kind !== "ok" || !findNamed(again.docs, "name", edited)) return { state: "fail" };
    const removed = await call(ask, server, "DELETE", `/api/modules/${encodeURIComponent(key)}`);
    if (removed.kind === "down") return { state: "down" };
    if (removed.kind !== "ok") return { state: "fail" };
    const after = await readList(ask, server, `/api/courses/${encodeURIComponent(courseId)}/modules`);
    if (after.step.kind !== "ok" || findNamed(after.docs, "name", edited)) return { state: "fail" };
    key = "";
    return { state: "pass" };
  } finally {
    if (courseId) {
      await sweepNamed(ask, server, `/api/courses/${encodeURIComponent(courseId)}/modules`, "name", [name, edited], (id) => `/api/modules/${encodeURIComponent(id)}`);
    }
  }
}

async function enrollRound(ask: Ask, server: string): Promise<Round> {
  const username = probeToken("enroll");
  let userKey = "";
  let courseId = "";
  try {
    const courses = await readList(ask, server, "/api/courses");
    if (courses.step.kind === "down") return { state: "down" };
    if (courses.step.kind !== "ok") return { state: "fail" };
    const host = courses.docs.find((doc) => docKey(doc) && !fieldOf(doc, "name").startsWith(A6_PROBE_PREFIX));
    if (!host) return { state: "fail" };
    courseId = docKey(host);
    const created = await call(ask, server, "POST", "/api/users", userBody(username));
    if (created.kind === "down") return { state: "down" };
    if (created.kind === "missing") return { state: "missing" };
    if (created.kind !== "ok") return { state: "fail" };
    const people = await readList(ask, server, "/api/users");
    if (people.step.kind === "down") return { state: "down" };
    if (people.step.kind !== "ok") return { state: "fail" };
    const user = findNamed(people.docs, "username", username);
    if (!user) return { state: "fail" };
    userKey = docKey(user);
    if (!userKey) return { state: "fail" };
    const enrolled = await call(ask, server, "POST", `/api/users/${encodeURIComponent(userKey)}/courses/${encodeURIComponent(courseId)}`);
    if (enrolled.kind === "down") return { state: "down" };
    if (enrolled.kind === "missing") return { state: "missing" };
    if (enrolled.kind !== "ok") return { state: "fail" };
    const members = await readList(ask, server, `/api/courses/${encodeURIComponent(courseId)}/users`);
    if (members.step.kind === "down") return { state: "down" };
    if (members.step.kind !== "ok" || !members.docs.some((doc) => mentionsUser(doc, userKey, username))) return { state: "fail" };
    const gone = await call(ask, server, "DELETE", `/api/users/${encodeURIComponent(userKey)}/courses/${encodeURIComponent(courseId)}`);
    if (gone.kind === "down") return { state: "down" };
    if (gone.kind !== "ok") return { state: "fail" };
    const after = await readList(ask, server, `/api/courses/${encodeURIComponent(courseId)}/users`);
    if (after.step.kind !== "ok" || after.docs.some((doc) => mentionsUser(doc, userKey, username))) return { state: "fail" };
    return { state: "pass" };
  } finally {
    if (userKey && courseId) {
      await call(ask, server, "DELETE", `/api/users/${encodeURIComponent(userKey)}/courses/${encodeURIComponent(courseId)}`);
    }
    const people = await readList(ask, server, "/api/users");
    if (people.step.kind === "ok") {
      const hits = people.docs.filter((doc) => fieldOf(doc, "username") === username || fieldOf(doc, "firstName") === username);
      await deleteIds(ask, server, (id) => `/api/users/${encodeURIComponent(id)}`, hits.map(docKey));
    }
  }
}

async function accountRound(ask: Ask, server: string): Promise<Round> {
  const username = probeToken("account");
  const edited = `${username}-edited`;
  let key = "";
  try {
    const created = await call(ask, server, "POST", "/api/users/signup", userBody(username));
    if (created.kind === "down") return { state: "down" };
    if (created.kind === "missing") return { state: "missing" };
    if (created.kind !== "ok") return { state: "fail" };
    const listed = await readList(ask, server, "/api/users");
    if (listed.step.kind === "down") return { state: "down" };
    if (listed.step.kind !== "ok") return { state: "fail" };
    const found = listed.docs.filter((doc) => fieldOf(doc, "username") === username);
    if (found.length !== 1) return { state: "fail" };
    key = docKey(found[0]);
    if (!key) return { state: "fail" };
    const signed = await call(ask, server, "POST", "/api/users/signin", { username, password: username });
    if (signed.kind === "down") return { state: "down" };
    if (signed.kind !== "ok") return { state: "fail" };
    const session = parseJson(signed.text);
    if (!isObject(session) || fieldOf(session, "username") !== username) return { state: "fail" };
    const again = await call(ask, server, "POST", "/api/users/signup", userBody(username));
    if (again.kind === "down") return { state: "down" };
    const afterDup = await readList(ask, server, "/api/users");
    if (afterDup.step.kind !== "ok") return { state: "fail" };
    if (afterDup.docs.filter((doc) => fieldOf(doc, "username") === username).length !== 1) return { state: "fail" };
    const updated = await call(ask, server, "PUT", `/api/users/${encodeURIComponent(key)}`, { _id: key, firstName: edited });
    if (updated.kind === "down") return { state: "down" };
    if (updated.kind !== "ok") return { state: "fail" };
    const one = await call(ask, server, "GET", `/api/users/${encodeURIComponent(key)}`);
    if (one.kind !== "ok") return { state: one.kind === "down" ? "down" : "fail" };
    const body = parseJson(one.text);
    if (!isObject(body) || fieldOf(body, "firstName") !== edited) return { state: "fail" };
    const removed = await call(ask, server, "DELETE", `/api/users/${encodeURIComponent(key)}`);
    if (removed.kind === "down") return { state: "down" };
    if (removed.kind !== "ok") return { state: "fail" };
    const after = await readList(ask, server, "/api/users");
    if (after.step.kind !== "ok" || after.docs.some((doc) => fieldOf(doc, "username") === username)) return { state: "fail" };
    key = "";
    return { state: "pass" };
  } finally {
    const people = await readList(ask, server, "/api/users");
    if (people.step.kind === "ok") {
      const hits = people.docs.filter((doc) => fieldOf(doc, "username") === username);
      await deleteIds(ask, server, (id) => `/api/users/${encodeURIComponent(id)}`, hits.map(docKey));
    }
  }
}

async function assignmentRound(ask: Ask, server: string): Promise<Round> {
  const title = probeToken("assignment");
  const edited = `${title}-edited`;
  let key = "";
  let courseId = "";
  try {
    const courses = await readList(ask, server, "/api/courses");
    if (courses.step.kind === "down") return { state: "down" };
    if (courses.step.kind !== "ok") return { state: "fail" };
    const host = courses.docs.find((doc) => docKey(doc) && !fieldOf(doc, "name").startsWith(A6_PROBE_PREFIX));
    if (!host) return { state: "fail" };
    courseId = docKey(host);
    const listPath = `/api/courses/${encodeURIComponent(courseId)}/assignments`;
    const listed = await readList(ask, server, listPath);
    if (listed.step.kind === "down") return { state: "down" };
    if (listed.step.kind === "missing") return { state: "missing" };
    if (listed.step.kind !== "ok") return { state: "fail" };
    const created = await call(ask, server, "POST", listPath, { title, description: title, points: 1 });
    if (created.kind === "down") return { state: "down" };
    if (created.kind === "missing") return { state: "missing" };
    if (created.kind !== "ok") return { state: "fail" };
    const mine = await readList(ask, server, listPath);
    if (mine.step.kind !== "ok") return { state: mine.step.kind === "down" ? "down" : "fail" };
    const found = findNamed(mine.docs, "title", title);
    if (!found) return { state: "fail" };
    key = docKey(found);
    if (!key) return { state: "fail" };
    const updated = await call(ask, server, "PUT", `/api/assignments/${encodeURIComponent(key)}`, { title: edited, description: edited, points: 2 });
    if (updated.kind === "down") return { state: "down" };
    if (updated.kind !== "ok") return { state: "fail" };
    const again = await readList(ask, server, listPath);
    if (again.step.kind !== "ok" || !findNamed(again.docs, "title", edited)) return { state: "fail" };
    const removed = await call(ask, server, "DELETE", `/api/assignments/${encodeURIComponent(key)}`);
    if (removed.kind === "down") return { state: "down" };
    if (removed.kind !== "ok") return { state: "fail" };
    const after = await readList(ask, server, listPath);
    if (after.step.kind !== "ok" || findNamed(after.docs, "title", edited) || findNamed(after.docs, "title", title)) return { state: "fail" };
    key = "";
    return { state: "pass" };
  } finally {
    if (courseId) {
      await sweepNamed(
        ask,
        server,
        `/api/courses/${encodeURIComponent(courseId)}/assignments`,
        "title",
        [title, edited],
        (id) => `/api/assignments/${encodeURIComponent(id)}`,
      );
    }
  }
}

/* ------------------------------------------------------------------ */
/* judge                                                               */
/* ------------------------------------------------------------------ */

const WRITE_MISS: Record<string, string> = {
  "a6-lab-todos": "Create a todo at POST /lab6/todos, read it back from GET /lab6/todos (the completed filter too), update it, then delete it.",
  "a6-lab-users": "GET /api/users should return at least two people. One person loads at /api/users/:id. ?role= returns only that role, and ?name= matches part of a first or last name.",
  "a6-kambaz-courses": "GET /api/courses should return at least 3 courses, each with an _id and a name, from the connected database.",
  "a6-kambaz-course-crud": "POST /api/courses should stick: the new course shows up in GET /api/courses, a PUT changes its name, and DELETE removes it.",
  "a6-kambaz-modules": "/api/courses/:courseId/modules should return only that course's modules, so two courses return different lists.",
  "a6-kambaz-module-crud": "POST /api/courses/:courseId/modules should stick on that course, a PUT should change the name, and DELETE /api/modules/:moduleId should remove it.",
  "a6-kambaz-enroll": "Enroll a user with POST /api/users/:uid/courses/:cid, read them from GET /api/courses/:cid/users, then unenroll so they disappear from that list.",
  "a6-kambaz-account": "POST /api/users/signup should create a user that GET /api/users returns. Sign in with that username and password, reject a second signup of the same username, and delete the user.",
  "a6-kambaz-assignments-oyo": "GET /api/courses/:courseId/assignments should return an array, and create, update, and delete should stick for one assignment.",
};

const WRITE_PASS: Record<string, string> = {
  "a6-lab-todos": "A todo was created, read back, marked completed, and deleted on your server.",
  "a6-lab-users": "Your server listed users, loaded one, and filtered by role and by part of a name.",
  "a6-kambaz-courses": "Your server returned at least 3 courses from the connected database.",
  "a6-kambaz-course-crud": "A course was created, renamed, read back, and deleted on your server.",
  "a6-kambaz-modules": "Your server returned each course's own modules.",
  "a6-kambaz-module-crud": "A module was created on one course, renamed, and deleted.",
  "a6-kambaz-enroll": "A probe user was enrolled, listed for that course, unenrolled, and deleted.",
  "a6-kambaz-account": "Signup stored a user, sign in returned that user, a duplicate signup did not, and the user was deleted.",
  "a6-kambaz-assignments-oyo": "An assignment was created, renamed, and deleted for one course.",
};

export const A6_DATA_IDS = [
  "a6-lab-todos",
  "a6-lab-users",
  "a6-kambaz-courses",
  "a6-kambaz-course-crud",
  "a6-kambaz-modules",
  "a6-kambaz-module-crud",
  "a6-kambaz-enroll",
  "a6-kambaz-account",
  "a6-kambaz-assignments-oyo",
] as const;

const ROUNDS: Record<(typeof A6_DATA_IDS)[number], (ask: Ask, server: string) => Promise<Round>> = {
  "a6-lab-todos": todosRound,
  "a6-lab-users": usersRead,
  "a6-kambaz-courses": coursesRead,
  "a6-kambaz-course-crud": courseRound,
  "a6-kambaz-modules": modulesRead,
  "a6-kambaz-module-crud": moduleRound,
  "a6-kambaz-enroll": enrollRound,
  "a6-kambaz-account": accountRound,
  "a6-kambaz-assignments-oyo": assignmentRound,
};

function verdictFor(id: string, round: Round): AutoVerdict {
  const miss = WRITE_MISS[id];
  const note = leftoverNote(round.leftover);
  if (round.state === "pass") return { kind: "pass", message: WRITE_PASS[id] };
  if (round.state === "down") return { kind: "unreachable", message: RECHECK + note };
  if (round.state === "missing") return { kind: "fail", message: `${miss} (Your server returned HTTP 404.)${note}` };
  return { kind: "fail", message: miss + note };
}

function fill(ids: readonly string[], verdict: AutoVerdict, into: Record<string, AutoVerdict>) {
  for (const id of ids) into[id] = verdict;
}

export async function judgeA6(ctx: AutoJudgeContext): Promise<Record<string, AutoVerdict>> {
  const out: Record<string, AutoVerdict> = {};
  const pages = ctx.structure.labsHtml;
  const found = serverCandidates(pages, ctx.structure.siteHost);
  const ask: Ask = ctx.requestRemote ?? (async () => ({ ok: false, missing: false, text: "" }));
  const serverIds = ["a6-lab-server", "a6-lab-mongo", ...A6_DATA_IDS];

  if (found.origins.length === 0) {
    const message = found.local
      ? "The server links on your Vercel deployment point at localhost. Set NEXT_PUBLIC_HTTP_SERVER on Vercel to your new Render (or Heroku) URL, link that root on the Labs pages, and redeploy (§6.5)."
      : "We couldn't find an https link to your Node server on the Labs pages (a /lab6 or /lab5 link, or the server's root URL).";
    fill(serverIds, { kind: "fail", message }, out);
    return out;
  }

  const chosen = await chooseServer(found.origins, ask);
  if (chosen.kind === "down" || chosen.kind === "none") {
    fill(serverIds, { kind: "unreachable", message: RECHECK }, out);
    return out;
  }
  if (chosen.kind === "missing") {
    fill(
      serverIds,
      { kind: "fail", message: "Your server should answer /lab6/status with its Mongo connection. This check did not create or change a record." },
      out,
    );
    return out;
  }

  out["a6-lab-server"] = {
    kind: "pass",
    message: "The Labs pages point at your deployed server, and /lab6/status answered.",
  };
  if (!chosen.mongo) {
    out["a6-lab-mongo"] = {
      kind: "fail",
      message: " /lab6/status should report that Mongoose is connected and DATABASE_CONNECTION_STRING is set. A server that is still using in-memory arrays does not pass.".trim(),
    };
    fill(A6_DATA_IDS, { kind: "fail", message: NO_MONGO }, out);
    return out;
  }
  out["a6-lab-mongo"] = {
    kind: "pass",
    message: "Your server reported a MongoDB connection at /lab6/status.",
  };
  for (const id of A6_DATA_IDS) {
    const round = await ROUNDS[id](ask, chosen.server);
    out[id] = verdictFor(id, round);
  }
  return out;
}

/* ------------------------------------------------------------------ */
/* fallbacks                                                           */
/* ------------------------------------------------------------------ */

const LAB6: StructureTarget = { kind: "path", path: "/labs/lab6", name: "the Lab 6 page" };

function fallback(entry: Omit<StructureFallback, "structureOnly" | "onMiss">): StructureFallback {
  return { onMiss: "fail", ...entry, structureOnly: true };
}

const serverFallback = (looksFor: string, missMessage: string): StructureFallback =>
  fallback({ looksFor, missMessage, target: LAB6, test: () => "review" });

export const A6_STRUCTURE_FALLBACKS: Readonly<Record<string, StructureFallback>> = {
  "a6-delivery-server-links": fallback({
    looksFor: "links to your Node server's GitHub repository and to your deployed server",
    missMessage:
      "The Labs pages should also link to your Node server's GitHub repository and to the root URL of your new deployed server (Render or Heroku).",
    target: { kind: "labs" },
    test: (html, ctx) => labsHaveServerLinks(html, ctx),
  }),
  "a6-lab-page": fallback({
    looksFor: `the Lab 6 page with its sections (at least ${A6_MIN_LAB_HEADINGS} headings)`,
    missMessage: `/labs/lab6 should show a titled section for the connection, todos, and users exercises (we found fewer than ${A6_MIN_LAB_HEADINGS} headings, or the starter page).`,
    target: LAB6,
    test: (html) => lab6HasSections(html),
  }),
  "a6-lab-server": serverFallback("a deployed server that answers /lab6/status", "Your deployed server should answer /lab6/status."),
  "a6-lab-mongo": serverFallback("a MongoDB connection", NO_MONGO),
  ...Object.fromEntries(A6_DATA_IDS.map((id) => [id, serverFallback(WRITE_PASS[id], WRITE_MISS[id])])),
};
