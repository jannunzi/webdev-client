"use client";

import { useState } from "react";
import { FaCheck, FaPlus, FaUserCircle } from "react-icons/fa";
import { FaPencil } from "react-icons/fa6";
import { IoCloseSharp } from "react-icons/io5";
import ContainFixed from "@/app/book/components/ContainFixed";
import LectureDemoFrame from "./LectureDemoFrame";

type Person = {
  _id: string;
  firstName: string;
  lastName: string;
  role: string;
  loginId: string;
  section: string;
  lastActivity: string;
  totalActivity: string;
  course: string;
};

/** Sample rows from the Kambaz users collection. Passwords stay off the slide. */
const people: Person[] = [
  { _id: "123", firstName: "Tony", lastName: "Stark", role: "STUDENT", loginId: "001234561S", section: "S101", lastActivity: "2020-10-01", totalActivity: "10:21:32", course: "RS101" },
  { _id: "234", firstName: "Bruce", lastName: "Wayne", role: "STUDENT", loginId: "001234562S", section: "S101", lastActivity: "2020-11-02", totalActivity: "15:32:43", course: "RS101" },
  { _id: "345", firstName: "Steve", lastName: "Rogers", role: "STUDENT", loginId: "001234563S", section: "S101", lastActivity: "2020-10-02", totalActivity: "23:32:43", course: "RS101" },
  { _id: "456", firstName: "Natasha", lastName: "Romanoff", role: "TA", loginId: "001234564S", section: "S101", lastActivity: "2020-11-05", totalActivity: "13:23:34", course: "RS101" },
  { _id: "567", firstName: "Thor", lastName: "Odinson", role: "STUDENT", loginId: "001234565S", section: "S101", lastActivity: "2020-12-01", totalActivity: "11:22:33", course: "RS101" },
  { _id: "678", firstName: "Nick", lastName: "Fury", role: "FACULTY", loginId: "001234566F", section: "S101", lastActivity: "2020-11-15", totalActivity: "40:12:18", course: "RS101" },
  { _id: "789", firstName: "Bruce", lastName: "Banner", role: "FACULTY", loginId: "001234567F", section: "S102", lastActivity: "2020-12-05", totalActivity: "32:10:45", course: "RS102" },
  { _id: "890", firstName: "Pepper", lastName: "Potts", role: "TA", loginId: "001234568S", section: "S102", lastActivity: "2020-11-20", totalActivity: "18:44:12", course: "RS102" },
  { _id: "999", firstName: "Nick", lastName: "Fury", role: "ADMIN", loginId: "001234569A", section: "S100", lastActivity: "2020-12-01", totalActivity: "40:00:00", course: "RS102" },
];

const tony = people[0];

