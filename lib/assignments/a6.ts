import type { AssignmentRubric } from "./types";

/**
 * Student checklist for A6 (Chapter 6: MongoDB and Mongoose). Not published:
 * catalog.ts does not register this rubric, and access.ts does not list "a6",
 * so the assignment page stays "coming soon" and URL submit stays closed.
 *
 * To turn it on later: add `a6: A6_RUBRIC` in catalog.ts and `"a6"` in
 * ASSIGNMENT_SUBMISSION_IDS (access.ts). Do not invent a due date here;
 * the syllabus keeps A6's date in Canvas.
 *
 * The checker grades behavior. It never requires a wd-* id or a particular
 * sentence. Writes happen only after /lab6/status reports Mongo, and only
 * for a document whose name starts with `kambaz-a6-check-`, which is deleted
 * before the check finishes.
 */
export const A6_RUBRIC: AssignmentRubric = {
  assignmentId: "a6",
  groups: [
    {
      id: "delivery",
      title: "Delivery",
      intro:
        "Push an a6 branch in both repositories (webdev-client and webdev-server), deploy the client to Vercel and a new server to Render (or Heroku), and submit the client’s a6 Vercel URL. Do not overwrite the previous assignment’s API URL.",
      criteria: [
        {
          id: "a6-delivery-branch",
          label: "a6 GitHub branch",
          description:
            "Create, commit, and push a branch named a6 on the same webdev-client repository. Submit your repository’s GitHub URL (the repository root or the …/tree/a6 branch URL both work). The URL must load.",
          points: 3,
          bookHref: "/book/ch6#sec-6-5",
          bookLabel: "§6.5",
        },
        {
          id: "a6-delivery-vercel",
          label: "Vercel branch deployment",
          description:
            "Submit the Vercel address made for your a6 branch (§6.5). It looks like https://webdev-client-git-a6-yourname.vercel.app — the part before .vercel.app includes -git-a6. Deployment Protection must be off so anyone can open it.",
          points: 3,
          bookHref: "/book/ch6#sec-6-5",
          bookLabel: "§6.5",
        },
        {
          id: "a6-delivery-name-github",
          label: "Name and GitHub link",
          description:
            "The Labs pages show your full name (first name first, matching Canvas) and a link to your webdev-client GitHub repository.",
          points: 3,
          bookHref: "/book/ch6#sec-6-5",
          bookLabel: "§6.5",
        },
        {
          id: "a6-delivery-labs-nav",
          label: "Labs links",
          description:
            "The Labs pages link to /labs/lab1 through /labs/lab6, and to your Kambaz screens.",
          points: 3,
          bookHref: "/book/ch6#sec-6-5",
          bookLabel: "§6.5",
        },
        {
          id: "a6-delivery-server-links",
          label: "Server links",
          description:
            "The Labs pages also link to your Node server’s GitHub repository and to the root URL of the new deployed server (Render or Heroku), not the previous assignment’s server.",
          points: 3,
          bookHref: "/book/ch6#sec-6-5",
          bookLabel: "§6.5",
        },
      ],
    },
    {
      id: "lab",
      title: "Lab 6 — MongoDB",
      intro:
        "Build Lab 6 at /labs/lab6 from §6.2. The checker finds your Node server from the Lab 6 links, the Lab 5 links (NEXT_PUBLIC_HTTP_SERVER), or the server root linked on Labs. It reads /lab6/status and, only when that reports a Mongo connection, creates one throwaway todo and deletes it.",
      criteria: [
        {
          id: "a6-lab-page",
          label: "Lab 6 page",
          description:
            "/labs/lab6 shows a titled section for the chapter’s exercises (connection, todos, and users — at least 3 headings), not the create-next-app starter.",
          points: 4,
          bookHref: "/book/ch6#sec-6-2",
          bookLabel: "§6.2",
        },
        {
          id: "a6-lab-server",
          label: "Server URL",
          description:
            "The Labs pages point at your new deployed server over https (not localhost), and its /lab6/status route answers with a status object.",
          points: 4,
          bookHref: "/book/ch6#sec-6-2-2",
          bookLabel: "§6.2.2",
        },
        {
          id: "a6-lab-mongo",
          label: "Mongo connection",
          description:
            "/lab6/status reports that Mongoose is connected and DATABASE_CONNECTION_STRING is configured (mongo true, and not the “not set” note). An in-memory server from the previous assignment does not pass.",
          points: 10,
          bookHref: "/book/ch6#sec-6-3-2",
          bookLabel: "§6.3.2",
        },
        {
          id: "a6-lab-todos",
          label: "Todo CRUD persists",
          description:
            "Create, read, update, and delete a todo through /lab6/todos. The checker posts one todo whose title starts with kambaz-a6-check-, reads it back (including the completed filter), then deletes it.",
          points: 8,
          bookHref: "/book/ch6#sec-6-2-5",
          bookLabel: "§6.2.5",
        },
        {
          id: "a6-lab-users",
          label: "Users queries",
          description:
            "GET /api/users returns the users collection (at least two people). GET /api/users/:id returns that one person. ?role= keeps only that role, and ?name= matches part of a first or last name.",
          points: 6,
          bookHref: "/book/ch6#sec-6-2-6",
          bookLabel: "§6.2.6",
        },
      ],
    },
    {
      id: "kambaz",
      title: "Kambaz — database",
      intro:
        "Courses, modules, enrollments, and account documents come from MongoDB (§6.4). The checker does not grade wording on the screens. When the server reports Mongo, it creates one uniquely named record per item and deletes it. If a document named kambaz-a6-check-… is still listed, delete it; it was a grading probe.",
      criteria: [
        {
          id: "a6-kambaz-courses",
          label: "Courses from the database",
          description:
            "The connected server returns the courses array at /api/courses (at least 3 courses, each with an _id and a name).",
          points: 6,
          bookHref: "/book/ch6#sec-6-4-1-1",
          bookLabel: "§6.4.1.1",
        },
        {
          id: "a6-kambaz-course-crud",
          label: "Course CRUD persists",
          description:
            "POST /api/courses, then read the new course back from GET /api/courses, PUT a new name, read that name back, and DELETE it so a later GET omits it. The probe course is named kambaz-a6-check-… and is removed at the end.",
          points: 12,
          bookHref: "/book/ch6#sec-6-4-1-2",
          bookLabel: "§6.4.1.2",
        },
        {
          id: "a6-kambaz-modules",
          label: "Modules by course",
          description:
            "/api/courses/:courseId/modules returns only that course’s modules; two courses return different lists.",
          points: 8,
          bookHref: "/book/ch6#sec-6-4-2",
          bookLabel: "§6.4.2",
        },
        {
          id: "a6-kambaz-module-crud",
          label: "Module CRUD persists",
          description:
            "Create a module on an existing course, read it back from that course only, update its name, then delete it. The probe module is named kambaz-a6-check-… and is removed at the end.",
          points: 8,
          bookHref: "/book/ch6#sec-6-4-2",
          bookLabel: "§6.4.2",
        },
        {
          id: "a6-kambaz-enroll",
          label: "Enroll and unenroll persist",
          description:
            "Create one probe user, enroll that user in an existing course, read the user back from /api/courses/:cid/users, unenroll, confirm the user is gone from that list, and delete the probe user.",
          points: 8,
          bookHref: "/book/ch6#sec-6-4-3",
          bookLabel: "§6.4.3",
        },
        {
          id: "a6-kambaz-account",
          label: "Signup and sign in persist",
          description:
            "POST /api/users/signup creates a user that GET /api/users then returns. Signing in with that username and password returns the same user. A second signup with the same username does not insert another user. The probe user is updated, then deleted.",
          points: 6,
          bookHref: "/book/ch6#sec-6-2-6-1",
          bookLabel: "§6.2.6.1",
        },
        {
          id: "a6-kambaz-assignments-oyo",
          label: "Assignments CRUD (On your own)",
          description:
            "GET /api/courses/:courseId/assignments returns an array. Create, update, and delete one assignment whose title starts with kambaz-a6-check-, and read each change back. The probe assignment is removed at the end.",
          points: 5,
          bookHref: "/book/ch6#sec-6-4-4",
          bookLabel: "§6.4.4",
          onYourOwn: true,
        },
      ],
    },
  ],
};
