import { COVER_MONGO } from "../cover-colors";
import type { LectureSlide } from "../types";

function sectionSlide(id: string, headline: string): LectureSlide {
  return {
    id,
    title: "WEB DEV",
    kind: "title",
    cover: {
      color: COVER_MONGO,
      icon: "server",
      headline,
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
      headline: "Mongo APIs",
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
      "The Users page asks the account client for users.",
      "The client calls the Express routes, and each route calls the Users DAO.",
      "The DAO reads and writes the users collection.",
    ],
    diagram: "users-stack",
  },
{
    id: "purpose",
    title: "Implementing MongoDB APIs",
    kind: "demo",
    bullets: [
      "The DAO is the only code that talks to MongoDB, so a route never imports Mongoose.",
      "The React page still sends JSON to the same sign-in URL.",
      "Each action needs a DAO function, an Express route, and an axios call in the client.",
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
    code: `import model from "./model";

const findAllUsers = () => model.find();`,
    codeLanguage: "ts",
    codeFile: "webdev-server/Kambaz/Users/dao.ts",
    diagram: "users-read-all",
    diagramFocus: "dao",
  },
{
    id: "dao-create",
    title: "DAO creates and finds users",
    kind: "demo",
    bullets: [
      "`createUser` copies the user, sets `_id` with `uuidv4()`, and inserts it",
      "`findUserByUsername` returns the document with that `username`",
      "`findUserByCredentials` matches `username` and `password`",
    ],
    code: `import { v4 as uuidv4 } from "uuid";

const createUser = (user) => {
  const newUser = { ...user, _id: uuidv4() };
  return model.create(newUser);
};
const findUserByUsername = (username) =>
  model.findOne({ username });
const findUserByCredentials = (username, password) =>
  model.findOne({ username, password });`,
    codeLanguage: "ts",
    codeFile: "webdev-server/Kambaz/Users/dao.ts",
    diagram: "users-dao-account",
    diagramFocus: "dao",
  },
{
    id: "routes-dao",
    title: "Routes call UsersDao",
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
    id: "signup",
    title: "Signup awaits `createUser`",
    kind: "demo",
    bullets: [
      '`findUserByUsername` rejects a name that already exists',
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
  };`,
    codeLanguage: "ts",
    codeFile: "webdev-server/Kambaz/Users/routes.ts",
    diagram: "users-signup",
    diagramFocus: "routes",
  },
{
    id: "signin",
    title: "Signin awaits the database",
    kind: "demo",
    bullets: [
      '`await` `findUserByCredentials` before the session is set',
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
  };`,
    codeLanguage: "ts",
    codeFile: "webdev-server/Kambaz/Users/routes.ts",
    diagram: "users-signin",
    diagramFocus: "routes",
  },
sectionSlide("section-finding", "Finding Users"),
{
    id: "find-all-route",
    title: "Route returns users as JSON",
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
    id: "client-open",
    title: "Account client builds `USERS_API`",
    kind: "demo",
    code: `import axios from "axios";

const axiosWithCredentials = axios.create({ withCredentials: true });
export const HTTP_SERVER = process.env.NEXT_PUBLIC_HTTP_SERVER;
export const USERS_API = \`\${HTTP_SERVER}/api/users\`;`,
    codeLanguage: "ts",
    codeFile: "app/(kambaz)/account/client.ts",
  },
{
    id: "find-all-client",
    title: "Client GETs with credentials",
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
    id: "list-table",
    title: "People table lists users",
    kind: "demo",
    bullets: [
      "`PeopleTable` draws one row for each user `findAllUsers` returned",
    ],
    code: `"use client";

import { FaUserCircle } from "react-icons/fa";

export default function PeopleTable({
  users = [],
  fetchUsers,
}: {
  users?: Array<{
    _id: string;
    firstName: string;
    lastName: string;
    loginId?: string;
    section?: string;`,
    codeLanguage: "tsx",
    codeFile: "app/(kambaz)/courses/[cid]/people/Table.tsx",
    diagram: "users-read-all",
    diagramFocus: "ui",
  },
{
    id: "list-table-part-2",
    title: "People table props",
    kind: "demo",
    code: `    role?: string;
    lastActivity?: string;
    totalActivity?: string;
  }>;
  fetchUsers?: () => void;
}) {
  return (
    <div id="wd-people-table" className="overflow-x-auto">
      <table
        className="w-full border-collapse text-left text-sm"
      >`,
    codeLanguage: "tsx",
    codeFile: "app/(kambaz)/courses/[cid]/people/Table.tsx",
  },
{
    id: "list-table-part-3",
    title: "People table columns",
    kind: "demo",
    code: `        <thead>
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
    id: "list-table-part-4",
    title: "People table rows",
    kind: "demo",
    code: `          {users.map((user) => (
            <tr key={user._id} className="odd:bg-neutral-50">
              <td className="wd-full-name p-2 text-nowrap">
                  <FaUserCircle
                    className={
                      "me-2 inline align-middle " +
                      "text-3xl text-neutral-500"
                    }
                  />
                  <span className="wd-first-name">
                    {user.firstName}
                  </span>{" "}
                  <span className="wd-last-name">
                    {user.lastName}
                  </span>
              </td>
              <td className="wd-login-id p-2">
                {user.loginId}
              </td>
              <td className="wd-section p-2">
                {user.section}
              </td>
              <td className="wd-role p-2">{user.role}</td>
              <td className="wd-last-activity p-2">
                {user.lastActivity}
              </td>
              <td className="wd-total-activity p-2">
                {user.totalActivity}
              </td>
            </tr>`,
    codeLanguage: "tsx",
    codeFile: "app/(kambaz)/courses/[cid]/people/Table.tsx",
  },
{
    id: "list-table-part-5",
    title: "People table closes",
    kind: "demo",
    code: `          ))}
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

type User = {
  _id: string;
  firstName: string;
  lastName: string;
  username: string;
  role: string;
  email: string;
};`,
    codeLanguage: "tsx",
    codeFile: "app/(kambaz)/account/users/page.tsx",
    diagram: "users-read-all",
    diagramFocus: "ui",
  },
{
    id: "list-users-part-2",
    title: "Users page renders the table",
    kind: "demo",
    code: `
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
    title: "Account nav reads the user",
    kind: "demo",
    code: `"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useAccountContext } from "./AccountContext";

export default function AccountNavigation() {
  const { currentUser } = useAccountContext();
  const links = currentUser ? (["profile"] as const) : (["signin", "signup"] as const);
  const pathname = usePathname() ?? "";
  return (
    <div id="wd-account-navigation">
      {links.map((link) => (`,
    codeLanguage: "tsx",
    codeFile: "app/(kambaz)/account/Navigation.tsx",
  },
{
    id: "admin-link-part-2",
    title: "Account nav links",
    kind: "demo",
    code: `        <span key={link}>
          <Link
            href={\`/account/\${link}\`}
            className={
              pathname.endsWith(link) ? "font-semibold text-black" : "text-red-600"
            }
          >
            {link === "signin"
              ? "Signin"
              : link === "signup"
                ? "Signup"
                : "Profile"}
          </Link>
          <br />
        </span>
      ))}
      {currentUser && currentUser.role === "ADMIN" && (
        <>`,
    codeLanguage: "tsx",
    codeFile: "app/(kambaz)/account/Navigation.tsx",
  },
{
    id: "admin-link-part-3",
    title: "Users link is ADMIN only",
    kind: "demo",
    code: `          <Link
            href="/account/users"
            className={
              pathname.endsWith("users")
                ? "font-semibold text-black"
                : "text-red-600"
            }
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
    title: "DAO loads one user",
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
    title: "Route loads one user",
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
    title: "Client loads one user",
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
  const [user, setUser] = useState<Record<string, string>>({});
  const fetchUser = async () => {
    if (!uid) return;
    const next = await client.findUserById(uid);
    setUser(next ?? {});
  };

  useEffect(() => {
    if (uid) void fetchUser();
  }, [uid]);

  if (!uid) return null;

  return (
    <div
      className="wd-people-details fixed top-0 end-0 bottom-0
        z-20 w-full max-w-sm bg-white p-4 shadow"
    >`,
    codeLanguage: "tsx",
    codeFile: "app/(kambaz)/courses/[cid]/people/Details.tsx",
  },
{
    id: "details-show-part-3",
    title: "PeopleDetails shows the name",
    kind: "demo",
    code: `      <button
        type="button"
        onClick={onClose}
        className="wd-close-details absolute end-2 top-2"
      >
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
    code: `      <b>Roles:</b> <span className="wd-roles">{user.role}</span>
      <br />
      <b>Login ID:</b> <span className="wd-login-id">{user.loginId}</span>
      <br />
      <b>Section:</b> <span className="wd-section">{user.section}</span>
      <br />
      <b>Total Activity:</b>{" "}
      <span className="wd-total-activity">{user.totalActivity}</span>
      <button
        type="button"
        onClick={onClose}
        className="wd-cancel float-end me-2 rounded bg-neutral-200 px-3 py-1 text-sm"
      >
        Cancel
      </button>
    </div>
  );
}`,
    codeLanguage: "tsx",
    codeFile: "app/(kambaz)/courses/[cid]/people/Details.tsx",
  },
{
    id: "table-imports",
    title: "Table imports PeopleDetails",
    kind: "demo",
    bullets: [
      "Add `useState` and `PeopleDetails` with the other imports",
    ],
    code: `"use client";

import { useState } from "react";
import { FaUserCircle } from "react-icons/fa";
import PeopleDetails from "./Details";

export default function PeopleTable({`,
    codeLanguage: "tsx",
    codeFile: "app/(kambaz)/courses/[cid]/people/Table.tsx",
    diagram: "users-read-one",
    diagramFocus: "ui",
  },
{
    id: "table-state",
    title: "Table keeps the open user",
    kind: "demo",
    bullets: [
      "Put this state after the props, before `return`",
    ],
    code: `}) {
  const [showDetails, setShowDetails] = useState(false);
  const [showUserId, setShowUserId] =
    useState<string | null>(null);

  return (`,
    codeLanguage: "tsx",
    codeFile: "app/(kambaz)/courses/[cid]/people/Table.tsx",
  },
{
    id: "table-click",
    title: "Table renders PeopleDetails",
    kind: "demo",
    bullets: [
      "Render `PeopleDetails` in the table div, before `<table`",
    ],
    code: `    <div id="wd-people-table" className="overflow-x-auto">
      {showDetails && (
        <PeopleDetails
          uid={showUserId}
          onClose={() => {
            setShowDetails(false);
            fetchUsers?.();
          }}
        />
      )}`,
    codeLanguage: "tsx",
    codeFile: "app/(kambaz)/courses/[cid]/people/Table.tsx",
  },
{
    id: "table-click-name",
    title: "Name cell opens details",
    kind: "demo",
    bullets: [
      "A click stores that user's `_id` and opens the panel",
    ],
    code: `              <td className="wd-full-name p-2 text-nowrap">
                <span
                  className="cursor-pointer text-decoration-none"
                  onClick={() => {
                    setShowDetails(true);
                    setShowUserId(user._id);
                  }}
                >
                  <FaUserCircle
                    className={
                      "me-2 inline align-middle " +
                      "text-3xl text-neutral-500"
                    }
                  />
                  <span className="wd-first-name">
                    {user.firstName}
                  </span>{" "}
                  <span className="wd-last-name">
                    {user.lastName}
                  </span>
                </span>
              </td>`,
    codeLanguage: "tsx",
    codeFile: "app/(kambaz)/courses/[cid]/people/Table.tsx",
  },
{
    id: "details-open-live",
    title: "The details panel is open",
    kind: "demo",
    bullets: [
      "The panel shows that user's role, login id, section, and activity",
    ],
    embed: "mongo-apis-details-open",
  },
sectionSlide("section-updating", "Updating a User"),
{
    id: "update-dao",
    title: "DAO saves one user",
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
    title: "Route saves one user",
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
    title: "Client saves the edited user",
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
      "Add `name` and `editing` after the `user` state",
      "`fetchUser` stores the full name in `name`",
    ],
    code: `  const [user, setUser] = useState<Record<string, string>>({});
  const [name, setName] = useState("");
  const [editing, setEditing] = useState(false);

  const fetchUser = async () => {`,
    codeBlocks: [
      {
        code: `    setUser(next ?? {});
    setName(\`\${next?.firstName ?? ""} \${next?.lastName ?? ""}\`.trim());
  };`,
        language: "tsx",
        file: "app/(kambaz)/courses/[cid]/people/Details.tsx",
      },
    ],
    codeLanguage: "tsx",
    codeFile: "app/(kambaz)/courses/[cid]/people/Details.tsx",
    diagram: "users-update",
    diagramFocus: "ui",
  },
{
    id: "details-edit-save",
    title: "Details saves the edited name",
    kind: "demo",
    bullets: [
      "Put `saveUser` after the null check, before `return`",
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
          <FaPencil
            onClick={() => setEditing(true)}
            className="wd-edit float-end mt-2 cursor-pointer text-base"
          />
        )}
        {editing && (
          <FaCheck
            onClick={() => void saveUser()}
            className="wd-save float-end me-2 mt-2 cursor-pointer text-base"
          />
        )}
        {!editing && (
          <div className="wd-name" onClick={() => setEditing(true)}>
            {user.firstName} {user.lastName}
          </div>
        )}
        {editing && (
          <input
            className="wd-edit-name w-1/2 rounded border border-neutral-300 px-2 py-1"
            defaultValue={\`\${user.firstName ?? ""} \${user.lastName ?? ""}\`}
            onChange={(e) => setName(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") void saveUser();
            }}
          />
        )}
      </div>
      <b>Roles:</b> <span className="wd-roles">{user.role}</span>`,
    codeLanguage: "tsx",
    codeFile: "app/(kambaz)/courses/[cid]/people/Details.tsx",
  },
{
    id: "details-pencil-live",
    title: "The pencil is on the panel",
    kind: "demo",
    bullets: [
      "The pencil sits beside the name on the open panel",
    ],
    embed: "mongo-apis-details-pencil",
  },
{
    id: "details-editing-live",
    title: "The check replaces the pencil",
    kind: "demo",
    bullets: [
      "The name is an input, and the check is where the pencil was",
    ],
    embed: "mongo-apis-details-editing",
  },
sectionSlide("section-deleting", "Deleting a User"),
{
    id: "delete-dao",
    title: "DAO deletes one user",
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
    title: "Route deletes one user",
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
    title: "Client deletes one user",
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
    code: `      <span className="wd-total-activity">{user.totalActivity}</span>
      <hr />
      <button
        type="button"
        onClick={() => void removeUser()}
        className="wd-delete float-end rounded bg-red-600 px-3 py-1 text-sm text-white"
      >
        Delete
      </button>
      <button
        type="button"
        onClick={onClose}
        className="wd-cancel float-end me-2 rounded bg-neutral-200 px-3 py-1 text-sm"
      >
        Cancel
      </button>`,
    codeLanguage: "tsx",
    codeFile: "app/(kambaz)/courses/[cid]/people/Details.tsx",
  },
{
    id: "details-delete-live",
    title: "Delete is on the panel",
    kind: "demo",
    bullets: [
      "Delete is on the open panel, next to Cancel",
    ],
    embed: "mongo-apis-details-delete",
  },
sectionSlide("section-filtering", "Filtering Users"),
{
    id: "filter-role-dao",
    title: "DAO finds users by role",
    kind: "demo",
    bullets: [
      "`findUsersByRole` returns users with that `role`",
      "`model.find` keeps documents whose `role` matches",
      "The DAO return includes `findUsersByRole`",
    ],
    code: `const findUsersByRole = (role) => model.find({ role });
return {
  createUser, findAllUsers, findUserById,
  findUserByUsername, findUserByCredentials,
  updateUser, deleteUser, findUsersByRole,
  findUsersByPartialName,
};`,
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
    id: "users-filter-state",
    title: "Users page stores the filters",
    kind: "demo",
    bullets: [
      "Add these fields after `email`",
    ],
    code: `  email: string;
  loginId?: string;
  section?: string;
  lastActivity?: string;
  totalActivity?: string;
};`,
    codeLanguage: "tsx",
    codeFile: "app/(kambaz)/account/users/page.tsx",
    diagram: "users-filter-role",
    diagramFocus: "ui",
  },
{
    id: "users-filter-state-2",
    title: "Users page remembers role and name",
    kind: "demo",
    bullets: [
      "Add `role` and `name` beside `users`",
    ],
    code: `  const [users, setUsers] = useState<User[]>([]);
  const [role, setRole] = useState("");
  const [name, setName] = useState("");

  const fetchUsers = async () => {`,
    codeLanguage: "tsx",
    codeFile: "app/(kambaz)/account/users/page.tsx",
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
  },
{
    id: "users-filters-ui",
    title: "Users page shows the filters",
    kind: "demo",
    bullets: [
      "The search box sits under the Users heading",
    ],
    code: `      <h3>Users</h3>
      <input
        className="wd-filter-by-name me-2 mb-2 w-1/4
          rounded border border-neutral-300 px-2 py-1"
        placeholder="Search people"
        value={name}
        onChange={(e) => void filterUsersByName(e.target.value)}
      />`,
    codeLanguage: "tsx",
    codeFile: "app/(kambaz)/account/users/page.tsx",
    diagram: "users-filter-name",
    diagramFocus: "ui",
  },
{
    id: "users-filters-roles",
    title: "Users page lists the roles",
    kind: "demo",
    code: `      <select
        value={role}
        onChange={(e) => void filterUsersByRole(e.target.value)}
        className="wd-select-role mb-2 w-1/4 rounded
          border border-neutral-300 px-2 py-1"
      >
        <option value="">All Roles</option>
        <option value="STUDENT">Students</option>
        <option value="TA">Assistants</option>
        <option value="FACULTY">Faculty</option>
        <option value="ADMIN">Administrators</option>
      </select>
      <PeopleTable users={users} fetchUsers={() => void fetchUsers()} />`,
    codeLanguage: "tsx",
    codeFile: "app/(kambaz)/account/users/page.tsx",
  },
{
    id: "users-filters-live",
    title: "The filters are on screen",
    kind: "demo",
    bullets: [
      "Search people and the role menu narrow the table",
    ],
    embed: "mongo-apis-users-filters",
  },
sectionSlide("section-creating", "Creating a User"),
{
    id: "create-client",
    title: "Client posts a new user",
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
      "Add `FaPlus` next to the React import",
    ],
    code: `import { useEffect, useState } from "react";
import { FaPlus } from "react-icons/fa";
import PeopleTable from "../../courses/[cid]/people/Table";`,
    codeLanguage: "tsx",
    codeFile: "app/(kambaz)/account/users/page.tsx",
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
      email: \`email\${users.length + 1}@neu.edu\`,
      section: "S101",
      role: "STUDENT",
    })) as User;
    setUsers([...users, user]);
  };

  return (`,
    codeLanguage: "tsx",
    codeFile: "app/(kambaz)/account/users/page.tsx",
  },
{
    id: "users-create-button",
    title: "Users page shows the add button",
    kind: "demo",
    bullets: [
      "The button sits above the Users heading",
    ],
    code: `    <div id="wd-account-users">
      <button
        type="button"
        onClick={() => void createUser()}
        className="wd-add-people float-end rounded
          bg-red-600 px-3 py-1.5 text-sm text-white"
      >
        <FaPlus className="me-2 inline" />
        Users
      </button>
      <h3>Users</h3>`,
    codeLanguage: "tsx",
    codeFile: "app/(kambaz)/account/users/page.tsx",
  },
{
    id: "users-create-live",
    title: "The add button is on screen",
    kind: "demo",
    bullets: [
      "The add button sits above the Users heading",
    ],
    embed: "mongo-apis-users-create",
  },
sectionSlide("section-course", "Course People"),
{
    id: "courses-client-open",
    title: "Courses client builds the API",
    kind: "demo",
    code: `import axios from "axios";

const HTTP_SERVER = process.env.NEXT_PUBLIC_HTTP_SERVER;
const COURSES_API = \`\${HTTP_SERVER}/api/courses\`;`,
    codeLanguage: "ts",
    codeFile: "app/(kambaz)/courses/client.ts",
  },
{
    id: "course-people-client",
    title: "Client loads one course's users",
    kind: "demo",
    bullets: [
      '`findUsersForCourse` calls `GET /api/courses/:cid/users`',
    ],
    code: `export const findUsersForCourse = async (courseId: string) => {
  const response = await axios.get(\`\${COURSES_API}/\${courseId}/users\`);
  return response.data;
};`,
    codeLanguage: "ts",
    codeFile: "app/(kambaz)/courses/client.ts",
    diagram: "enroll-people",
    diagramFocus: "client",
  },
{
    id: "course-people",
    title: "Course page reads cid",
    diagram: "enroll-people",
    diagramFocus: "ui",
    kind: "demo",
    code: `"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import * as client from "../../../client";
import PeopleTable from "../Table";

export default function PeopleTablePage() {
  const params = useParams<{ cid: string }>();
  const cid = params.cid ?? "RS101";
  const [users, setUsers] = useState<any[]>([]);

  const fetchUsers = async () => {`,
    codeLanguage: "tsx",
    codeFile: "app/(kambaz)/courses/[cid]/people/table/page.tsx",
  },
{
    id: "course-people-part-2",
    title: "Course page fetches enrolled users",
    kind: "demo",
    code: `    const enrolled = await client.findUsersForCourse(cid);
    setUsers(enrolled);
  };

  useEffect(() => {
    void fetchUsers();
  }, [cid]);

  return (
    <PeopleTable
      users={users}
      fetchUsers={() => void fetchUsers()}
    />
  );
}`,
    codeLanguage: "tsx",
    codeFile: "app/(kambaz)/courses/[cid]/people/table/page.tsx",
    codeStartLine: 14,
  },
{
    id: "course-people-live",
    title: "Enrolled users are listed",
    kind: "demo",
    bullets: [
      "The table lists the users enrolled in this course",
    ],
    embed: "mongo-apis-course-people",
  },
{
    id: "recap",
    title: "Find-all recap",
    kind: "content",
    bullets: [
      "`async` / `await` on signin and signup. The session is still set",
      "`GET /api/users` and `findAllUsers` load every user",
      "ADMIN Account Nav, Users screen, then PeopleTable",
    ],
  },
{
    id: "next-up",
    title: "Next: CRUD Users",
    kind: "title",
    bullets: [
      "Filter by role, then by a partial name",
      "Open one user, then delete, update, and create",
    ],
  }
];