function Rows({ list }: { list: Person[] }) {
  return (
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
        <tbody>
          {list.map((user) => (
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
}

function DetailsPanel({
  editing: startEditing,
  showDelete,
}: {
  editing?: boolean;
  showDelete?: boolean;
}) {
  const [editing, setEditing] = useState(Boolean(startEditing));
  const user = tony;
  const showEditor = startEditing !== undefined || showDelete;
  return (
    <ContainFixed height={460}>
      <div className="wd-people-details fixed top-0 end-0 bottom-0 z-20 w-full max-w-sm bg-white p-4 shadow">
        <button type="button" onClick={() => setEditing(false)} className="wd-close-details absolute end-2 top-2">
          <IoCloseSharp className="text-3xl" />
        </button>
        <div className="mt-2 text-center">
          <FaUserCircle className="me-2 text-4xl text-neutral-500" />
        </div>
        <hr />
        {showEditor ? (
          <div className="text-lg text-red-700">
            {!editing && (
              <FaPencil onClick={() => setEditing(true)} className="wd-edit float-end mt-2 cursor-pointer text-base" />
            )}
            {editing && (
              <FaCheck onClick={() => setEditing(false)} className="wd-save float-end me-2 mt-2 cursor-pointer text-base" />
            )}
            {!editing && (
              <div className="wd-name" onClick={() => setEditing(true)}>
                {user.firstName} {user.lastName}
              </div>
            )}
            {editing && (
              <input
                className="wd-edit-name w-1/2 rounded border border-neutral-300 px-2 py-1"
                defaultValue={`${user.firstName} ${user.lastName}`}
                onKeyDown={(event) => {
                  if (event.key === "Enter") setEditing(false);
                }}
              />
            )}
          </div>
        ) : null}
        <b>Roles:</b> <span className="wd-roles">{user.role}</span>
        <br />
        <b>Login ID:</b> <span className="wd-login-id">{user.loginId}</span>
        <br />
        <b>Section:</b> <span className="wd-section">{user.section}</span>
        <br />
        <b>Total Activity:</b>{" "}
        <span className="wd-total-activity">{user.totalActivity}</span>
        {showDelete ? (
          <>
            <hr />
            <button type="button" className="wd-delete float-end rounded bg-red-600 px-3 py-1 text-sm text-white">
              Delete
            </button>
          </>
        ) : null}
        <button
          type="button"
          onClick={() => setEditing(false)}
          className="wd-cancel float-end me-2 rounded bg-neutral-200 px-3 py-1 text-sm"
        >
          Cancel
        </button>
      </div>
    </ContainFixed>
  );
}

function UsersScreen({ add }: { add?: boolean }) {
  const [role, setRole] = useState("");
  const [name, setName] = useState("");
  const shown = people.filter((user) => {
    if (role && user.role !== role) return false;
    if (!name) return true;
    const needle = name.toLowerCase();
    return user.firstName.toLowerCase().includes(needle) || user.lastName.toLowerCase().includes(needle);
  });
  return (
    <div id="wd-account-users" className="font-sans">
      {add ? (
        <button type="button" className="wd-add-people float-end rounded bg-red-600 px-3 py-1.5 text-sm text-white">
          <FaPlus className="me-2 inline" />
          Users
        </button>
      ) : null}
      <h3>Users</h3>
      <input
        className="wd-filter-by-name me-2 mb-2 w-1/4 rounded border border-neutral-300 px-2 py-1"
        placeholder="Search people"
        value={name}
        onChange={(event) => setName(event.target.value)}
      />
      <select
        value={role}
        onChange={(event) => setRole(event.target.value)}
        className="wd-select-role mb-2 w-1/4 rounded border border-neutral-300 px-2 py-1"
      >
        <option value="">All Roles</option>
        <option value="STUDENT">Students</option>
        <option value="TA">Assistants</option>
        <option value="FACULTY">Faculty</option>
        <option value="ADMIN">Administrators</option>
      </select>
      <Rows list={shown} />
    </div>
  );
}

export function MongoApisDetailsOpenEmbed() {
  return (
    <LectureDemoFrame label="people/Details.tsx" url="/account/users">
      <div className="font-sans">
        <DetailsPanel />
      </div>
    </LectureDemoFrame>
  );
}

export function MongoApisDetailsPencilEmbed() {
  return (
    <LectureDemoFrame label="people/Details.tsx" url="/account/users">
      <div className="font-sans">
        <DetailsPanel editing={false} />
      </div>
    </LectureDemoFrame>
  );
}

export function MongoApisDetailsEditingEmbed() {
  return (
    <LectureDemoFrame label="people/Details.tsx" url="/account/users">
      <div className="font-sans">
        <DetailsPanel editing />
      </div>
    </LectureDemoFrame>
  );
}

export function MongoApisDetailsDeleteEmbed() {
  return (
    <LectureDemoFrame label="people/Details.tsx" url="/account/users">
      <div className="font-sans">
        <DetailsPanel editing={false} showDelete />
      </div>
    </LectureDemoFrame>
  );
}

export function MongoApisUsersFiltersEmbed() {
  return (
    <LectureDemoFrame label="account/users/page.tsx" url="/account/users">
      <UsersScreen />
    </LectureDemoFrame>
  );
}

export function MongoApisUsersCreateEmbed() {
  return (
    <LectureDemoFrame label="account/users/page.tsx" url="/account/users">
      <UsersScreen add />
    </LectureDemoFrame>
  );
}

export function MongoApisCoursePeopleEmbed() {
  return (
    <LectureDemoFrame label="people/table/page.tsx" url="/courses/RS101/people/table">
      <div className="font-sans">
        <Rows list={people.filter((user) => user.course === "RS101")} />
      </div>
    </LectureDemoFrame>
  );
}
