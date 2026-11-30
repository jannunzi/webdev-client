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
    title: "Users DAO imports the model",
    kind: "demo",
    code: `import { v4 as uuidv4 } from "uuid";
import model from "./model";
import { isMongoConfigured } from "../Database/mongo";`,
    codeLanguage: "ts",
    codeFile: "webdev-server/Kambaz/Users/dao.ts",
    diagram: "users-read-all",
    diagramFocus: "dao",
  },
  {
    id: "dao-create",
    title: "DAO creates one user",
    kind: "demo",
    code: `  const createUser = async (user) => {
    const { _id: _ignored, ...rest } = user ?? {};
    const newUser = { ...rest, _id: uuidv4() };
    if (isMongoConfigured()) {
      return model.create(newUser);
    }
    db.users = [...db.users, newUser];
    return newUser;
  };`,
    codeLanguage: "ts",
    codeFile: "webdev-server/Kambaz/Users/dao.ts",
  },
  {
    id: "dao-by-name",
    title: "DAO finds a user by name",
    kind: "demo",
    code: `  const findUserByUsername = async (username) => {
    if (isMongoConfigured()) return model.findOne({ username });
    return db.users.find((user) => user.username === username);
  };`,
    codeLanguage: "ts",
    codeFile: "webdev-server/Kambaz/Users/dao.ts",
  },
  {
    id: "dao-by-credentials",
    title: "DAO checks the password",
    kind: "demo",
    code: `  const findUserByCredentials = async (username, password) => {
    if (isMongoConfigured()) return model.findOne({ username, password });
    return db.users.find(
      (user) => user.username === username && user.password === password,
    );
  };`,
    codeLanguage: "ts",
    codeFile: "webdev-server/Kambaz/Users/dao.ts",
  },
  {
    id: "routes-open",
    title: "User routes import the DAO",
    kind: "demo",
    code: `import UsersDao from "./dao";
import EnrollmentsDao from "../Enrollments/dao";`,
    codeLanguage: "ts",
    codeFile: "webdev-server/Kambaz/Users/routes.ts",
    diagram: "users-read-all",
    diagramFocus: "routes",
  },
  {
    id: "routes-dao",
    title: "Routes build the Users DAO",
    kind: "demo",
    code: `export default function UserRoutes(app, db) {
  const dao = UsersDao(db);`,
    codeLanguage: "ts",
    codeFile: "webdev-server/Kambaz/Users/routes.ts",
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
    diagram: "users-read-all",
    diagramFocus: "routes",
  },
  sectionSlide("section-finding", "Finding Users"),
  {
    id: "find-all-dao",
    title: "Users DAO finds every user",
    kind: "demo",
    bullets: [
      '`model.find()` returns every document in `users`',
    ],
    code: `  const findAllUsers = async () => {
    if (isMongoConfigured()) return model.find();
    return db.users;
  };`,
    codeLanguage: "ts",
    codeFile: "webdev-server/Kambaz/Users/dao.ts",
    diagram: "users-read-all",
    diagramFocus: "dao",
  },
  {
    id: "find-all-route",
    title: "Route returns users as JSON",
    kind: "demo",
    bullets: [
      '`role` and `name` narrow the list. Otherwise every user is returned',
    ],
    code: `  const findAllUsers = async (req, res) => {
    const { role, name } = req.query;
    if (role) {
      res.json(await dao.findUsersByRole(role));
      return;
    }
    if (name) {
      res.json(await dao.findUsersByPartialName(name));
      return;
    }
    res.json(await dao.findAllUsers());
  };`,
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
    diagram: "users-read-all",
    diagramFocus: "client",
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
  {
    id: "read-one-dao",
    title: "DAO loads one user",
    kind: "demo",
    bullets: [
      '`findById` reads the document whose `_id` is `userId`',
    ],
    code: `  const findUserById = async (userId) => {
    if (isMongoConfigured()) return model.findById(userId);
    return db.users.find((user) => user._id === userId);
  };`,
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
    code: `  const findUserById = async (req, res) => {
    const user = await dao.findUserById(req.params.userId);
    res.json(user);
  };`,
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
    id: "update-dao",
    title: "DAO saves one user",
    kind: "demo",
    bullets: [
      '`$set` writes the fields passed to `updateUser`',
    ],
    code: `  const updateUser = async (userId, user) => {
    if (isMongoConfigured()) {
      await model.updateOne({ _id: userId }, { $set: user });
      return model.findById(userId);
    }
    db.users = db.users.map((u) => (u._id === userId ? { ...u, ...user } : u));
    return db.users.find((u) => u._id === userId);
  };`,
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
    code: `  const updateUser = async (req, res) => {
    const { userId } = req.params;
    const userUpdates = req.body;
    await dao.updateUser(userId, userUpdates);
    const currentUser = req.session["currentUser"];
    if (currentUser && currentUser._id === userId) {
      req.session["currentUser"] = { ...currentUser, ...userUpdates };
    }
    res.json(req.session["currentUser"] ?? (await dao.findUserById(userId)));
  };`,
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
    id: "delete-dao",
    title: "DAO deletes one user",
    kind: "demo",
    bullets: [
      '`findByIdAndDelete` removes that document',
    ],
    code: `  const deleteUser = async (userId) => {
    if (isMongoConfigured()) return model.findByIdAndDelete(userId);
    db.users = db.users.filter((u) => u._id !== userId);
    return { deletedCount: 1 };
  };`,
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
    code: `  const deleteUser = async (req, res) => {
    const status = await dao.deleteUser(req.params.userId);
    res.json(status);
  };`,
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
    id: "people-details",
    title: "PeopleDetails imports",
    kind: "demo",
    code: `"use client";

import { useEffect, useState } from "react";
import { FaCheck, FaUserCircle } from "react-icons/fa";
import { FaPencil } from "react-icons/fa6";
import { IoCloseSharp } from "react-icons/io5";
import * as client from "../../../account/client";

export default function PeopleDetails({
  uid,
  onClose,
}: {`,
    codeLanguage: "tsx",
    codeFile: "app/(kambaz)/courses/[cid]/people/Details.tsx",
  },
  {
    id: "people-details-handlers",
    title: "PeopleDetails loads the user",
    kind: "demo",
    code: `  uid: string | null;
  onClose: () => void;
}) {
  const [user, setUser] = useState<Record<string, string>>({});
  const [name, setName] = useState("");
  const [editing, setEditing] = useState(false);

  const fetchUser = async () => {
    if (!uid) return;
    const next = await client.findUserById(uid);
    setUser(next ?? {});
    setName(\`\${next?.firstName ?? ""} \${next?.lastName ?? ""}\`.trim());`,
    codeLanguage: "tsx",
    codeFile: "app/(kambaz)/courses/[cid]/people/Details.tsx",
    codeStartLine: 13,
  },
  {
    id: "people-details-part-2",
    title: "PeopleDetails saves the name",
    kind: "demo",
    code: `  };

  useEffect(() => {
    if (uid) void fetchUser();
  }, [uid]);

  if (!uid) return null;

  const saveUser = async () => {
    const [firstName, ...rest] = name.split(" ");
    const lastName = rest.join(" ") || user.lastName;
    const updatedUser = { ...user, firstName, lastName, _id: uid };`,
    codeLanguage: "tsx",
    codeFile: "app/(kambaz)/courses/[cid]/people/Details.tsx",
    codeStartLine: 25,
  },
  {
    id: "people-details-part-3",
    title: "PeopleDetails opens the panel",
    kind: "demo",
    code: `    await client.updateUser(updatedUser);
    setUser(updatedUser);
    setEditing(false);
    onClose();
  };

  const removeUser = async () => {
    await client.deleteUser(uid);
    onClose();
  };

  return (`,
    codeLanguage: "tsx",
    codeFile: "app/(kambaz)/courses/[cid]/people/Details.tsx",
    codeStartLine: 37,
  },
  {
    id: "people-details-part-4",
    title: "PeopleDetails edit controls",
    kind: "demo",
    code: `    <div
      className="wd-people-details fixed top-0 end-0 bottom-0
        z-20 w-full max-w-sm bg-white p-4 shadow"
    >
      <button
        type="button"
        onClick={onClose}
        className="wd-close-details absolute end-2 top-2"
      >
        <IoCloseSharp className="text-3xl" />
      </button>
      <div className="mt-2 text-center">`,
    codeLanguage: "tsx",
    codeFile: "app/(kambaz)/courses/[cid]/people/Details.tsx",
    codeStartLine: 49,
  },
  {
    id: "people-details-part-5",
    title: "PeopleDetails name field",
    kind: "demo",
    code: `        <FaUserCircle className="me-2 text-4xl text-neutral-500" />
      </div>
      <hr />
      <div className="text-lg text-red-700">
        {!editing && (
          <FaPencil
            onClick={() => setEditing(true)}
            className="wd-edit float-end mt-2 cursor-pointer text-base"
          />
        )}
        {editing && (
          <FaCheck`,
    codeLanguage: "tsx",
    codeFile: "app/(kambaz)/courses/[cid]/people/Details.tsx",
    codeStartLine: 61,
  },
  {
    id: "people-details-part-6",
    title: "PeopleDetails shows the fields",
    kind: "demo",
    code: `            onClick={() => void saveUser()}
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
            className="wd-edit-name w-1/2 rounded border border-neutral-300 px-2 py-1"`,
    codeLanguage: "tsx",
    codeFile: "app/(kambaz)/courses/[cid]/people/Details.tsx",
    codeStartLine: 73,
  },
  {
    id: "people-details-part-7",
    title: "PeopleDetails delete button",
    kind: "demo",
    code: `            defaultValue={\`\${user.firstName ?? ""} \${user.lastName ?? ""}\`}
            onChange={(e) => setName(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") void saveUser();
            }}
          />
        )}
      </div>
      <b>Roles:</b> <span className="wd-roles">{user.role}</span>
      <br />
      <b>Login ID:</b> <span className="wd-login-id">{user.loginId}</span>
      <br />`,
    codeLanguage: "tsx",
    codeFile: "app/(kambaz)/courses/[cid]/people/Details.tsx",
    codeStartLine: 85,
  },
  {
    id: "people-details-part-8",
    title: "PeopleDetails cancel",
    kind: "demo",
    code: `      <b>Section:</b> <span className="wd-section">{user.section}</span>
      <br />
      <b>Total Activity:</b>{" "}
      <span className="wd-total-activity">{user.totalActivity}</span>
      <hr />
      <button
        type="button"
        onClick={() => void removeUser()}
        className="wd-delete float-end rounded bg-red-600 px-3 py-1 text-sm text-white"
      >
        Delete
      </button>`,
    codeLanguage: "tsx",
    codeFile: "app/(kambaz)/courses/[cid]/people/Details.tsx",
    codeStartLine: 97,
  },
  {
    id: "people-details-part-9",
    title: "PeopleDetails closes",
    kind: "demo",
    code: `      <button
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
    codeStartLine: 109,
  },
  {
    id: "people-table",
    title: "PeopleTable takes users",
    kind: "demo",
    code: `"use client";

import { useState } from "react";
import { FaUserCircle } from "react-icons/fa";
import PeopleDetails from "./Details";

export default function PeopleTable({
  users = [],
  fetchUsers,
}: {
  users?: Array<{
    _id: string;
    firstName: string;
    lastName: string;`,
    codeLanguage: "tsx",
    codeFile: "app/(kambaz)/courses/[cid]/people/Table.tsx",
  },
  {
    id: "people-table-part-2",
    title: "People table state",
    kind: "demo",
    code: `    loginId?: string;
    section?: string;
    role?: string;
    lastActivity?: string;
    totalActivity?: string;
  }>;
  fetchUsers?: () => void;
}) {
  const [showDetails, setShowDetails] = useState(false);
  const [showUserId, setShowUserId] =
    useState<string | null>(null);

  return (
    <div id="wd-people-table" className="overflow-x-auto">`,
    codeLanguage: "tsx",
    codeFile: "app/(kambaz)/courses/[cid]/people/Table.tsx",
    codeStartLine: 15,
  },
  {
    id: "people-table-part-3",
    title: "People table opens details",
    kind: "demo",
    code: `      {showDetails && (
        <PeopleDetails
          uid={showUserId}
          onClose={() => {
            setShowDetails(false);
            fetchUsers?.();
          }}
        />
      )}
      <table
        className="w-full border-collapse text-left text-sm"
      >
        <thead>
          <tr className="border-b border-neutral-300">`,
    codeLanguage: "tsx",
    codeFile: "app/(kambaz)/courses/[cid]/people/Table.tsx",
    codeStartLine: 29,
  },
  {
    id: "people-table-name",
    title: "People table columns",
    kind: "demo",
    code: `            <th className="p-2">Name</th>
            <th className="p-2">Login ID</th>
            <th className="p-2">Section</th>
            <th className="p-2">Role</th>
            <th className="p-2">Last Activity</th>
            <th className="p-2">Total Activity</th>
          </tr>
        </thead>
        <tbody>
          {users.map((user) => (
            <tr key={user._id} className="odd:bg-neutral-50">
              <td className="wd-full-name p-2 text-nowrap">
                <span
                  className="cursor-pointer text-decoration-none"`,
    codeLanguage: "tsx",
    codeFile: "app/(kambaz)/courses/[cid]/people/Table.tsx",
    codeStartLine: 43,
  },
  {
    id: "people-table-part-4",
    title: "Name cell opens details",
    kind: "demo",
    code: `                  onClick={() => {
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
                  </span>{" "}`,
    codeLanguage: "tsx",
    codeFile: "app/(kambaz)/courses/[cid]/people/Table.tsx",
    codeStartLine: 57,
  },
  {
    id: "people-table-part-5",
    title: "Name and login id",
    kind: "demo",
    code: `                  <span className="wd-last-name">
                    {user.lastName}
                  </span>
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
                {user.lastActivity}`,
    codeLanguage: "tsx",
    codeFile: "app/(kambaz)/courses/[cid]/people/Table.tsx",
    codeStartLine: 71,
  },
  {
    id: "people-table-part-6",
    title: "Section, role, activity",
    kind: "demo",
    code: `              </td>
              <td className="wd-total-activity p-2">
                {user.totalActivity}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}`,
    codeLanguage: "tsx",
    codeFile: "app/(kambaz)/courses/[cid]/people/Table.tsx",
    codeStartLine: 85,
  },
  {
    id: "people-table-live",
    title: "People Table Live Demo",
    kind: "demo",
    bullets: [
      "The table renders the `users` array it was given",
      "A click on the name opens `PeopleDetails`",
    ],
    embed: "kambaz-people-table-file",
  },
  sectionSlide("section-users-screen", "Users Screen"),
  {
    id: "users-screen-intro",
    title: "Why a Users screen",
    kind: "demo",
    bullets: [
      "The route and PeopleTable are ready, but no page fetches every user from the database",
      "A Users screen loads all users when it opens and displays them with PeopleTable",
      "People Details creates, updates, and deletes, so that list has to refresh afterward",
    ],
  },
  {
    id: "users-screen",
    title: "Users page imports",
    kind: "demo",
    code: `"use client";

import { useEffect, useState } from "react";
import { FaPlus } from "react-icons/fa";
import PeopleTable from "../../courses/[cid]/people/Table";
import * as client from "../client";

type User = {
  _id: string;
  firstName: string;
  lastName: string;
  username: string;
  role: string;
  email: string;`,
    codeLanguage: "tsx",
    codeFile: "app/(kambaz)/account/users/page.tsx",
  },
  {
    id: "users-screen-part-2",
    title: "Users page state",
    kind: "demo",
    code: `  loginId?: string;
  section?: string;
  lastActivity?: string;
  totalActivity?: string;
};

export default function Users() {
  const [users, setUsers] = useState<User[]>([]);
  const [role, setRole] = useState("");
  const [name, setName] = useState("");

  const fetchUsers = async () => {
    setUsers((await client.findAllUsers()) as User[]);
  };`,
    codeLanguage: "tsx",
    codeFile: "app/(kambaz)/account/users/page.tsx",
    codeStartLine: 15,
  },
  {
    id: "users-screen-part-3",
    title: "Users page loads everyone",
    kind: "demo",
    code: `
  useEffect(() => {
    void fetchUsers();
  }, []);

  const filterUsersByRole = async (next: string) => {
    setRole(next);
    if (next) setUsers((await client.findUsersByRole(next)) as User[]);
    else await fetchUsers();
  };

  const filterUsersByName = async (next: string) => {
    setName(next);
    if (next) setUsers((await client.findUsersByPartialName(next)) as User[]);`,
    codeLanguage: "tsx",
    codeFile: "app/(kambaz)/account/users/page.tsx",
    codeStartLine: 29,
  },
  {
    id: "users-screen-part-4",
    title: "Users page filters by role",
    kind: "demo",
    code: `    else await fetchUsers();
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
    setUsers([...users, user]);`,
    codeLanguage: "tsx",
    codeFile: "app/(kambaz)/account/users/page.tsx",
    codeStartLine: 43,
  },
  {
    id: "users-screen-part-5",
    title: "Users page filters by name",
    kind: "demo",
    code: `  };

  return (
    <div id="wd-account-users">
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
    codeStartLine: 57,
  },
  {
    id: "users-screen-part-6",
    title: "Users page creates a user",
    kind: "demo",
    code: `      <input
        className="wd-filter-by-name me-2 mb-2 w-1/4
          rounded border border-neutral-300 px-2 py-1"
        placeholder="Search people"
        value={name}
        onChange={(e) => void filterUsersByName(e.target.value)}
      />
      <select
        value={role}
        onChange={(e) => void filterUsersByRole(e.target.value)}
        className="wd-select-role mb-2 w-1/4 rounded
          border border-neutral-300 px-2 py-1"
      >
        <option value="">All Roles</option>`,
    codeLanguage: "tsx",
    codeFile: "app/(kambaz)/account/users/page.tsx",
    codeStartLine: 71,
  },
  {
    id: "users-screen-part-7",
    title: "Users page renders the table",
    kind: "demo",
    code: `        <option value="STUDENT">Students</option>
        <option value="TA">Assistants</option>
        <option value="FACULTY">Faculty</option>
        <option value="ADMIN">Administrators</option>
      </select>
      <PeopleTable users={users} fetchUsers={() => void fetchUsers()} />
    </div>
  );
}`,
    codeLanguage: "tsx",
    codeFile: "app/(kambaz)/account/users/page.tsx",
    codeStartLine: 85,
  },
  {
    id: "admin-link-intro",
    title: "Users link is ADMIN only",
    kind: "demo",
    bullets: [
      "Only an `ADMIN` should open the Users screen",
      "`currentUser.role` comes from `useAccountContext()`",
      "`nick_fury` is an ADMIN in the sample users",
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
      {links.map((link) => (
        <span key={link}>`,
    codeLanguage: "tsx",
    codeFile: "app/(kambaz)/account/Navigation.tsx",
  },
  {
    id: "admin-link-part-2",
    title: "Account nav links",
    kind: "demo",
    code: `          <Link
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
        </span>`,
    codeLanguage: "tsx",
    codeFile: "app/(kambaz)/account/Navigation.tsx",
    codeStartLine: 15,
  },
  {
    id: "admin-link-part-3",
    title: "Users link is ADMIN only",
    kind: "demo",
    code: `      ))}
      {currentUser && currentUser.role === "ADMIN" && (
        <>
          <Link
            href="/account/users"
            className={
              pathname.endsWith("users")
                ? "font-semibold text-black"
                : "text-red-600"
            }
          >
            Users
          </Link>
          <br />`,
    codeLanguage: "tsx",
    codeFile: "app/(kambaz)/account/Navigation.tsx",
    codeStartLine: 29,
  },
  {
    id: "admin-link-part-4",
    title: "Account nav closes",
    kind: "demo",
    code: `        </>
      )}
    </div>
  );
}`,
    codeLanguage: "tsx",
    codeFile: "app/(kambaz)/account/Navigation.tsx",
    codeStartLine: 43,
  },
  {
    id: "courses-client-open",
    title: "Courses client builds the API",
    kind: "demo",
    code: `import axios from "axios";

const axiosWithCredentials = axios.create({ withCredentials: true });
const HTTP_SERVER = process.env.NEXT_PUBLIC_HTTP_SERVER;
const COURSES_API = \`\${HTTP_SERVER}/api/courses\`;
const USERS_API = \`\${HTTP_SERVER}/api/users\`;
const MODULES_API = \`\${HTTP_SERVER}/api/modules\`;`,
    codeLanguage: "ts",
    codeFile: "app/(kambaz)/courses/client.ts",
    diagram: "enroll-people",
    diagramFocus: "client",
  },
  {
    id: "course-people-client",
    title: "Client loads one course's users",
    kind: "demo",
    bullets: [
      '`findUsersForCourse` calls `GET /api/courses/:cid/users`',
    ],
    code: `export const findUsersForCourse = async (courseId: string) => {
  const { data } = await axios.get(\`\${COURSES_API}/\${courseId}/users\`);
  return data;
};`,
    codeLanguage: "ts",
    codeFile: "app/(kambaz)/courses/client.ts",
    diagram: "enroll-people",
    diagramFocus: "client",
  },
  {
    id: "course-people",
    title: "Course page reads cid",
    kind: "demo",
    code: `"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import * as db from "../../../../database";
import * as client from "../../../client";
import PeopleTable from "../Table";

export default function PeopleTablePage() {
  const params = useParams<{ cid: string }>();
  const cid = params.cid ?? "RS101";
  const [users, setUsers] = useState(
    db.users.filter((usr) =>
      db.enrollments.some(`,
    codeLanguage: "tsx",
    codeFile: "app/(kambaz)/courses/[cid]/people/table/page.tsx",
  },
  {
    id: "course-people-part-2",
    title: "Course page local enrollments",
    kind: "demo",
    code: `        (enrollment) =>
          enrollment.user === usr._id &&
          enrollment.course === cid,
      ),
    ),
  );

  const fetchUsers = async () => {
    try {
      const remote = await client.findUsersForCourse(cid);
      if (Array.isArray(remote) && remote.length > 0) {
        setUsers(remote);
        return;
      }`,
    codeLanguage: "tsx",
    codeFile: "app/(kambaz)/courses/[cid]/people/table/page.tsx",
    codeStartLine: 15,
  },
  {
    id: "course-people-part-3",
    title: "Course page fetches enrolled users",
    kind: "demo",
    code: `    } catch {
      /* Express / Mongo optional — keep local JSON */
    }
    setUsers(
      db.users.filter((usr) =>
        db.enrollments.some(
          (enrollment) =>
            enrollment.user === usr._id &&
            enrollment.course === cid,
        ),
      ),
    );
  };
`,
    codeLanguage: "tsx",
    codeFile: "app/(kambaz)/courses/[cid]/people/table/page.tsx",
    codeStartLine: 29,
  },
  {
    id: "course-people-part-4",
    title: "Course page passes those users",
    kind: "demo",
    code: `  useEffect(() => {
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
    codeStartLine: 43,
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
  },
];
