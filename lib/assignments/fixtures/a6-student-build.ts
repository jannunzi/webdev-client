/**
 * A Chapter 6 client (Labs pages) plus an in-memory Node server that
 * follows the book's Mongo routes. Tests mutate the server the way the
 * checker will, then assert the probe records are gone.
 */
import { A6_PROBE_PREFIX } from "../a6-structure";

export const A6_CLIENT_HOST = "webdev-client-git-a6-quentin-student.vercel.app";
export const A6_SERVER_HOST = "webdev-server-a6.onrender.com";

export type A6Reply = { status: number; body: string };

export type A6ServerOptions = {
  /** Status payload. "down" fails the socket; "missing" is HTTP 404. */
  status?: "connected" | "unset" | "down" | "missing";
  /** POST answers 201 but does not store the document. */
  forgetWrites?: boolean;
  /** ?role= returns the whole collection. */
  ignoreRole?: boolean;
  /** ?name= returns the whole collection. */
  ignoreName?: boolean;
  /** Assignment routes answer 404. */
  noAssignments?: boolean;
  /** A second signup inserts another user. */
  allowDuplicate?: boolean;
  /** How many seed courses to expose. */
  courseCount?: number;
  /** Every course returns the same module list. */
  sameModules?: boolean;
  /** Listed courses have no modules; seed RS101/RS102 were deleted from courses but their modules remain. */
  orphanSeedModules?: boolean;
  /** No module documents at all. */
  noModules?: boolean;
  /** PUT /api/courses/:id answers 500 and leaves the document. */
  coursePutFails?: boolean;
  /** Sign in always answers 401. */
  signinFails?: boolean;
  /** Todos update with PUT /lab6/todos and the _id in the body; PUT /:id is 404. */
  todoPutInBody?: boolean;
  /** ?completed=false returns every todo (only ?completed=true filters). */
  ignoreCompletedFalse?: boolean;
  /** No todo update route at all. */
  noTodoUpdate?: boolean;
};

type Doc = Record<string, unknown> & { _id: string };

const SEED_USERS: Doc[] = [
  { _id: "u1", username: "marion", password: "marion-secret", firstName: "Marion", lastName: "Stone", role: "FACULTY", email: "marion@example.com" },
  { _id: "u2", username: "grace", password: "grace-secret", firstName: "Grace", lastName: "Hopper", role: "STUDENT", email: "grace@example.com" },
  { _id: "u3", username: "alan", password: "alan-secret", firstName: "Alan", lastName: "Turing", role: "ADMIN", email: "alan@example.com" },
];

const SEED_COURSES: Doc[] = [
  { _id: "c1", name: "Course One", description: "First course" },
  { _id: "c2", name: "Course Two", description: "Second course" },
  { _id: "c3", name: "Course Three", description: "Third course" },
];

const SEED_MODULES: Record<string, Doc[]> = {
  c1: [{ _id: "m1", name: "Module One", description: "Intro", course: "c1" }],
  c2: [{ _id: "m2", name: "Module Two", description: "Next", course: "c2" }],
  c3: [{ _id: "m3", name: "Module Three", description: "Last", course: "c3" }],
};

let seq = 1000;
function nid(prefix: string): string {
  seq += 1;
  return `${prefix}${seq}`;
}

export type A6BookServer = {
  handle: (method: string, pathAndQuery: string, json?: unknown) => A6Reply;
  mutations: () => number;
  /** Names still stored that start with the grading prefix. */
  residue: () => string[];
};

