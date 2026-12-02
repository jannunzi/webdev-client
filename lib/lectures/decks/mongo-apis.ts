import { COVER_MONGO } from "../cover-colors";
import { CHAPTER_5_CARRYOVER_NOTE, type LectureSlide } from "../types";

function sectionSlide(id: string, headline: string): LectureSlide {
  return {
    id,
    title: "WEB DEV",
    kind: "title",
    cover: {
      color: COVER_MONGO,
      icon: "server",
      headline,
      balanceHeadline: true,
    },
    bullets: ["Chapter 6 · Mongo APIs", headline],
  };
}

export const MONGO_APIS_SLIDES: LectureSlide[] = [
{
    id: "title",
    title: "WEB DEV",
    kind: "title",
    cover: {
      color: COVER_MONGO,
      icon: "server",
      headline: "Persisting Users",
    },
    bullets: [
      "Chapter 6 · Mongo APIs",
      "Async routes, then find all",
    ],
  },
{
    id: "users-picture",
    title: "Users from the Page to Mongo",
    kind: "demo",
    bullets: [
      "The account screens still call the same Express routes.",
      "Each route calls the Users DAO, and the DAO is the only code that talks to MongoDB.",
      "A route never imports Mongoose. Each action still needs a DAO function, a route, and an axios call.",
    ],
    diagram: "users-stack",
  },
  sectionSlide("section-signin", "Sign In"),
{
    id: "dao-signin",
    title: "Users DAO finds by credentials",
    kind: "demo",
    bullets: [
      "`findUserByCredentials` returns the document whose `username` and `password` match.",
    ],
    code: `import model from "./model";

const findUserByCredentials = (username, password) =>
  model.findOne({ username, password });

export default function UsersDao() {
  return { findUserByCredentials };
}`,
    codeLanguage: "ts",
    codeFile: "webdev-server/Kambaz/Users/dao.ts",
    diagram: "users-signin",
    diagramFocus: "dao",
  },
{
    id: "routes-dao",
    title: "Routes call the users DAO",
    kind: "demo",
    bullets: [
      "`UserRoutes(app)` and `UsersDao()` no longer take `db`. The data comes from MongoDB through the model",
    ],
    code: `import UsersDao from "./dao";

export default function UserRoutes(app) {
  const dao = UsersDao();
}`,
    codeLanguage: "ts",
    codeFile: "webdev-server/Kambaz/Users/routes.ts",
    diagram: "users-routes-wire",
    diagramFocus: "routes",
  },
{
    id: "signin",
    title: "Signin checks the password",
    kind: "demo",
    bullets: [
      "`await` `findUserByCredentials` before the session is set",
    ],
    code: `  const signin = async (req, res) => {
    const { username, password } = req.body;
    const currentUser = await dao.findUserByCredentials(username, password);
    if (!currentUser) {
      res.status(401).json({ message: "Unable to login. Try again later." });
      return;
    }
    req.session["currentUser"] = currentUser;
    res.json(currentUser);
  };
  app.post("/api/users/signin", signin);`,
    codeLanguage: "ts",
    codeFile: "webdev-server/Kambaz/Users/routes.ts",
    diagram: "users-signin",
    diagramFocus: "routes",
  },
{
    id: "index-wire",
    title: "Register the user routes",
    kind: "demo",
    bullets: [
      "`index.ts` calls `UserRoutes(app)` with no database argument",
    ],
    code: `import UserRoutes from "./Kambaz/Users/routes";

UserRoutes(app);`,
    codeLanguage: "ts",
    codeFile: "webdev-server/index.ts",
  },
{
    id: "signin-client",
    title: "Client posts sign-in (Chapter 5)",
    carryoverNote: CHAPTER_5_CARRYOVER_NOTE,
    kind: "demo",
    bullets: [
      "`axiosWithCredentials` sends the session cookie with the username and password.",
    ],
    code: `import axios from "axios";

const axiosWithCredentials = axios.create({ withCredentials: true });
const HTTP_SERVER = process.env.NEXT_PUBLIC_HTTP_SERVER;
const USERS_API = \`\${HTTP_SERVER}/api/users\`;

export const signin = async (credentials: { username: string; password: string }) => {
  const response = await axiosWithCredentials.post(
    \`\${USERS_API}/signin\`,
    credentials,
  );
  return response.data;
};`,
    codeLanguage: "ts",
    codeFile: "app/(kambaz)/account/client.ts",
    diagram: "users-signin",
    diagramFocus: "client",
  },
{
    id: "signin-ui",
    title: "Storing the signed-in user (Chapter 5)",
    carryoverNote: CHAPTER_5_CARRYOVER_NOTE,
    kind: "demo",
    bullets: [
      "`setCurrentUser(user)` then navigate to Dashboard",
    ],
    code: `import * as client from "../client";

const { setCurrentUser } = useAccountContext();
const signin = async () => {
  const user = await client.signin(credentials);
  if (!user) return;
  setCurrentUser(user);
  router.push("/dashboard");
};`,
    codeLanguage: "tsx",
    codeFile: "app/(kambaz)/account/signin/page.tsx",
    diagram: "users-signin",
    diagramFocus: "ui",
  },
{
    id: "signin-live",
    title: "Sign-in reads a user document",
    kind: "demo",
    bullets: [
      "Sign in with a username and password stored in MongoDB.",
      "Submit stores the user on the session and opens the Dashboard.",
    ],
    embed: "kambaz-styled-signin",
  },
  sectionSlide("section-signup", "Sign Up"),
{
    id: "dao-create",
    title: "Users DAO creates a user",
    kind: "demo",
    bullets: [
      "`createUser` copies the user, sets `_id` with `uuidv4()`, and inserts it",
      "`findUserByUsername` returns the document with that `username`",
    ],
    code: `import { v4 as uuidv4 } from "uuid";

const createUser = (user) => {
  const newUser = { ...user, _id: uuidv4() };
  return model.create(newUser);
};
const findUserByUsername = (username) =>
  model.findOne({ username });
return { findUserByCredentials, createUser, findUserByUsername };`,
    codeLanguage: "ts",
    codeFile: "webdev-server/Kambaz/Users/dao.ts",
    diagram: "users-dao-account",
    diagramFocus: "dao",
  },
{
    id: "signup",
    title: "Signup creates the account",
    kind: "demo",
    bullets: [
      "`findUserByUsername` rejects a name that already exists",
    ],
    code: `  const signup = async (req, res) => {
    const existing = await dao.findUserByUsername(req.body.username);
    if (existing) {
      res.status(400).json({ message: "Username already taken" });
      return;
    }
    const currentUser = await dao.createUser(req.body);
    req.session["currentUser"] = currentUser;
    res.json(currentUser);
  };
  app.post("/api/users/signup", signup);`,
    codeLanguage: "ts",
    codeFile: "webdev-server/Kambaz/Users/routes.ts",
    diagram: "users-signup",
    diagramFocus: "routes",
  },
{
    id: "signup-client",
    title: "Client posts sign-up (Chapter 5)",
    carryoverNote: CHAPTER_5_CARRYOVER_NOTE,
    kind: "demo",
    bullets: [
      "Add signup beside signin. `USERS_API` and `axiosWithCredentials` are already declared there.",
    ],
    code: `export const signup = async (user: { username: string; password: string }) => {
  const response = await axiosWithCredentials.post(
    \`\${USERS_API}/signup\`,
    user,
  );
  return response.data;
};`,
    codeLanguage: "ts",
    codeFile: "app/(kambaz)/account/client.ts",
    diagram: "users-signup",
    diagramFocus: "client",
  },
{
    id: "signup-ui",
    title: "Storing the signed-up user (Chapter 5)",
    carryoverNote: CHAPTER_5_CARRYOVER_NOTE,
    kind: "demo",
    bullets: [
      "Same pattern as sign in, then go to Profile",
    ],
    code: `const { setCurrentUser } = useAccountContext();
const signup = async () => {
  const current = await client.signup(user);
  setCurrentUser(current);
  router.push("/account/profile");
};`,
    codeLanguage: "tsx",
    codeFile: "app/(kambaz)/account/signup/page.tsx",
    diagram: "users-signup",
    diagramFocus: "ui",
  },
{
    id: "signup-live",
    title: "Sign-up inserts a user document",
    kind: "demo",
    bullets: [
      "Fill in a new username and password.",
      "Submit inserts a user document and opens Profile.",
    ],
    embed: "kambaz-ch4-signup",
  },
  sectionSlide("section-finding", "Finding Users"),
{
    id: "purpose",
    title: "Reading every user",
    kind: "demo",
    bullets: [
      "`GET /api/users` returns every document in the `users` collection.",
      "The Users page asks the account client, the client calls the route, and the route calls the DAO.",
    ],
    diagram: "users-read-all",
  },
{
    id: "dao-open",
    title: "Users DAO finds every user",
    kind: "demo",
    bullets: [
      "`model.find()` returns every document in `users`",
    ],
    code: `const findAllUsers = () => model.find();`,
    codeLanguage: "ts",
    codeFile: "webdev-server/Kambaz/Users/dao.ts",
    diagram: "users-read-all",
    diagramFocus: "dao",
  },
{
    id: "find-all-route",
    title: "The route sends every user",
    kind: "demo",
    bullets: [
      "`await` `findAllUsers`, then send that array as JSON",
    ],
    code: `const findAllUsers = async (req, res) => {
  const users = await dao.findAllUsers();
  res.json(users);
};
app.get("/api/users", findAllUsers);`,
    codeLanguage: "ts",
    codeFile: "webdev-server/Kambaz/Users/routes.ts",
    diagram: "users-read-all",
    diagramFocus: "routes",
  },
{
    id: "find-all-client",
    title: "The client requests every user",
    kind: "demo",
    bullets: [
      '`axiosWithCredentials` sends the session cookie',
    ],
    code: `export const findAllUsers = async () => {
  const response = await axiosWithCredentials.get(USERS_API);
  return response.data;
};`,
    codeLanguage: "ts",
    codeFile: "app/(kambaz)/account/client.ts",
    diagram: "users-read-all",
    diagramFocus: "client",
  },
sectionSlide("section-listing", "Listing Users"),
{
    id: "user-type",
    title: "Fields on a user",
    kind: "demo",
    bullets: [
      "`PeopleTable` and the Users page share this `User`",
    ],
    code: `export type User = {
  _id: string;
  firstName: string;
  lastName: string;
  username: string;
  role: string;
  loginId?: string;
  section?: string;
  lastActivity?: string;
  totalActivity?: string;
};`,
    codeLanguage: "tsx",
    codeFile: "app/(kambaz)/account/users/page.tsx",
  },
{
    id: "list-table",
    title: "People table lists users",
    kind: "demo",
    bullets: [
      "`PeopleTable` draws one row for each user `findAllUsers` returned",
    ],
    code: `"use client";

import { FaUserCircle } from "react-icons/fa";
import type { User } from "../../../account/users/page";

export default function PeopleTable({
  users = [],
  fetchUsers,
}: {
  users?: User[];
  fetchUsers?: () => void;
}) {`,
    codeLanguage: "tsx",
    codeFile: "app/(kambaz)/courses/[cid]/people/Table.tsx",
  },
{
    id: "list-table-part-2",
    title: "Name through activity columns",
    kind: "demo",
    code: `  return (
    <div id="wd-people-table" className="overflow-x-auto">
      <table className="w-full border-collapse text-left text-sm">
        <thead>
          <tr className="border-b border-neutral-300">
            <th className="p-2">Name</th>
            <th className="p-2">Login ID</th>
            <th className="p-2">Section</th>
            <th className="p-2">Role</th>
            <th className="p-2">Last Activity</th>
            <th className="p-2">Total Activity</th>
          </tr>
        </thead>
        <tbody>`,
    codeLanguage: "tsx",
    codeFile: "app/(kambaz)/courses/[cid]/people/Table.tsx",
  },
{
    id: "list-table-part-3",
    title: "One row for each user",
    kind: "demo",
    code: `          {users.map((user) => (
            <tr key={user._id} className="odd:bg-neutral-50">
              <td className="wd-full-name p-2 text-nowrap">
                <FaUserCircle className="me-2 inline align-middle text-3xl text-neutral-500" />
                <span className="wd-first-name">{user.firstName}</span>{" "}
                <span className="wd-last-name">{user.lastName}</span>
              </td>
              <td className="wd-login-id p-2">{user.loginId}</td>
              <td className="wd-section p-2">{user.section}</td>
              <td className="wd-role p-2">{user.role}</td>
              <td className="wd-last-activity p-2">{user.lastActivity}</td>
              <td className="wd-total-activity p-2">{user.totalActivity}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}`,
    codeLanguage: "tsx",
    codeFile: "app/(kambaz)/courses/[cid]/people/Table.tsx",
  },
{
    id: "users-screen-intro",
    title: "Why a Users screen",
    kind: "demo",
    bullets: [
      "`fetchUsers` calls `findAllUsers` when the page opens",
      "A Users screen loads all users when it opens and displays them with PeopleTable",
      "People Details creates, updates, and deletes, so that list has to refresh afterward",
    ],
  },
{
    id: "users-screen",
    title: "Users page loads every user",
    kind: "demo",
    code: `"use client";

import { useEffect, useState } from "react";
import PeopleTable from "../../courses/[cid]/people/Table";
import * as client from "../client";

export type User = {`,
    codeLanguage: "tsx",
    codeFile: "app/(kambaz)/account/users/page.tsx",
    codeAddedLines: [1, [3, 5]],
    diagram: "users-read-all",
    diagramFocus: "ui",
  },
{
    id: "list-users-part-2",
    title: "Users page renders the table",
    kind: "demo",
    code: `};

export default function Users() {
  const [users, setUsers] = useState<User[]>([]);
  const fetchUsers = async () => {
    setUsers((await client.findAllUsers()) as User[]);
  };

  useEffect(() => {
    void fetchUsers();
  }, []);
  return (
    <div id="wd-account-users">
      <h3>Users</h3>
      <PeopleTable users={users} fetchUsers={() => void fetchUsers()} />
    </div>
  );
}`,
    codeLanguage: "tsx",
    codeFile: "app/(kambaz)/account/users/page.tsx",
  },
{
    id: "admin-link-intro",
    title: "Only an admin opens Users",
    kind: "demo",
    bullets: [
      "Only an `ADMIN` opens the Users screen",
      "`currentUser.role` comes from `useAccountContext()`",
      "`nick_fury` is an ADMIN in the sample users",
      "Sign in as `nick_fury` with password `fury123`",
    ],
  },
{
    id: "admin-link",
    title: "Account nav reads the user (Chapter 5)",
    carryoverNote: CHAPTER_5_CARRYOVER_NOTE,
    kind: "demo",
    code: `"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useAccountContext } from "./AccountContext";

export default function AccountNavigation() {
  const { currentUser } = useAccountContext();
  const links = currentUser ? (["profile"] as const) : (["signin", "signup"] as const);
  const pathname = usePathname() ?? "";`,
    codeLanguage: "tsx",
    codeFile: "app/(kambaz)/account/Navigation.tsx",
  },
{
    id: "admin-link-part-2",
    title: "Sign-in and profile links (Chapter 5)",
    carryoverNote: CHAPTER_5_CARRYOVER_NOTE,
    kind: "demo",
    code: `  return (
    <div id="wd-account-navigation">
      {links.map((link) => (
        <span key={link}>
          <Link href={\`/account/\${link}\`}
            className={pathname.endsWith(link) ? "font-semibold text-black" : "text-red-600"}
          >
            {link === "signin"
              ? "Signin"
              : link === "signup"
                ? "Signup"
                : "Profile"}
          </Link>
          <br />
        </span>
      ))}`,
    codeLanguage: "tsx",
    codeFile: "app/(kambaz)/account/Navigation.tsx",
  },
{
    id: "admin-link-part-3",
    title: "Users link is ADMIN only",
    kind: "demo",
    code: `      {currentUser && currentUser.role === "ADMIN" && (
        <>
          <Link href="/account/users"
            className={pathname.endsWith("users") ? "font-semibold text-black" : "text-red-600"}
          >
            Users
          </Link>
          <br />
        </>
      )}
    </div>
  );
}`,
    codeLanguage: "tsx",
    codeFile: "app/(kambaz)/account/Navigation.tsx",
  },
{
    id: "people-table-live",
    title: "The user table is on screen",
    kind: "demo",
    bullets: [
      "Each row is a user `findAllUsers` returned",
    ],
    embed: "kambaz-people-table-file",
  },
sectionSlide("section-one-user", "One User"),
{
    id: "read-one-dao",
    title: "Retrieving a User by ID",
    kind: "demo",
    bullets: [
      '`findById` reads the document whose `_id` is `userId`',
    ],
    code: `const findUserById = (userId) => model.findById(userId);`,
    codeLanguage: "ts",
    codeFile: "webdev-server/Kambaz/Users/dao.ts",
    diagram: "users-read-one",
    diagramFocus: "dao",
  },
{
    id: "read-one-server",
    title: "The route returns that user",
    kind: "demo",
    bullets: [
      '`GET /api/users/:userId` returns that document',
    ],
    code: `const findUserById = async (req, res) => {
  const user = await dao.findUserById(req.params.userId);
  res.json(user);
};
app.get("/api/users/:userId", findUserById);`,
    codeLanguage: "ts",
    codeFile: "webdev-server/Kambaz/Users/routes.ts",
    diagram: "users-read-one",
    diagramFocus: "routes",
  },
{
    id: "read-one-client",
    title: "The client requests that user",
    kind: "demo",
    bullets: [
      '`findUserById` appends the id to `USERS_API`',
    ],
    code: `export const findUserById = async (id: string) => {
  const response = await axios.get(\`\${USERS_API}/\${id}\`);
  return response.data;
};`,
    codeLanguage: "ts",
    codeFile: "app/(kambaz)/account/client.ts",
    diagram: "users-read-one",
    diagramFocus: "client",
  },
{
    id: "details-show",
    title: "PeopleDetails loads one user",
    kind: "demo",
    bullets: [
      "`fetchUser` calls `findUserById` and the panel shows that user",
    ],
    code: `"use client";

import { useEffect, useState } from "react";
import { FaCheck, FaUserCircle } from "react-icons/fa";
import { FaPencil } from "react-icons/fa6";
import { IoCloseSharp } from "react-icons/io5";
import * as client from "../../../account/client";
import type { User } from "../../../account/users/page";

export default function PeopleDetails({
  uid,
  onClose,
}: {
  uid: string | null;
  onClose: () => void;`,
    codeLanguage: "tsx",
    codeFile: "app/(kambaz)/courses/[cid]/people/Details.tsx",
    diagram: "users-read-one",
    diagramFocus: "ui",
  },
{
    id: "details-show-part-2",
    title: "PeopleDetails fetches on open",
    kind: "demo",
    code: `}) {
  const [user, setUser] = useState<Partial<User>>({});
  const fetchUser = async () => {
    if (!uid) return;
    const next = await client.findUserById(uid);
    setUser(next ?? {});
  };
  useEffect(() => { if (uid) void fetchUser(); }, [uid]);
  if (!uid) return null;`,
    codeLanguage: "tsx",
    codeFile: "app/(kambaz)/courses/[cid]/people/Details.tsx",
  },
{
    id: "details-show-part-3",
    title: "PeopleDetails shows the name",
    kind: "demo",
    code: `  return (
    <div className="wd-people-details fixed top-0 end-0 bottom-0 z-20 w-full max-w-sm bg-white p-4 shadow">
      <button onClick={onClose} type="button" className="wd-close-details absolute end-2 top-2">
        <IoCloseSharp className="text-3xl" />
      </button>
      <div className="mt-2 text-center">
        <FaUserCircle className="me-2 text-4xl text-neutral-500" />
      </div>
      <hr />`,
    codeLanguage: "tsx",
    codeFile: "app/(kambaz)/courses/[cid]/people/Details.tsx",
  },
{
    id: "details-show-part-4",
    title: "PeopleDetails shows the fields",
    kind: "demo",
    code: `      <hr />
      <b>Roles:</b> <span className="wd-roles">{user.role}</span>
      <br />
      <b>Login ID:</b> <span className="wd-login-id">{user.loginId}</span>
      <br />
      <b>Section:</b> <span className="wd-section">{user.section}</span>
      <br />
      <b>Total Activity:</b> <span className="wd-total-activity">{user.totalActivity}</span>
      <button onClick={onClose} type="button" className="wd-cancel float-end me-2 rounded bg-neutral-200 px-3 py-1 text-sm">
        Cancel
      </button>
    </div>
  );
}`,
    codeLanguage: "tsx",
    codeFile: "app/(kambaz)/courses/[cid]/people/Details.tsx",
    codeAddedLines: [[2, 10], [13, 14]],
  },
{
    id: "table-imports",
    title: "Table imports PeopleDetails",
    kind: "demo",
    bullets: [
      "`useState` remembers whether the details panel is open",
    ],
    code: `"use client";

import { useState } from "react";
import { FaUserCircle } from "react-icons/fa";
import type { User } from "../../../account/users/page";
import PeopleDetails from "./Details";

export default function PeopleTable({`,
    codeLanguage: "tsx",
    codeFile: "app/(kambaz)/courses/[cid]/people/Table.tsx",
    codeAddedLines: [3, 6],
    diagram: "users-read-one",
    diagramFocus: "ui",
  },
{
    id: "table-state",
    title: "Table keeps the open user",
    kind: "demo",
    bullets: [
      "`showDetails` and `showUserId` are the open panel and its user",
    ],
    code: `}) {
  const [showDetails, setShowDetails] = useState(false);
  const [showUserId, setShowUserId] = useState<string | null>(null);

  return (`,
    codeLanguage: "tsx",
    codeFile: "app/(kambaz)/courses/[cid]/people/Table.tsx",
    codeAddedLines: [[2, 3]],
  },
{
    id: "table-click",
    title: "Table renders PeopleDetails",
    kind: "demo",
    bullets: [
      "The panel renders when `showDetails` is true",
    ],
    code: `    <div id="wd-people-table" className="overflow-x-auto">
      {showDetails && (
        <PeopleDetails uid={showUserId} onClose={() => {
            setShowDetails(false);
            fetchUsers?.();
          }} />
      )}`,
    codeLanguage: "tsx",
    codeFile: "app/(kambaz)/courses/[cid]/people/Table.tsx",
    codeAddedLines: [[2, 7]],
  },
{
    id: "table-click-name",
    title: "Name cell opens details",
    kind: "demo",
    bullets: [
      "A click stores that user's `_id` and opens the panel",
    ],
    code: `              <td className="wd-full-name p-2 text-nowrap">
                <span onClick={() => {
                    setShowDetails(true);
                    setShowUserId(user._id);
                  }} className="cursor-pointer text-decoration-none">
                  <FaUserCircle className="me-2 inline align-middle text-3xl text-neutral-500" />
                  <span className="wd-first-name">{user.firstName}</span>{" "}
                  <span className="wd-last-name">{user.lastName}</span>
                </span>
              </td>`,
    codeLanguage: "tsx",
    codeFile: "app/(kambaz)/courses/[cid]/people/Table.tsx",
    codeAddedLines: [[2, 5], 9],
  },
{
    id: "details-result",
    title: "Details shows one user",
    kind: "demo",
    bullets: [
      "Opening a name loads that one user with `GET /api/users/:userId`",
      "The panel shows the role, login id, section, and activity stored on that document",
    ],
    diagram: "users-details-result",
  },
sectionSlide("section-updating", "Updating a User"),
{
    id: "update-dao",
    title: "Saving the edited user",
    kind: "demo",
    bullets: [
      '`$set` writes the fields passed to `updateUser`',
    ],
    code: `const updateUser = (userId, user) =>
  model.updateOne({ _id: userId }, { $set: user });`,
    codeLanguage: "ts",
    codeFile: "webdev-server/Kambaz/Users/dao.ts",
    diagram: "users-update",
    diagramFocus: "dao",
  },
{
    id: "update-route",
    title: "The route stores the edit",
    kind: "demo",
    bullets: [
      '`PUT /api/users/:userId` stores the body on that document',
    ],
    code: `const updateUser = async (req, res) => {
  const { userId } = req.params;
  const userUpdates = req.body;
  await dao.updateUser(userId, userUpdates);
  const currentUser = req.session["currentUser"];
  if (currentUser && currentUser._id === userId) {
    req.session["currentUser"] = {
      ...currentUser, ...userUpdates };
  }
  res.json(currentUser);
};
app.put("/api/users/:userId", updateUser);`,
    codeLanguage: "ts",
    codeFile: "webdev-server/Kambaz/Users/routes.ts",
    diagram: "users-update",
    diagramFocus: "routes",
  },
{
    id: "update-client",
    title: "Client saves the edited user (Chapter 5)",
    carryoverNote: CHAPTER_5_CARRYOVER_NOTE,
    kind: "demo",
    bullets: [
      '`updateUser` sends `PUT` with the user object',
    ],
    code: `export const updateUser = async (user: { _id: string }) => {
  const response = await axiosWithCredentials.put(
    \`\${USERS_API}/\${user._id}\`,
    user,
  );
  return response.data;
};`,
    codeLanguage: "ts",
    codeFile: "app/(kambaz)/account/client.ts",
    diagram: "users-update",
    diagramFocus: "client",
  },
{
    id: "details-edit",
    title: "Details stores the edited name",
    kind: "demo",
    bullets: [
      "`fetchUser` stores the full name in `name`",
    ],
    code: `  const [user, setUser] = useState<Partial<User>>({});
  const [name, setName] = useState("");
  const [editing, setEditing] = useState(false);

  const fetchUser = async () => {
    if (!uid) return;
    const next = await client.findUserById(uid);
    setUser(next ?? {});
    setName(\`\${next?.firstName ?? ""} \${next?.lastName ?? ""}\`.trim());
  };`,
    codeLanguage: "tsx",
    codeFile: "app/(kambaz)/courses/[cid]/people/Details.tsx",
    codeAddedLines: [[2, 3], 9],
    diagram: "users-update",
    diagramFocus: "ui",
  },
{
    id: "details-edit-save",
    title: "Details saves the edited name",
    kind: "demo",
    bullets: [
      "`saveUser` splits the name and sends it with `updateUser`",
    ],
    code: `  if (!uid) return null;

  const saveUser = async () => {
    const [firstName, ...rest] = name.split(" ");
    const lastName = rest.join(" ") || user.lastName;
    const updatedUser = { ...user, firstName, lastName, _id: uid };
    await client.updateUser(updatedUser);
    setUser(updatedUser);
    setEditing(false);
    onClose();
  };

  return (`,
    codeLanguage: "tsx",
    codeFile: "app/(kambaz)/courses/[cid]/people/Details.tsx",
    codeAddedLines: [[3, 10]],
  },
{
    id: "details-edit-ui",
    title: "Details shows the pencil",
    kind: "demo",
    bullets: [
      "The pencil turns editing on. The check calls `saveUser`",
    ],
    code: `      <hr />
      <div className="text-lg text-red-700">
        {!editing && (
          <FaPencil onClick={() => setEditing(true)} className="wd-edit float-end mt-2 cursor-pointer text-base" />
        )}
        {editing && (
          <FaCheck onClick={() => void saveUser()} className="wd-save float-end me-2 mt-2 cursor-pointer text-base" />
        )}
        {!editing && (
          <div onClick={() => setEditing(true)} className="wd-name">
            {user.firstName} {user.lastName}
          </div>
        )}`,
    codeLanguage: "tsx",
    codeFile: "app/(kambaz)/courses/[cid]/people/Details.tsx",
    codeAddedLines: [[2, 11], 13],
  },
{
    id: "details-edit-input",
    title: "Details edits the name",
    kind: "demo",
    bullets: [
      "The input saves when you press Enter",
    ],
    code: `          <div onClick={() => setEditing(true)} className="wd-name">
            {user.firstName} {user.lastName}
          </div>
        )}
        {editing && (
          <input onChange={(e) => setName(e.target.value)} defaultValue={\`\${user.firstName ?? ""} \${user.lastName ?? ""}\`} className="wd-edit-name w-1/2 rounded border border-neutral-300 px-2 py-1"
            onKeyDown={(e) => {
              if (e.key === "Enter") void saveUser();
            }}
          />
        )}
      </div>
      <b>Roles:</b> <span className="wd-roles">{user.role}</span>`,
    codeLanguage: "tsx",
    codeFile: "app/(kambaz)/courses/[cid]/people/Details.tsx",
    codeAddedLines: [[6, 10]],
  },
{
    id: "update-result",
    title: "Save writes the new name",
    kind: "demo",
    bullets: [
      "Save sends `PUT /api/users/:userId` with the edited name",
      "The table shows the saved name. Fields that were not sent stay as they were",
    ],
    diagram: "users-update-result",
  },
sectionSlide("section-deleting", "Deleting a User"),
{
    id: "delete-dao",
    title: "Deleting a user by ID",
    kind: "demo",
    bullets: [
      '`findByIdAndDelete` removes that document',
    ],
    code: `const deleteUser = (userId) =>
  model.findByIdAndDelete(userId);`,
    codeLanguage: "ts",
    codeFile: "webdev-server/Kambaz/Users/dao.ts",
    diagram: "users-delete",
    diagramFocus: "dao",
  },
{
    id: "delete-route",
    title: "The route removes that user",
    kind: "demo",
    bullets: [
      '`DELETE /api/users/:userId` returns the DAO result',
    ],
    code: `const deleteUser = async (req, res) => {
  const status = await dao.deleteUser(req.params.userId);
  res.json(status);
};
app.delete("/api/users/:userId", deleteUser);`,
    codeLanguage: "ts",
    codeFile: "webdev-server/Kambaz/Users/routes.ts",
    diagram: "users-delete",
    diagramFocus: "routes",
  },
{
    id: "delete-client",
    title: "The client deletes that user",
    kind: "demo",
    bullets: [
      '`deleteUser` sends `DELETE` for that id',
    ],
    code: `export const deleteUser = async (userId: string) => {
  const response = await axios.delete(\`\${USERS_API}/\${userId}\`);
  return response.data;
};`,
    codeLanguage: "ts",
    codeFile: "app/(kambaz)/account/client.ts",
    diagram: "users-delete",
    diagramFocus: "client",
  },
{
    id: "details-delete",
    title: "Details deletes the open user",
    kind: "demo",
    bullets: [
      "`removeUser` calls `deleteUser`, then closes the panel",
    ],
    code: `    onClose();
  };

  const removeUser = async () => {
    await client.deleteUser(uid);
    onClose();
  };

  return (`,
    codeLanguage: "tsx",
    codeFile: "app/(kambaz)/courses/[cid]/people/Details.tsx",
    codeAddedLines: [[4, 5]],
    diagram: "users-delete",
    diagramFocus: "ui",
  },
{
    id: "details-delete-ui",
    title: "Details shows the delete button",
    kind: "demo",
    bullets: [
      "Delete sits above the Cancel button",
    ],
    code: `      <b>Total Activity:</b> <span className="wd-total-activity">{user.totalActivity}</span>
      <hr />
      <button onClick={() => void removeUser()} type="button" className="wd-delete float-end rounded bg-red-600 px-3 py-1 text-sm text-white">
        Delete
      </button>
      <button onClick={onClose} type="button" className="wd-cancel float-end me-2 rounded bg-neutral-200 px-3 py-1 text-sm">
        Cancel
      </button>`,
    codeLanguage: "tsx",
    codeFile: "app/(kambaz)/courses/[cid]/people/Details.tsx",
    codeAddedLines: [[3, 4]],
  },
{
    id: "delete-result",
    title: "Delete removes the user",
    kind: "demo",
    bullets: [
      "The request was `DELETE /api/users/:userId`",
      "The table renders the list after that user was removed",
    ],
    diagram: "users-delete-result",
  },
sectionSlide("section-filtering", "Filtering Users"),
{
    id: "filter-role-dao",
    title: "DAO finds users by role",
    kind: "demo",
    bullets: [
      "`findUsersByRole` returns users with that `role`",
      "`model.find` keeps documents whose `role` matches",
    ],
    code: `const findUsersByRole = (role) => model.find({ role });`,
    codeLanguage: "ts",
    codeFile: "webdev-server/Kambaz/Users/dao.ts",
    diagram: "users-filter-role",
    diagramFocus: "dao",
  },
{
    id: "filter-name-dao",
    title: "DAO finds users by name",
    kind: "demo",
    bullets: [
      "`findUsersByPartialName` matches part of a name",
      "`$or` matches `firstName` or `lastName`",
    ],
    code: `const findUsersByPartialName = (partialName) => {
  const regex = new RegExp(partialName, "i");
  return model.find({
    $or: [
      { firstName: { $regex: regex } },
      { lastName: { $regex: regex } },
    ],
  });
};`,
    codeLanguage: "ts",
    codeFile: "webdev-server/Kambaz/Users/dao.ts",
    diagram: "users-filter-name",
    diagramFocus: "dao",
  },
{
    id: "filter-route",
    title: "Route reads role and name",
    kind: "demo",
    bullets: [
      "`role` asks `findUsersByRole` and returns that list",
      "`name` asks `findUsersByPartialName`",
    ],
    code: `const findAllUsers = async (req, res) => {
  const { role, name } = req.query;
  if (role) {
    const users = await dao.findUsersByRole(role);
    res.json(users);
    return;
  }
  if (name) {
    const users = await dao.findUsersByPartialName(name);
    res.json(users);
    return;
  }
  const users = await dao.findAllUsers();
  res.json(users);
};`,
    codeLanguage: "ts",
    codeFile: "webdev-server/Kambaz/Users/routes.ts",
    codeAddedLines: [[2, 4], [8, 9]],
    diagram: "users-filter-name",
    diagramFocus: "routes",
  },
{
    id: "role-client",
    title: "Client finds users by role",
    kind: "demo",
    code: `export const findUsersByRole = async (role: string) => {
  const response = await axios.get(\`\${USERS_API}?role=\${role}\`);
  return response.data;
};`,
    codeLanguage: "ts",
    codeFile: "app/(kambaz)/account/client.ts",
    diagram: "users-filter-role",
    diagramFocus: "client",
  },
{
    id: "name-client",
    title: "Client finds users by name",
    kind: "demo",
    code: `export const findUsersByPartialName = async (name: string) => {
  const response = await axios.get(\`\${USERS_API}?name=\${encodeURIComponent(name)}\`);
  return response.data;
};`,
    codeLanguage: "ts",
    codeFile: "app/(kambaz)/account/client.ts",
    diagram: "users-filter-name",
    diagramFocus: "client",
  },
{
    id: "users-filter-state-2",
    title: "Users page remembers role and name",
    kind: "demo",
    bullets: [
      "`role` and `name` hold the current filters",
    ],
    code: `  const [users, setUsers] = useState<User[]>([]);
  const [role, setRole] = useState("");
  const [name, setName] = useState("");

  const fetchUsers = async () => {`,
    codeLanguage: "tsx",
    codeFile: "app/(kambaz)/account/users/page.tsx",
    codeAddedLines: [[2, 3]],
    diagram: "users-filter-role",
    diagramFocus: "ui",
  },
{
    id: "users-filters",
    title: "Users page filters the list",
    kind: "demo",
    bullets: [
      "`findUsersByRole` and `findUsersByPartialName` replace the list",
    ],
    code: `  }, []);

  const filterUsersByRole = async (next: string) => {
    setRole(next);
    if (next) setUsers((await client.findUsersByRole(next)) as User[]);
    else await fetchUsers();
  };

  const filterUsersByName = async (next: string) => {
    setName(next);
    if (next) setUsers((await client.findUsersByPartialName(next)) as User[]);
    else await fetchUsers();
  };

  return (`,
    codeLanguage: "tsx",
    codeFile: "app/(kambaz)/account/users/page.tsx",
    codeAddedLines: [[3, 6], [9, 12]],
  },
{
    id: "users-filters-ui",
    title: "Users page shows the filters",
    kind: "demo",
    bullets: [
      "The search box sits under the Users heading",
    ],
    code: `      <h3>Users</h3>
      <input onChange={(e) => void filterUsersByName(e.target.value)} value={name} placeholder="Search people" className="wd-filter-by-name me-2 mb-2 w-1/4 rounded border border-neutral-300 px-2 py-1" />`,
    codeLanguage: "tsx",
    codeFile: "app/(kambaz)/account/users/page.tsx",
    codeAddedLines: [2],
    diagram: "users-filter-name",
    diagramFocus: "ui",
  },
{
    id: "users-filters-roles",
    title: "Users page lists the roles",
    kind: "demo",
    code: `      <input onChange={(e) => void filterUsersByName(e.target.value)} value={name} placeholder="Search people" className="wd-filter-by-name me-2 mb-2 w-1/4 rounded border border-neutral-300 px-2 py-1" />
      <select onChange={(e) => void filterUsersByRole(e.target.value)} value={role} className="wd-select-role mb-2 w-1/4 rounded border border-neutral-300 px-2 py-1">
        <option value="">All Roles</option>
        <option value="STUDENT">Students</option>
        <option value="TA">Assistants</option>
        <option value="FACULTY">Faculty</option>
        <option value="ADMIN">Administrators</option>
      </select>
      <PeopleTable users={users} fetchUsers={() => void fetchUsers()} />`,
    codeLanguage: "tsx",
    codeFile: "app/(kambaz)/account/users/page.tsx",
    codeAddedLines: [[2, 8]],
  },
{
    id: "role-result",
    title: "Faculty narrows the list",
    kind: "demo",
    bullets: [
      "The role menu sends `GET /api/users` with the chosen role",
      "The table renders the users that filtered request returned",
    ],
    diagram: "users-role-result",
  },
{
    id: "name-result",
    title: "Stark narrows the list",
    kind: "demo",
    bullets: [
      "The search box sends the typed text as `?name=`",
      "The table renders the users whose first or last name matches",
    ],
    diagram: "users-name-result",
  },
sectionSlide("section-creating", "Creating a User"),
{
    id: "create-route",
    title: "The route posts a user",
    kind: "demo",
    bullets: [
      "`POST /api/users` inserts the body and returns the new document",
    ],
    code: `const createUser = async (req, res) => {
  const user = await dao.createUser(req.body);
  res.json(user);
};
app.post("/api/users", createUser);`,
    codeLanguage: "ts",
    codeFile: "webdev-server/Kambaz/Users/routes.ts",
    diagram: "users-create",
    diagramFocus: "routes",
  },
{
    id: "create-client",
    title: "The client creates a new user",
    kind: "demo",
    code: `export const createUser = async (user: Record<string, unknown>) => {
  const response = await axios.post(USERS_API, user);
  return response.data;
};`,
    codeLanguage: "ts",
    codeFile: "app/(kambaz)/account/client.ts",
    diagram: "users-create",
    diagramFocus: "client",
  },
{
    id: "users-create-import",
    title: "Users page imports the plus icon",
    kind: "demo",
    bullets: [
      "`FaPlus` is the icon on the add button",
    ],
    code: `import { useEffect, useState } from "react";
import { FaPlus } from "react-icons/fa";
import PeopleTable from "../../courses/[cid]/people/Table";`,
    codeLanguage: "tsx",
    codeFile: "app/(kambaz)/account/users/page.tsx",
    codeAddedLines: [2],
    diagram: "users-create",
    diagramFocus: "ui",
  },
{
    id: "users-create-ui",
    title: "Users page adds a person",
    kind: "demo",
    bullets: [
      "`createUser` posts a user and appends the result",
    ],
    code: `    if (next) setUsers((await client.findUsersByPartialName(next)) as User[]);
    else await fetchUsers();
  };

  const createUser = async () => {
    const user = (await client.createUser({
      firstName: "New",
      lastName: \`User \${users.length + 1}\`,
      username: \`newuser\${Date.now()}\`,
      password: "password123",
      section: "S101",
      role: "STUDENT",
    })) as User;
    setUsers([...users, user]);
  };

  return (`,
    codeLanguage: "tsx",
    codeFile: "app/(kambaz)/account/users/page.tsx",
    codeAddedLines: [[5, 14]],
  },
{
    id: "users-create-button",
    title: "Users page shows the add button",
    kind: "demo",
    bullets: [
      "The button sits above the Users heading",
    ],
    code: `  return (
    <div id="wd-account-users">
      <button onClick={() => void createUser()} type="button" className="wd-add-people float-end rounded bg-red-600 px-3 py-1.5 text-sm text-white">
        <FaPlus className="me-2 inline" />
        Users
      </button>
      <h3>Users</h3>`,
    codeLanguage: "tsx",
    codeFile: "app/(kambaz)/account/users/page.tsx",
    codeAddedLines: [[3, 6]],
  },
{
    id: "users-create-live",
    title: "+ User adds a document",
    kind: "demo",
    bullets: [
      "The add button, search box, and role menu are on screen",
      "The new row is the document `POST` returned",
    ],
    embed: "lab6-users",
  },
{
    id: "recap",
    title: "Users API, recap",
    kind: "content",
    bullets: [
      "`async` / `await` on signin and signup. The session is still set",
      "Filter by role, then by part of a name",
      "Open one user, then delete, save, and create",
    ],
  },
{
    id: "next-up",
    title: "Next: Courses in Mongo",
    kind: "title",
    bullets: [
      "Course schema and model, then find, create, delete, and update",
      "Dashboard add, edit, and delete write documents",
    ],
  }
];
