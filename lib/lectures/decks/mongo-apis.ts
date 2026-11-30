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
    id: "signin",
    title: "Signin awaits the database",
    kind: "demo",
    bullets: ["Tag the handler `async` and `await` the DAO call"],
    code: `const signin = async (req, res) => {
  const { username, password } = req.body;
  const currentUser = await dao.findUserByCredentials(
    username, password);
  if (currentUser) {
    req.session["currentUser"] = currentUser;
    res.json(currentUser);
  } else {
    res.status(401).json({
      message: "Unable to login. Try again later." });
  }
};`,
    codeLanguage: "ts",
    codeFile: "webdev-server/Kambaz/Users/routes.ts",
    codeHighlightLines: [1, 3],
  },
  {
    id: "signup",
    title: "Signup awaits `createUser`",
    kind: "demo",
    bullets: ["Do the same for profile, signout, and course routes"],
    code: `const signup = async (req, res) => {
  const user = await dao.findUserByUsername(
    req.body.username);
  if (user) {
    res.status(400).json({
      message: "Username already taken" });
    return;
  }
  const currentUser = await dao.createUser(req.body);
  req.session["currentUser"] = currentUser;
  res.json(currentUser);
};`,
    codeLanguage: "ts",
    codeFile: "webdev-server/Kambaz/Users/routes.ts",
    codeHighlightLines: [1, 2, 9],
  },
  sectionSlide("section-finding", "Finding Users"),
  {
    id: "find-all-dao",
    title: "Users DAO finds every user",
    kind: "demo",
    bullets: [
      "Same `findAllUsers` you returned from the DAO",
      "Empty `find()` returns every document in `users`",
    ],
    code: `const findAllUsers = () => model.find();
return {
  createUser, findAllUsers,
  findUserById, findUserByUsername,
  findUserByCredentials,
  updateUser, deleteUser,
};`,
    codeLanguage: "ts",
    codeFile: "webdev-server/Kambaz/Users/dao.ts",
    codeHighlightLines: [1, 3],
    diagram: "users-read-all",
    diagramFocus: "dao",
  },
  {
    id: "find-all-route",
    links: ["http://localhost:4000/api/users"],
    title: "Route returns users as JSON",
    kind: "demo",
    bullets: [
      "Open `http://localhost:4000/api/users` in the browser",
      "Length should match Compass `kambaz.users`. Empty? Re-import JSON",
    ],
    code: `const findAllUsers = async (req, res) => {
  const users = await dao.findAllUsers();
  res.json(users);
};
app.get("/api/users", findAllUsers);`,
    codeLanguage: "ts",
    codeFile: "webdev-server/Kambaz/Users/routes.ts",
    codeAddedLines: [[1, 5]],
    diagram: "users-read-all",
    diagramFocus: "routes",
  },
  {
    id: "find-all-client",
    title: "Client GETs with credentials",
    kind: "demo",
    bullets: [
      "`USERS_API` already prefixes `NEXT_PUBLIC_HTTP_SERVER`",
      "Send credentials so the session cookie goes with the request. Without it the server answers 401",
    ],
    code: `export const findAllUsers = async () => {
  const response = await axiosWithCredentials.get(USERS_API);
  return response.data;
};`,
    codeLanguage: "ts",
    codeFile: "app/(kambaz)/account/client.ts",
    codeAddedLines: [[1, 4]],
    diagram: "users-read-all",
    diagramFocus: "client",
  },
  {
    id: "from-people-table",
    title: "Course PeopleTable reads users",
    kind: "demo",
    code: `export default function PeopleTable({
  cid,
}: {
  cid: string;
}) {
  const {
    users, createUser, updateUser, deleteUser,
  } = useAccountContext();
  const { enrollments, enrollIntoCourse } =
    useEnrollmentsStore();
  const [user, setUser] = useState<User>(emptyUser);
  const enrolled = users.filter((usr) =>
    enrollments.some((enrollment) =>
      enrollment.user === usr._id &&
      enrollment.course === cid));`,
    codeLanguage: "tsx",
    codeFile: "app/(kambaz)/courses/[cid]/people/Table.tsx",
    codeHighlightLines: [[12, 15]],
  },
  {
    id: "read-one-server",
    title: "Load one user by id",
    kind: "demo",
    bullets: [
      "`findById` reads the document whose `_id` equals `userId`",
      "`GET /api/users/:userId` returns that document as JSON",
    ],
    code: `const findUserById = (userId) =>
  model.findById(userId);
const findUserByIdRoute = async (req, res) => {
  const user = await dao.findUserById(
    req.params.userId);
  res.json(user);
};
app.get("/api/users/:userId", findUserByIdRoute);`,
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
      "`findUserById` appends the id to `USERS_API`",
    ],
    code: `export const findUserById = async (id: string) => {
  const response = await axios.get(
    \`\${USERS_API}/\${id}\`);
  return response.data;
};`,
    codeLanguage: "ts",
    codeFile: "app/(kambaz)/account/client.ts",
    diagram: "users-read-one",
    diagramFocus: "client",
  },
  {
    id: "update-client",
    title: "Client saves the edited user",
    kind: "demo",
    bullets: [
      "`updateUser` sends `PUT /api/users/:id` with the user",
    ],
    code: `export const updateUser = async (user: any) => {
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
    id: "delete-client",
    title: "Client deletes one user",
    kind: "demo",
    bullets: [
      "`deleteUser` sends `DELETE /api/users/:userId`",
    ],
    code: `export const deleteUser = async (userId: string) => {
  const response = await axios.delete(
    \`\${USERS_API}/\${userId}\`);
  return response.data;
};`,
    codeLanguage: "ts",
    codeFile: "app/(kambaz)/account/client.ts",
    diagram: "users-delete",
    diagramFocus: "client",
  },
  {
    id: "people-details",
    title: "PeopleDetails loads and saves",
    kind: "demo",
    code: `"use client";
import { useEffect, useState } from "react";
import { FaUserCircle } from "react-icons/fa";
import { IoCloseSharp } from "react-icons/io5";
import * as client from "../../../account/client";

export default function PeopleDetails({
  uid,
  onClose,
}: {
  uid: string | null;
  onClose: () => void;
}) {
  const [user, setUser] = useState<any>({});
  const [name, setName] = useState("");
  const [editing, setEditing] = useState(false);
  const fetchUser = async () => {`,
    codeLanguage: "tsx",
    codeFile: "app/(kambaz)/courses/[cid]/people/Details.tsx",
  },

  {
    id: "people-details-handlers",
    title: "PeopleDetails save and delete",
    kind: "demo",
    code: `    if (!uid) return;
    const user = await client.findUserById(uid);
    setUser(user);
    setName(user.firstName + " " + user.lastName);
  };
  const saveUser = async () => {
    const [firstName, lastName] = name.split(" ");
    const updatedUser = { ...user, firstName, lastName };
    await client.updateUser(updatedUser);
    setUser(updatedUser);
    setEditing(false);
    onClose();
  };
  const deleteUser = async () => {
    await client.deleteUser(uid);
    onClose();
  };`,
    codeLanguage: "tsx",
    codeFile: "app/(kambaz)/courses/[cid]/people/Details.tsx",
    codeStartLine: 18,
  },
  {
    id: "people-details-part-2",
    title: "PeopleDetails opens the panel",
    kind: "demo",
    code: `  useEffect(() => {
    if (uid) fetchUser();
  }, [uid]);
  if (!uid) return null;
  return (
    <div className="wd-people-details fixed top-0 end-0
      bottom-0 z-20 w-full max-w-sm bg-white p-4 shadow">
      <button type="button" onClick={onClose}
        className="wd-close-details absolute end-2 top-2">
        <IoCloseSharp className="text-3xl" />
      </button>
      <div className="mt-2 text-center">
        <FaUserCircle className="me-2 text-4xl text-neutral-500" />
      </div>
      <hr />
      {!editing && (
        <div className="wd-name text-lg text-red-700"
          onClick={() => setEditing(true)}>`,
    codeLanguage: "tsx",
    codeFile: "app/(kambaz)/courses/[cid]/people/Details.tsx",
    codeStartLine: 35,
  },
  {
    id: "people-details-part-3",
    title: "PeopleDetails edits the name",
    kind: "demo",
    code: `          {user.firstName} {user.lastName}
        </div>
      )}
      {editing && (
        <input className="wd-edit-name rounded border px-2 py-1"
          value={name}
          onChange={(e) => setName(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") saveUser();
          }}
        />
      )}
      <b>Roles:</b> <span className="wd-roles">{user.role}</span>
      <br />
      <b>Login ID:</b>{" "}
      <span className="wd-login-id">{user.loginId}</span>
      <br />
      <b>Section:</b>{" "}`,
    codeLanguage: "tsx",
    codeFile: "app/(kambaz)/courses/[cid]/people/Details.tsx",
    codeStartLine: 53,
  },
  {
    id: "people-details-part-4",
    title: "PeopleDetails deletes or closes",
    kind: "demo",
    code: `      <span className="wd-section">{user.section}</span>
      <br />
      <b>Total Activity:</b>{" "}
      <span className="wd-total-activity">
        {user.totalActivity}
      </span>
      <button type="button" onClick={deleteUser}
        className="wd-delete float-end rounded bg-red-600
          px-3 py-1 text-sm text-white">
        Delete
      </button>
      <button type="button" onClick={onClose}
        className="wd-cancel float-end me-2 rounded
          bg-neutral-200 px-3 py-1 text-sm">
        Cancel
      </button>
    </div>
  );
}`,
    codeLanguage: "tsx",
    codeFile: "app/(kambaz)/courses/[cid]/people/Details.tsx",
    codeStartLine: 71,
  },
  {
    id: "people-table",
    title: "PeopleTable takes a users prop",
    kind: "demo",
    code: `"use client";
import { useState } from "react";
import { FaUserCircle } from "react-icons/fa";
import PeopleDetails from "./Details";

export default function PeopleTable({
  users = [],
  fetchUsers,
}: {
  users?: any[];
  fetchUsers: () => void;
}) {
  const [showDetails, setShowDetails] = useState(false);
  const [showUserId, setShowUserId] =
    useState<string | null>(null);`,
    codeLanguage: "tsx",
    codeFile: "app/(kambaz)/courses/[cid]/people/Table.tsx",
    codeHighlightLines: [[13, 15]],
  },
  {
    id: "people-table-part-2",
    title: "People table head",
    kind: "demo",
    code: `  return (
    <div id="wd-people-table"
      className="overflow-x-auto">
      {showDetails && (
        <PeopleDetails
          uid={showUserId}
          onClose={() => {
            setShowDetails(false);
            fetchUsers();
          }}
        />
      )}
      <table className="w-full border-collapse
        text-left text-sm">
        <thead>
          <tr className="border-b border-neutral-300">
            <th className="p-2">Name</th>
            <th className="p-2">Login ID</th>
            <th className="p-2">Section</th>
            <th className="p-2">Role</th>
            <th className="p-2">Last Activity</th>
            <th className="p-2">Total Activity</th>
          </tr>
        </thead>`,
    codeLanguage: "tsx",
    codeFile: "app/(kambaz)/courses/[cid]/people/Table.tsx",
    codeStartLine: 16,
    codeHighlightLines: [[8, 13]],
  },
  {
    id: "people-table-part-3",
    title: "Name, login id, and section",
    kind: "demo",
    code: `        <tbody>
          {users.map((user) => (
            <tr key={user._id}
              className="odd:bg-neutral-50">
              <td className="wd-full-name p-2 text-nowrap">
                <span className="cursor-pointer"
                  onClick={() => {
                    setShowDetails(true);
                    setShowUserId(user._id);
                  }}
                >`,
    codeLanguage: "tsx",
    codeFile: "app/(kambaz)/courses/[cid]/people/Table.tsx",
    codeStartLine: 40,
    codeHighlightLines: [[6, 11]],
    diagram: "users-read-all",
    diagramFocus: "ui",
  },
  {
    id: "people-table-name",
    title: "Name and login id cells",
    kind: "demo",
    code: `                  <FaUserCircle
                    className="me-2 inline text-3xl text-neutral-500"
                  />
                  <span className="wd-first-name">
                    {user.firstName}
                  </span>{" "}
                  <span className="wd-last-name">
                    {user.lastName}
                  </span>
                </span>
              </td>
              <td className="wd-login-id p-2">
                {user.loginId}
              </td>`,
    codeLanguage: "tsx",
    codeFile: "app/(kambaz)/courses/[cid]/people/Table.tsx",
    codeStartLine: 51,
    codeHighlightLines: [[1, 8]],
  },
  {
    id: "people-table-part-4",
    title: "Role and activity cells",
    kind: "demo",
    code: `              <td className="wd-section p-2">
                {user.section}
              </td>
              <td className="wd-role p-2">
                {user.role}
              </td>
              <td className="wd-last-activity p-2">
                {user.lastActivity}
              </td>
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
    codeStartLine: 65,
    codeHighlightLines: [[4, 11]],
  },
  {
    id: "people-table-live",
    title: "People Table Live Demo",
    kind: "demo",
    bullets: [
      "The table renders the `users` array it was given",
      "Odd rows are striped. The first column is the name",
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
    title: "Users fetches on mount (code)",
    kind: "demo",
    code: `"use client";
import { useState, useEffect } from "react";
import PeopleTable from "../../courses/[cid]/people/Table";
import * as client from "../client";

export default function Users() {
  const [users, setUsers] = useState<any[]>([]);
  const fetchUsers = async () => {
    const users = await client.findAllUsers();
    setUsers(users);
  };
  useEffect(() => {
    fetchUsers();
  }, []);
  return (
    <div>
      <h3>Users</h3>
      <PeopleTable users={users} fetchUsers={fetchUsers} />
    </div>
  );
}`,
    codeLanguage: "tsx",
    codeFile: "app/(kambaz)/account/users/page.tsx",
    codeAddedLines: [[8, 14]],
  },
  {
    id: "admin-link-intro",
    title: "Users link is ADMIN only",
    kind: "demo",
    bullets: [
      "Only an `ADMIN` should open the Users screen. Faculty and students must not see the link",
      "Read `currentUser` from `useAccountContext()` and show the link only when `role` is `ADMIN`",
      "`nick_fury` is an ADMIN account in the sample users. Sign in as that user to test the link",
    ],
  },
  {
    id: "admin-link",
    title: "Users link is ADMIN only (code)",
    kind: "demo",
    code: `{currentUser && currentUser.role === "ADMIN" && (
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
)}`,
    codeLanguage: "tsx",
    codeFile: "app/(kambaz)/account/Navigation.tsx",
    codeAddedLines: [[1, 12]],
  },
  {
    id: "course-people-client",
    title: "Client loads one course's users",
    kind: "demo",
    bullets: [
      "`findUsersForCourse` calls `GET /api/courses/:cid/users`",
      "The array is only the users enrolled in that course",
    ],
    code: `export const findUsersForCourse = async (
  courseId: string,
) => {
  const response = await axios.get(
    \`\${COURSES_API}/\${courseId}/users\`);
  return response.data;
};`,
    codeLanguage: "ts",
    codeFile: "app/(kambaz)/courses/client.ts",
    diagram: "enroll-people",
    diagramFocus: "client",
  },
  {
    id: "course-people",
    title: "Course page keeps enrolled users",
    kind: "demo",
    code: `"use client";
import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import * as db from "../../../../database";
import * as client from "../../../client";
import PeopleTable from "../Table";

type User = { _id: string };

export default function PeopleTablePage() {
  const params = useParams<{ cid: string }>();
  const cid = params.cid ?? "RS101";
  const enrolled = (list: User[]) =>
    list.filter((usr) =>
      db.enrollments.some((enrollment) =>
        enrollment.user === usr._id &&
        enrollment.course === cid));`,
    codeLanguage: "tsx",
    codeFile: "app/(kambaz)/courses/[cid]/people/table/page.tsx",
    codeHighlightLines: [[13, 17]],
    diagram: "enroll-people",
    diagramFocus: "ui",
  },
  {
    id: "course-people-part-2",
    title: "Course page fetches enrolled users",
    kind: "demo",
    code: `  const [users, setUsers] = useState(enrolled(db.users));
  const fetchUsers = async () => {
    try {
      const remote = await client.findUsersForCourse(cid);
      if (Array.isArray(remote) && remote.length > 0) {
        setUsers(remote);
        return;
      }
    } catch {
      /* keep users enrolled in this course */
    }
    setUsers(enrolled(db.users));
  };`,
    codeLanguage: "tsx",
    codeFile: "app/(kambaz)/courses/[cid]/people/table/page.tsx",
    codeStartLine: 18,
    codeHighlightLines: [[3, 3]],
  },
  {
    id: "course-people-part-3",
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
    codeStartLine: 31,
    codeHighlightLines: [[5, 8]],
    diagram: "enroll-people",
    diagramFocus: "ui",
  },
  {
    id: "recap",
    title: "Find-all recap",
    kind: "content",
    bullets: [
      "`async` / `await` on signin and signup — the session is still set",
      "`find()` with no predicate, then `GET /api/users` and `findAllUsers`",
      "ADMIN Account Nav → Users screen → PeopleTable",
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