export function createA6BookServer(options: A6ServerOptions = {}): A6BookServer {
  const users: Doc[] = SEED_USERS.map((user) => ({ ...user }));
  const courseCount = options.courseCount ?? 3;
  const courses: Doc[] = SEED_COURSES.slice(0, courseCount).map((course) => ({ ...course }));
  const modules = new Map<string, Doc[]>(
    courses.map((course) => [course._id, (SEED_MODULES[course._id] ?? []).map((mod) => ({ ...mod }))]),
  );
  if (options.orphanSeedModules || options.noModules) for (const key of modules.keys()) modules.set(key, []);
  if (options.orphanSeedModules) {
    modules.set("RS101", [{ _id: "M101", name: "Rocket Propulsion", description: "Intro", course: "RS101" }]);
    modules.set("RS102", [{ _id: "M201", name: "Aerodynamics", description: "Intro", course: "RS102" }]);
  }
  const todos: Doc[] = [
    { _id: "t1", title: "Read the chapter", completed: false, description: "Lab" },
    { _id: "t2", title: "Finished sample", completed: true, description: "Done" },
  ];
  const assignments = new Map<string, Doc[]>(courses.map((course) => [course._id, []]));
  const enrollments: { user: string; course: string }[] = [];
  let mutations = 0;
  const send = (status: number, value: unknown): A6Reply => ({
    status,
    body: typeof value === "string" ? value : JSON.stringify(value),
  });

  const store = (list: Doc[], doc: Doc): Doc => {
    if (!options.forgetWrites) list.push(doc);
    return doc;
  };

  function handle(method: string, pathAndQuery: string, json?: unknown): A6Reply {
    const url = new URL(pathAndQuery, "https://server.invalid");
    const path = url.pathname.replace(/\/+$/, "") || "/";
    const verb = method.toUpperCase();
    if (verb !== "GET") mutations += 1;
    const body = (json ?? {}) as Record<string, unknown>;

    if (path === "/" ) return send(200, "Welcome to the a6 server");

    if (path === "/lab6/status") {
      if (options.status === "down") return { status: 503, body: "unavailable" };
      if (options.status === "missing") return send(404, { message: "Cannot GET" });
      if (options.status === "unset") {
        return send(200, { mongo: false, database: "not configured", note: "DATABASE_CONNECTION_STRING is not set." });
      }
      return send(200, { mongo: true, database: "configured" });
    }

    if (path === "/lab6/todos") {
      if (verb === "GET") {
        const flag = url.searchParams.get("completed");
        const list = flag == null || (flag === "false" && options.ignoreCompletedFalse) ? todos : todos.filter((todo) => String(todo.completed) === flag);
        return send(200, list);
      }
      if (verb === "POST") {
        const doc = store(todos, {
          _id: typeof body._id === "string" ? body._id : nid("t"),
          title: body.title ?? "New todo",
          completed: Boolean(body.completed),
          description: body.description ?? "",
        });
        return send(201, doc);
      }
      if (verb === "PUT" && options.todoPutInBody) {
        const index = todos.findIndex((todo) => todo._id === String(body._id ?? ""));
        if (index < 0) return send(404, { message: "Todo not found" });
        if (!options.forgetWrites) todos[index] = { ...todos[index], ...body, _id: todos[index]._id };
        return send(200, todos[index]);
      }
    }

    const todoOne = /^\/lab6\/todos\/([^/]+)$/.exec(path);
    if (todoOne) {
      const id = decodeURIComponent(todoOne[1]);
      const index = todos.findIndex((todo) => todo._id === id);
      if (verb === "GET") return index < 0 ? send(404, { message: "Todo not found" }) : send(200, todos[index]);
      if (verb === "PUT" && (options.todoPutInBody || options.noTodoUpdate)) return send(404, { message: "Cannot PUT" });
      if (verb === "PUT") {
        if (index < 0) return send(404, { message: "Todo not found" });
        if (!options.forgetWrites) todos[index] = { ...todos[index], ...body, _id: id };
        return send(200, todos[index]);
      }
      if (verb === "DELETE") {
        if (index >= 0 && !options.forgetWrites) todos.splice(index, 1);
        return send(200, { deletedCount: index >= 0 ? 1 : 0 });
      }
    }

    if (path === "/api/users") {
      if (verb === "GET") {
        const role = url.searchParams.get("role");
        const name = url.searchParams.get("name");
        if (role && !options.ignoreRole) return send(200, users.filter((user) => user.role === role));
        if (name && !options.ignoreName) {
          const q = name.toLowerCase();
          return send(200, users.filter((user) => String(user.firstName).toLowerCase().includes(q) || String(user.lastName).toLowerCase().includes(q)));
        }
        return send(200, users);
      }
      if (verb === "POST") {
        const doc = store(users, { ...body, _id: nid("u") });
        return send(201, doc);
      }
    }

    if (path === "/api/users/signup" && verb === "POST") {
      const username = String(body.username ?? "");
      if (!options.allowDuplicate && users.some((user) => user.username === username)) {
        return send(400, { message: "Username already taken" });
      }
      const doc = store(users, { ...body, _id: nid("u") });
      return send(200, doc);
    }

    if (path === "/api/users/signin" && verb === "POST") {
      if (options.signinFails) return send(401, { message: "Unable to login. Try again later." });
      const user = users.find((row) => row.username === body.username && row.password === body.password);
      if (!user) return send(401, { message: "Unable to login. Try again later." });
      const safe = { ...user };
      delete safe.password;
      return send(200, safe);
    }

    const userCourse = /^\/api\/users\/([^/]+)\/courses\/([^/]+)$/.exec(path);
    if (userCourse) {
      const uid = decodeURIComponent(userCourse[1]);
      const cid = decodeURIComponent(userCourse[2]);
      if (verb === "POST") {
        if (!options.forgetWrites) enrollments.push({ user: uid, course: cid });
        return send(200, { enrolled: true });
      }
      if (verb === "DELETE") {
        const index = enrollments.findIndex((row) => row.user === uid && row.course === cid);
        if (index >= 0 && !options.forgetWrites) enrollments.splice(index, 1);
        return send(200, { deletedCount: index >= 0 ? 1 : 0 });
      }
    }

    const userOne = /^\/api\/users\/([^/]+)$/.exec(path);
    if (userOne && userOne[1] !== "signup" && userOne[1] !== "signin") {
      const id = decodeURIComponent(userOne[1]);
      const index = users.findIndex((user) => user._id === id);
      if (verb === "GET") return index < 0 ? send(404, { message: "User not found" }) : send(200, users[index]);
      if (verb === "PUT") {
        if (index < 0) return send(404, { message: "User not found" });
        if (!options.forgetWrites) users[index] = { ...users[index], ...body, _id: id };
        return send(200, users[index]);
      }
      if (verb === "DELETE") {
        if (index >= 0 && !options.forgetWrites) users.splice(index, 1);
        return send(200, { deletedCount: index >= 0 ? 1 : 0 });
      }
    }

    if (path === "/api/courses" && verb === "GET") return send(200, courses);
    if (path === "/api/courses" && verb === "POST") {
      const doc = store(courses, { ...body, _id: nid("c") });
      if (!options.forgetWrites) {
        modules.set(doc._id, []);
        assignments.set(doc._id, []);
      }
      return send(201, doc);
    }

    const courseUsers = /^\/api\/courses\/([^/]+)\/users$/.exec(path);
    if (courseUsers && verb === "GET") {
      const cid = decodeURIComponent(courseUsers[1]);
      const ids = new Set(enrollments.filter((row) => row.course === cid).map((row) => row.user));
      return send(200, users.filter((user) => ids.has(user._id)));
    }

    const courseModules = /^\/api\/courses\/([^/]+)\/modules$/.exec(path);
    if (courseModules) {
      const cid = decodeURIComponent(courseModules[1]);
      if (verb === "GET") {
        if (options.sameModules) return send(200, [...(modules.get(courses[0]?._id ?? "") ?? []), ...(modules.get(courses[1]?._id ?? "") ?? [])]);
        return send(200, modules.get(cid) ?? []);
      }
      if (verb === "POST") {
        const doc = { ...body, _id: nid("m"), course: cid };
        const list = modules.get(cid) ?? [];
        if (!options.forgetWrites) {
          list.push(doc as Doc);
          modules.set(cid, list);
        }
        return send(201, doc);
      }
    }

    const courseAssignments = /^\/api\/courses\/([^/]+)\/assignments$/.exec(path);
    if (courseAssignments) {
      if (options.noAssignments) return send(404, { message: "Cannot GET" });
      const cid = decodeURIComponent(courseAssignments[1]);
      if (verb === "GET") return send(200, assignments.get(cid) ?? []);
      if (verb === "POST") {
        const doc = { ...body, _id: nid("a"), course: cid } as Doc;
        const list = assignments.get(cid) ?? [];
        if (!options.forgetWrites) {
          list.push(doc);
          assignments.set(cid, list);
        }
        return send(201, doc);
      }
    }

    const courseOne = /^\/api\/courses\/([^/]+)$/.exec(path);
    if (courseOne) {
      const id = decodeURIComponent(courseOne[1]);
      const index = courses.findIndex((course) => course._id === id);
      if (verb === "GET") return index < 0 ? send(404, { message: "Course not found" }) : send(200, courses[index]);
      if (verb === "PUT") {
        if (options.coursePutFails) return { status: 500, body: "update failed" };
        if (index < 0) return send(404, { message: "Course not found" });
        if (!options.forgetWrites) courses[index] = { ...courses[index], ...body, _id: id };
        return send(200, { acknowledged: true, modifiedCount: 1 });
      }
      if (verb === "DELETE") {
        if (index >= 0 && !options.forgetWrites) courses.splice(index, 1);
        return send(200, { deletedCount: index >= 0 ? 1 : 0 });
      }
    }

    const moduleOne = /^\/api\/modules\/([^/]+)$/.exec(path);
    if (moduleOne) {
      const id = decodeURIComponent(moduleOne[1]);
      let owner = "";
      let index = -1;
      for (const [cid, list] of modules) {
        index = list.findIndex((mod) => mod._id === id);
        if (index >= 0) {
          owner = cid;
          break;
        }
      }
      const list = owner ? modules.get(owner) ?? [] : [];
      if (verb === "PUT") {
        if (index < 0) return send(404, { message: "Module not found" });
        if (!options.forgetWrites) list[index] = { ...list[index], ...body, _id: id };
        return send(200, list[index]);
      }
      if (verb === "DELETE") {
        if (index >= 0 && !options.forgetWrites) list.splice(index, 1);
        return send(200, { deletedCount: index >= 0 ? 1 : 0 });
      }
    }

    const assignmentOne = /^\/api\/assignments\/([^/]+)$/.exec(path);
    if (assignmentOne) {
      if (options.noAssignments) return send(404, { message: "Cannot GET" });
      const id = decodeURIComponent(assignmentOne[1]);
      let owner = "";
      let index = -1;
      for (const [cid, list] of assignments) {
        index = list.findIndex((row) => row._id === id);
        if (index >= 0) {
          owner = cid;
          break;
        }
      }
      const list = owner ? assignments.get(owner) ?? [] : [];
      if (verb === "PUT") {
        if (index < 0) return send(404, { message: "Assignment not found" });
        if (!options.forgetWrites) list[index] = { ...list[index], ...body, _id: id };
        return send(200, list[index]);
      }
      if (verb === "DELETE") {
        if (index >= 0 && !options.forgetWrites) list.splice(index, 1);
        return send(200, { deletedCount: index >= 0 ? 1 : 0 });
      }
    }

    return send(404, { message: `Cannot ${verb}` });
  }

  function residue(): string[] {
    const found: string[] = [];
    const scan = (doc: Doc) => {
      for (const value of Object.values(doc)) {
        if (typeof value === "string" && value.startsWith(A6_PROBE_PREFIX)) found.push(value);
      }
    };
    for (const doc of [...users, ...courses, ...todos]) scan(doc);
    for (const list of modules.values()) for (const doc of list) scan(doc);
    for (const list of assignments.values()) for (const doc of list) scan(doc);
    return found;
  }

  return {
    handle: (method, pathAndQuery, json) => handle(method, pathAndQuery, json),
    mutations: () => mutations,
    residue,
  };
}

