import { COVER_KAMBAZ } from "../cover-colors";
import { CHAPTER_5_CARRYOVER_NOTE, type LectureSlide } from "../types";

function sectionSlide(id: string, headline: string): LectureSlide {
  return {
    id,
    title: "WEB DEV",
    kind: "title",
    cover: {
      color: COVER_KAMBAZ,
      icon: "database",
      headline,
      balanceHeadline: true,
    },
    bullets: ["Chapter 6 · Kambaz Courses DB", headline],
  };
}

export const KAMBAZ_COURSES_DB_SLIDES: LectureSlide[] = [
  {
    id: "title",
    title: "WEB DEV",
    kind: "title",
    cover: {
      color: COVER_KAMBAZ,
      icon: "database",
      headline: "Courses in Mongo",
    },
    bullets: [
      "Chapter 6 · Kambaz Courses DB",
      "CRUD courses in Mongo",
    ],
  },
  {
    id: "purpose",
    title: "Courses disappear on restart",
    kind: "content",
    bullets: [
      "Add a course on the Dashboard and it lives in a JSON array on the server",
      "Restart Node and that course is gone",
      "The same `/api/courses` routes should read and write MongoDB documents",
    ],
  },
  {
    id: "courses-picture",
    title: "Courses from the Dashboard to Mongo",
    kind: "demo",
    bullets: [
      "The Dashboard asks the courses client, and the client calls the Express course routes.",
      "Each route calls the Courses DAO, which reads and writes the courses collection.",
    ],
    diagram: "courses-stack",
  },
  {
    id: "schema",
    title: "Course schema keeps string ids",
    kind: "demo",
    bullets: [
      "`_id` stays a string so an enrollment can store the course id",
      "`image` is the card photo. Dates and `department` are on each document",
      "`name`, `number`, and `description` are strings. `credits` is a number",
    ],
    code: `import mongoose from "mongoose";
const courseSchema = new mongoose.Schema({
  _id: String,
  name: String,
  number: String,
  credits: Number,
  description: String,
  image: String,
  startDate: Date,
  endDate: Date,
  department: String,
},
{ collection: "courses" });
export default courseSchema;`,
    codeLanguage: "ts",
    codeFile: "webdev-server/Kambaz/Courses/schema.ts",
  },
  {
    id: "model",
    title: "CourseModel from the schema",
    kind: "demo",
    code: `import mongoose from "mongoose";
import schema from "./schema";
const model = mongoose.model("CourseModel", schema);
export default model;`,
    codeLanguage: "ts",
    codeFile: "webdev-server/Kambaz/Courses/model.ts",
  },
  {
    id: "dao-skeleton",
    title: "Courses DAO drops the array",
    kind: "demo",
    bullets: [
      "Chapter 5 wrote `CoursesDao(db)` and read `db.courses`",
      "The DAO calls `model` instead of that array",
    ],
    code: `import model from "./model";
import { v4 as uuidv4 } from "uuid";

export default function CoursesDao() {
  return {};
}`,
    codeLanguage: "ts",
    codeFile: "webdev-server/Kambaz/Courses/dao.ts",
  },
  sectionSlide("section-listing", "Listing Courses"),
  {
    id: "read-all-path",
    title: "Listing every course",
    kind: "demo",
    bullets: [
      "The Dashboard calls `fetchAllCourses`, which sends `GET /api/courses.`",
      "The route awaits the DAO, and `setCourses` replaces the cached list with those documents.",
    ],
    diagram: "courses-read-all",
  },
  {
    id: "find",
    title: "Courses DAO finds every course",
    kind: "demo",
    bullets: [
      "`model.find()` with no filter returns every course document",
    ],
    code: `import model from "./model";

function findAllCourses() {
  // return Database.courses;
  return model.find();
}
return { findAllCourses };`,
    codeLanguage: "ts",
    codeFile: "webdev-server/Kambaz/Courses/dao.ts",
    codeAddedLines: [[3, 5], 7],
    diagram: "courses-read-all",
    diagramFocus: "dao",
  },
  {
    id: "routes-wire",
    title: "Routes call CoursesDao",
    kind: "demo",
    bullets: [
      "Routes call this `dao`, which reads Mongo through the model",
    ],
    code: `import CoursesDao from "./dao";

export default function CourseRoutes(app) {
  const dao = CoursesDao();
}`,
    codeLanguage: "ts",
    codeFile: "webdev-server/Kambaz/Courses/routes.ts",
    diagram: "courses-read-all",
    diagramFocus: "routes",
  },
  {
    id: "async-routes",
    title: "Awaiting the course list",
    kind: "demo",
    bullets: [
      "`model.find()` is a promise, so the route is `async` and `await`s the DAO",
    ],
    code: `const findAllCourses = async (req, res) => {
  const courses = await dao.findAllCourses();
  res.send(courses);
};
app.get("/api/courses", findAllCourses);`,
    codeLanguage: "ts",
    codeFile: "webdev-server/Kambaz/Courses/routes.ts",
    diagram: "courses-read-all",
    diagramFocus: "routes",
  },
  {
    id: "read-all-client",
    title: "Fetching Every Course (Chapter 5)",
    carryoverNote: CHAPTER_5_CARRYOVER_NOTE,
    kind: "demo",
    code: `export const fetchAllCourses = async () => {
  const { data } = await axios.get(COURSES_API);
  return data;
};`,
    codeLanguage: "ts",
    codeFile: "app/(kambaz)/courses/client.ts",
    diagram: "courses-read-all",
    diagramFocus: "client",
  },
  {
    id: "read-all-ui",
    title: "Replacing the Course Cache",
    kind: "demo",
    code: `const setCourses = useCoursesStore((state) => state.setCourses);
...
const load = async () => {
  setCourses(await client.fetchAllCourses());
};
useEffect(() => {
  load();
}, []);`,
    codeLanguage: "tsx",
    codeFile: "app/(kambaz)/dashboard/page.tsx",
    diagram: "courses-read-all",
    diagramFocus: "ui",
  },
  {
    id: "dashboard-live",
    title: "Dashboard lists every course",
    kind: "demo",
    bullets: ["The cards are the documents `GET /api/courses` returned"],
    embed: "kambaz-styled-dashboard",
  },
  sectionSlide("section-reading", "Reading One Course"),
  {
    id: "read-one-path",
    title: "Loading one course",
    kind: "demo",
    bullets: [
      "`findById` looks up one course document by its id.",
      "The editor calls `GET /api/courses/:courseId` and shows that document.",
    ],
    diagram: "courses-read-one",
  },
  {
    id: "read-one-server",
    title: "Courses DAO finds one course",
    kind: "demo",
    bullets: ["`model.findById` loads the course whose `_id` is `courseId`"],
    code: `function findCourseById(courseId) {
  return model.findById(courseId);
}
return {
  findAllCourses, findCourseById,
};`,
    codeLanguage: "ts",
    codeFile: "webdev-server/Kambaz/Courses/dao.ts",
    diagram: "courses-read-one",
    diagramFocus: "dao",
  },
  {
    id: "read-one-route",
    title: "`GET` one course route",
    kind: "demo",
    code: `const findCourseById = async (req, res) => {
  const course = await dao.findCourseById(req.params.courseId);
  res.json(course);
};
app.get("/api/courses/:courseId", findCourseById);`,
    codeLanguage: "ts",
    codeFile: "webdev-server/Kambaz/Courses/routes.ts",
    diagram: "courses-read-one",
    diagramFocus: "routes",
  },
  {
    id: "read-one-client",
    title: "Fetching One Course",
    kind: "demo",
    code: `export const findCourseById = async (courseId: string) => {
  const { data } = await axios.get(\`\${COURSES_API}/\${courseId}\`);
  return data;
};`,
    codeLanguage: "ts",
    codeFile: "app/(kambaz)/courses/client.ts",
    diagram: "courses-read-one",
    diagramFocus: "client",
  },
  {
    id: "read-one-ui",
    title: "Layout loads that course",
    kind: "demo",
    code: `const loadCourse = async () => {
  if (!courseId) return;
  try {
    setCourse(await client.findCourseById(courseId));
  } catch {
    setCourse(undefined);
  }
};
useEffect(() => {
  void loadCourse();
}, [courseId]);`,
    codeLanguage: "tsx",
    codeFile: "app/(kambaz)/courses/[cid]/layout.tsx",
    diagram: "courses-read-one",
    diagramFocus: "ui",
  },
  {
    id: "read-one-result",
    title: "One course fills the header",
    kind: "demo",
    bullets: [
      "The header shows the name of the course document whose id is in the URL.",
    ],
    diagram: "courses-one-result",
  },
  sectionSlide("section-creating", "Creating Courses"),
  {
    id: "create-path",
    title: "Creating a course",
    kind: "demo",
    bullets: [
      "The form posts the new course to `POST /api/courses.`",
      "The store appends the document the route returns, so the new card appears.",
    ],
    diagram: "courses-create",
  },
  {
    id: "create",
    title: "Courses DAO creates a course",
    kind: "demo",
    bullets: [
      "Spread the course, set `_id: uuidv4()`, then `model.create`",
    ],
    code: `import { v4 as uuidv4 } from "uuid";

function createCourse(course) {
  const newCourse = { ...course, _id: uuidv4() };
  return model.create(newCourse);
}
return {
  findAllCourses, findCourseById, createCourse,
};`,
    codeLanguage: "ts",
    codeFile: "webdev-server/Kambaz/Courses/dao.ts",
    codeAddedLines: [[3, 5], 8],
    diagram: "courses-create",
    diagramFocus: "dao",
  },
  {
    id: "create-route",
    title: "`POST` course route",
    kind: "demo",
    code: `const createCourse = async (req, res) => {
  const newCourse = await dao.createCourse(req.body);
  res.json(newCourse);
};
app.post("/api/courses", createCourse);`,
    codeLanguage: "ts",
    codeFile: "webdev-server/Kambaz/Courses/routes.ts",
    diagram: "courses-create",
    diagramFocus: "routes",
  },
  {
    id: "create-client",
    title: "Posting a Course from the Client",
    kind: "demo",
    code: `export const createCourse = async (course: unknown) => {
  const { data } = await axiosWithCredentials.post(
    COURSES_API,
    course,
  );
  return data;
};`,
    codeLanguage: "ts",
    codeFile: "app/(kambaz)/courses/client.ts",
    diagram: "courses-create",
    diagramFocus: "client",
  },
  {
    id: "create-ui",
    title: "Adding the Server Course (Chapter 5)",
    carryoverNote: CHAPTER_5_CARRYOVER_NOTE,
    kind: "demo",
    code: `const addCourse = useCoursesStore((state) => state.addCourse);
...
const onAddCourse = async () => {
  const newCourse = await client.createCourse(course);
  addCourse(newCourse);
};`,
    codeLanguage: "tsx",
    codeFile: "app/(kambaz)/dashboard/page.tsx",
    diagram: "courses-create",
    diagramFocus: "ui",
  },
  {
    id: "create-result",
    title: "New course appears on the list",
    kind: "demo",
    bullets: [
      "The new card's name is the document that `POST /api/courses` inserted.",
    ],
    diagram: "courses-create-result",
  },
  sectionSlide("section-deleting", "Deleting Courses"),
  {
    id: "delete-path",
    title: "Deleting a course",
    kind: "demo",
    bullets: [
      "Delete sends `DELETE /api/courses/:courseId`, and the DAO removes that document.",
      "The store then drops the same course from the cached list.",
    ],
    diagram: "courses-delete",
  },
  {
    id: "delete-server",
    title: "Courses DAO deletes a course",
    kind: "demo",
    bullets: ["`model.deleteOne` removes the course whose `_id` is `courseId`"],
    code: `function deleteCourse(courseId) {
  return model.deleteOne({ _id: courseId });
}
return {
  findAllCourses, findCourseById,
  createCourse, deleteCourse,
};`,
    codeLanguage: "ts",
    codeFile: "webdev-server/Kambaz/Courses/dao.ts",
    diagram: "courses-delete",
    diagramFocus: "dao",
  },
  {
    id: "delete-route",
    title: "`DELETE` course route",
    kind: "demo",
    code: `const deleteCourse = async (req, res) => {
  const { courseId } = req.params;
  const status = await dao.deleteCourse(courseId);
  res.send(status);
};
app.delete("/api/courses/:courseId", deleteCourse);`,
    codeLanguage: "ts",
    codeFile: "webdev-server/Kambaz/Courses/routes.ts",
    diagram: "courses-delete",
    diagramFocus: "routes",
  },
  {
    id: "delete-client",
    title: "Delete Course from Client (Chapter 5)",
    carryoverNote: CHAPTER_5_CARRYOVER_NOTE,
    kind: "demo",
    code: `export const deleteCourse = async (courseId: string) => {
  const { data } = await axios.delete(\`\${COURSES_API}/\${courseId}\`);
  return data;
};`,
    codeLanguage: "ts",
    codeFile: "app/(kambaz)/courses/client.ts",
    diagram: "courses-delete",
    diagramFocus: "client",
  },
  {
    id: "delete-ui",
    title: "Removing the Deleted Course (Chapter 5)",
    carryoverNote: CHAPTER_5_CARRYOVER_NOTE,
    kind: "demo",
    code: `const deleteCourse = useCoursesStore((state) => state.deleteCourse);
...
const onDeleteCourse = async (courseId: string) => {
  await client.deleteCourse(courseId);
  deleteCourse(courseId);
};`,
    codeLanguage: "tsx",
    codeFile: "app/(kambaz)/dashboard/page.tsx",
    diagram: "courses-delete",
    diagramFocus: "ui",
  },
  {
    id: "delete-result",
    title: "Deleted course leaves the list",
    kind: "demo",
    bullets: [
      "The missing card is the course document that `deleteOne` removed from the collection.",
    ],
    diagram: "courses-delete-result",
  },
  sectionSlide("section-updating", "Updating Courses"),
  {
    id: "update-path",
    title: "Updating a course",
    kind: "demo",
    bullets: [
      "Save sends `PUT /api/courses/:courseId` with the fields the editor changed.",
      "`$set` writes those fields, and the store replaces the cached course with the result.",
    ],
    diagram: "courses-update",
  },
  {
    id: "update-server",
    title: "Courses DAO updates a course",
    kind: "demo",
    bullets: ["`$set` writes the fields you pass and leaves the rest"],
    code: `function updateCourse(courseId, courseUpdates) {
  return model.updateOne({ _id: courseId }, { $set: courseUpdates });
}
return {
  findAllCourses, findCourseById,
  createCourse, deleteCourse, updateCourse,
};`,
    codeLanguage: "ts",
    codeFile: "webdev-server/Kambaz/Courses/dao.ts",
    diagram: "courses-update",
    diagramFocus: "dao",
  },
  {
    id: "update-route",
    title: "`PUT` course route",
    kind: "demo",
    code: `const updateCourse = async (req, res) => {
  const { courseId } = req.params;
  const courseUpdates = req.body;
  const status = await dao.updateCourse(courseId, courseUpdates);
  res.send(status);
};
app.put("/api/courses/:courseId", updateCourse);`,
    codeLanguage: "ts",
    codeFile: "webdev-server/Kambaz/Courses/routes.ts",
    diagram: "courses-update",
    diagramFocus: "routes",
  },
  {
    id: "update-client",
    title: "Update Course from Client (Chapter 5)",
    carryoverNote: CHAPTER_5_CARRYOVER_NOTE,
    kind: "demo",
    code: `export const updateCourse = async (course: { _id: string }) => {
  const { data } = await axios.put(
    \`\${COURSES_API}/\${course._id}\`,
    course,
  );
  return data;
};`,
    codeLanguage: "ts",
    codeFile: "app/(kambaz)/courses/client.ts",
    diagram: "courses-update",
    diagramFocus: "client",
  },
  {
    id: "update-ui",
    title: "Updating the Cached Course (Chapter 5)",
    carryoverNote: CHAPTER_5_CARRYOVER_NOTE,
    kind: "demo",
    code: `const updateCourse = useCoursesStore((state) => state.updateCourse);
...
const onUpdateCourse = async () => {
  const saved = await client.updateCourse(course);
  updateCourse(saved);
};`,
    codeLanguage: "tsx",
    codeFile: "app/(kambaz)/dashboard/page.tsx",
    diagram: "courses-update",
    diagramFocus: "ui",
  },
  {
    id: "update-result",
    title: "Saved name is on the card",
    kind: "demo",
    bullets: [
      "The card shows the saved name because `$set` wrote it on that course document.",
    ],
    diagram: "courses-update-result",
  },
  {
    id: "choose-modules",
    title: "Choose how to store modules",
    kind: "content",
    bullets: [
      "A course has many modules, and MongoDB can store them in two ways.",
      "Foreign key: modules stay in their own `modules` collection, and each module stores its course's `_id` in a `course` field.",
      "Embedded: each course document holds its modules in a `modules` array, and there is no `modules` collection.",
      "Both paths build the same Modules page and continue to Enrollments.",
    ],
    paths: [
      { label: "Foreign-key modules", slug: "kambaz-modules-db" },
      { label: "Embedded modules", slug: "kambaz-modules-embedded-db" },
    ],
  },
  {
    id: "recap",
    title: "Courses DB recap",
    kind: "content",
    bullets: [
      "`CourseModel` + `collection: \"courses\"`",
      "`find`, `create` + uuid, `deleteOne`, `updateOne` + `$set`",
      "Routes are `async`. Dashboard buttons write documents",
    ],
  },
  {
    id: "next-up",
    title: "Next: Modules 1:N",
    kind: "title",
    bullets: [
      "A course has many modules — foreign key, id array, or embed",
      "Keep a `modules` collection with `course`",
    ],
  },
];