export function a6Pages(host = A6_SERVER_HOST): Record<string, string> {
  const lab = (n: number, inner: string) =>
    `<html><body><h2>Lab ${n}</h2><p>${inner} This page is long enough to be a real lab page for the checker.</p></body></html>`;
  return {
    "/": `<html><body><h1>Kambaz</h1><p>Quentin Student</p><a href="/dashboard">Dashboard</a></body></html>`,
    "/labs": `<html><body><div>
      <h1>Labs</h1>
      <p id="wd-student-name">Quentin Student</p>
      <a id="wd-github" href="https://github.com/quentin-student/webdev-client">GitHub repository</a>
      <a id="wd-github-node" href="https://github.com/quentin-student/webdev-server">Node server repository</a>
      <a id="wd-server-root" href="https://${host}/">Node server</a>
      <a id="wd-lab1-link" href="/labs/lab1">Lab 1</a>
      <a id="wd-lab2-link" href="/labs/lab2">Lab 2</a>
      <a id="wd-lab3-link" href="/labs/lab3">Lab 3</a>
      <a id="wd-lab4-link" href="/labs/lab4">Lab 4</a>
      <a id="wd-lab5-link" href="/labs/lab5">Lab 5</a>
      <a id="wd-lab6-link" href="/labs/lab6">Lab 6</a>
      <a id="wd-kambaz-link" href="/dashboard">Kambaz</a>
    </div></body></html>`,
    "/labs/lab1": lab(1, "HTML examples stay on this page."),
    "/labs/lab2": lab(2, "CSS examples stay on this page."),
    "/labs/lab3": lab(3, "JavaScript examples stay on this page."),
    "/labs/lab4": lab(4, "State examples stay on this page."),
    "/labs/lab5": `<html><body><h2>Lab 5</h2><p>The HTTP server for this deployment is the new one.</p><a href="https://${host}/lab5/welcome">Welcome</a></body></html>`,
    "/labs/lab6": `<html><body><div>
      <h2>Lab 6</h2>
      <h3 id="wd-lab6-connection">Database connection</h3>
      <p>Read whether Mongoose is connected.</p>
      <a href="https://${host}/lab6/status">Connection status</a>
      <h3 id="wd-lab6-todos">Todos</h3>
      <p>Create, update, and delete a todo stored in the database.</p>
      <h3 id="wd-lab6-users">Users</h3>
      <p>List people, filter them, and open one person from the collection.</p>
    </div></body></html>`,
  };
}
