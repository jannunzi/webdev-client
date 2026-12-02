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
    bullets: ["Chapter 6 · Embedded Modules", headline],
  };
}

export const KAMBAZ_MODULES_EMBEDDED_DB_SLIDES: LectureSlide[] = [
  {
    id: "title",
    title: "WEB DEV",
    kind: "title",
    cover: {
      color: COVER_KAMBAZ,
      icon: "database",
      headline: "Embedded Modules",
    },
    bullets: [
      "Chapter 6 · Embedded Modules",
      "Modules stored inside their course",
    ],
  },
  {
    id: "purpose",
    title: "Modules live inside their course",
    kind: "content",
    bullets: [
      "A course has many modules, and a module is never shown outside the course it belongs to.",
      "Embedding stores those modules as a `modules` array inside each course document, so there is no separate `modules` collection.",
      "One read of a course returns its modules, and deleting a course deletes its modules with it.",
    ],
    diagram: "modules-shapes",
  },
  {
    id: "changes",
    title: "What changes with embedded modules",
    kind: "content",
    bullets: [
      "The course schema gains a `modules` array, and each module no longer stores a `course` id.",
      "The Modules DAO keeps its four functions, but they read and write course documents through `CourseModel`.",
      "Update and delete routes nest under the course, `/api/courses/:courseId/modules/:moduleId`, so the DAO knows which course to change.",
      "The Dashboard asks for courses without their modules, so its responses stay small.",
    ],
  },
  {
    id: "modules-picture",
    title: "Modules from the Page to the Course",
    kind: "demo",
    bullets: [
      "The Modules page asks the courses client, and the client calls routes nested under the course.",
      "Each route calls the Modules DAO, which reads and writes the `modules` array of one course document.",
    ],
    diagram: "emb-modules-stack",
  },
  sectionSlide("section-schema", "Embedding the Schema"),
  {
    id: "nested-schemas",
    title: "Nested schemas: separate or inline",
    kind: "content",
    bullets: [
      "A schema can contain other schemas. A nested schema describes the objects stored inside an array field.",
      "A nested schema can live in its own file and be imported, the way `moduleSchema` is imported into the course schema.",
      "A small nested schema can also be declared inline, right where it is used, the way lessons are declared inside a module.",
      "Separate files are easier to reuse, while inline schemas keep a small shape next to its parent.",
    ],
  },
  {
    id: "module-schema",
    title: "Module schema with inline lessons",
    kind: "demo",
    bullets: [
      "In `Modules/schema.ts`, replace the schema with the module fields shown below.",
      "A module no longer needs a `course` field or a collection, because the course document holds it.",
      "`lessons` is declared inline as an array of objects with `_id`, `name`, and `description`.",
    ],
    code: `import mongoose from "mongoose";
const schema = new mongoose.Schema({
  _id: String,
  name: String,
  description: String,
  lessons: [{ _id: String, name: String, description: String }],
});
export default schema;`,
    codeLanguage: "ts",
    codeFile: "webdev-server/Kambaz/Modules/schema.ts",
  },
  {
    id: "course-schema",
    title: "Course schema embeds modules",
    kind: "demo",
    bullets: [
      "In `Courses/schema.ts`, import `moduleSchema` and add a `modules` field as shown below.",
      "`[moduleSchema]` declares an array of module documents stored inside each course.",
    ],
    code: `import mongoose from "mongoose";
import moduleSchema from "../Modules/schema";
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
  modules: [moduleSchema],
},
{ collection: "courses" });
export default courseSchema;`,
    codeLanguage: "ts",
    codeFile: "webdev-server/Kambaz/Courses/schema.ts",
    codeAddedLines: [2, 13],
  },
  {
    id: "no-module-model",
    title: "Removing the module model",
    kind: "content",
    bullets: [
      "Modules are no longer stored in their own collection, so a module model would have nothing to read or write.",
      "Delete `Kambaz/Modules/model.ts` if you created one. The Modules DAO uses `CourseModel` instead.",
      "Mongoose gives the embedded `modules` array helpers such as `id()`, which finds one module by its `_id`.",
    ],
  },
  {
    id: "import-courses",
    links: ["https://kambaz.dev/downloads/kambaz-database/courses-with-modules.json"],
    title: "Importing courses with their modules",
    kind: "content",
    bullets: [
      "The courses imported earlier do not contain a `modules` array, so the Modules page would show no modules.",
      "In Compass, delete all the documents in the `courses` collection, then import `courses-with-modules.json` into `courses`.",
      "Each course in that file holds its modules, and each module holds its lessons.",
    ],
  },
  {
    id: "keep-dao",
    title: "Keeping a separate Modules DAO",
    kind: "content",
    bullets: [
      "Every module operation now changes a course document, so these functions could live in the Courses DAO instead.",
      "Keeping a Modules DAO keeps the same files, imports, and function names as Chapter 5, so only the function bodies change.",
      "The routes keep calling `findModulesForCourse`, `createModule`, `updateModule`, and `deleteModule` on the Modules DAO.",
    ],
  },
  {
    id: "dao-skeleton",
    title: "Modules DAO uses the course model",
    kind: "demo",
    bullets: [
      "Chapter 5 wrote `ModulesDao(db)` and filtered `db.modules`.",
      "In `Modules/dao.ts`, import `CourseModel` and `uuidv4`, and drop the `db` argument as shown below.",
    ],
    code: `import CourseModel from "../Courses/model";
import { v4 as uuidv4 } from "uuid";

export default function ModulesDao() {
  return {};
}`,
    codeLanguage: "ts",
    codeFile: "webdev-server/Kambaz/Modules/dao.ts",
    codeAddedLines: [1, [4, 5]],
  },
  {
    id: "routes-wire",
    title: "Routes call ModulesDao",
    kind: "demo",
    bullets: [
      "Chapter 5 passed `db` into `ModuleRoutes(app, db)`. Drop it, and call `ModulesDao()` with no arguments.",
    ],
    code: `import ModulesDao from "./dao";

export default function ModuleRoutes(app) {
  const dao = ModulesDao();
}`,
    codeLanguage: "ts",
    codeFile: "webdev-server/Kambaz/Modules/routes.ts",
    codeAddedLines: [[3, 4]],
  },
  {
    id: "index-wire",
    title: "Register the module routes",
    kind: "demo",
    bullets: [
      "In `index.ts`, call `ModuleRoutes(app)` with no database argument. The handlers call the DAO, not a `db` array.",
    ],
    code: `import ModuleRoutes from "./Kambaz/Modules/routes";

ModuleRoutes(app);`,
    codeLanguage: "ts",
    codeFile: "webdev-server/index.ts",
    codeAddedLines: [3],
  },
  sectionSlide("section-lean", "Lean Dashboard Courses"),
  {
    id: "lean-why",
    title: "Courses without their modules",
    kind: "content",
    bullets: [
      "The Dashboard shows course fields such as `name`, `number`, and `description`, never modules.",
      "A projection is the second argument to `find`. `{ modules: 0 }` returns every field except `modules`.",
      "Only `findCourseById`, which loads one course, returns the course with its modules.",
    ],
    diagram: "courses-read-all",
  },
  {
    id: "lean-all",
    title: "All courses exclude modules",
    kind: "demo",
    bullets: [
      "In `Courses/dao.ts`, pass the `{ modules: 0 }` projection to `find` in `findAllCourses`.",
    ],
    code: `function findAllCourses() {
  return model.find({}, { modules: 0 });
}`,
    codeLanguage: "ts",
    codeFile: "webdev-server/Kambaz/Courses/dao.ts",
    codeAddedLines: [2],
    diagram: "courses-read-all",
    diagramFocus: "dao",
  },
  {
    id: "lean-enrolled",
    title: "Enrolled courses exclude modules",
    kind: "demo",
    bullets: [
      "In `Enrollments/dao.ts`, pass the same projection to `populate` in `findCoursesForUser`.",
      "Each enrolled course arrives without its `modules`, so the Dashboard cards get only course fields.",
    ],
    code: `async function findCoursesForUser(userId) {
  const enrollments = await model
    .find({ user: userId })
    .populate("course", { modules: 0 });
  return enrollments.map((enrollment) => enrollment.course);
}`,
    codeLanguage: "ts",
    codeFile: "webdev-server/Kambaz/Enrollments/dao.ts",
    codeAddedLines: [4],
  },
  sectionSlide("section-retrieving", "Retrieving Modules"),
  {
    id: "read-path",
    title: "`GET` a course's modules",
    kind: "demo",
    bullets: [
      "The Modules page calls `findModulesForCourse` with the course id from the URL.",
      "The DAO loads that one course and returns its `modules` array, and `setModules` shows them.",
    ],
    diagram: "emb-modules-read",
  },
  {
    id: "find",
    links: ["http://localhost:4000/api/courses/RS101/modules"],
    title: "Modules DAO reads a course's modules",
    kind: "demo",
    bullets: [
      "`findById` loads the course, and the function returns its `modules`, or an empty array if no course has that id.",
      "No `find({ course })` filter is needed, because the array only holds this course's modules.",
    ],
    code: `async function findModulesForCourse(courseId) {
  const course = await CourseModel.findById(courseId);
  return course ? course.modules : [];
}
return { findModulesForCourse };`,
    codeLanguage: "ts",
    codeFile: "webdev-server/Kambaz/Modules/dao.ts",
    codeAddedLines: [[1, 3], 5],
    diagram: "emb-modules-read",
    diagramFocus: "dao",
  },
  {
    id: "find-route",
    links: ["http://localhost:4000/api/courses/RS101/modules"],
    title: "`GET` modules route",
    kind: "demo",
    code: `const findModulesForCourse = async (req, res) => {
  const { courseId } = req.params;
  const modules = await dao.findModulesForCourse(courseId);
  res.json(modules);
};
app.get("/api/courses/:courseId/modules", findModulesForCourse);`,
    codeLanguage: "ts",
    codeFile: "webdev-server/Kambaz/Modules/routes.ts",
    codeAddedLines: [1, [3, 4]],
    diagram: "emb-modules-read",
    diagramFocus: "routes",
  },
  {
    id: "find-client",
    title: "Fetching Modules for a Course (Chapter 5)",
    carryoverNote: CHAPTER_5_CARRYOVER_NOTE,
    kind: "demo",
    code: `export const findModulesForCourse = async (courseId: string) => {
  const { data } = await axios.get(\`\${COURSES_API}/\${courseId}/modules\`);
  return data;
};`,
    codeLanguage: "ts",
    codeFile: "app/(kambaz)/courses/client.ts",
    diagram: "emb-modules-read",
    diagramFocus: "client",
  },
  {
    id: "module-type",
    title: "Module type drops the course id",
    kind: "demo",
    bullets: [
      "In `store/modulesStore.ts`, remove `course` from the `CourseModule` type as shown below.",
      "Embedded modules do not store a course id, because the course document already contains them.",
    ],
    code: `export type CourseModule = {
  _id: string;
  name: string;
  description: string;
  lessons?: Lesson[];
  editing?: boolean;
};`,
    codeLanguage: "ts",
    codeFile: "app/(kambaz)/store/modulesStore.ts",
  },
  {
    id: "find-ui",
    title: "Modules page drops the course filter",
    kind: "demo",
    bullets: [
      "In `modules/page.tsx`, remove the `.filter((module) => module.course === cid)` call before `map`.",
      "The route returns only this course's modules, and they no longer have a `course` field to compare.",
    ],
    code: `const setModules = useModulesStore((state) => state.setModules);
const load = async () => {
  setModules(await client.findModulesForCourse(courseId));
};
useEffect(() => {
  load();
}, [courseId]);
...
<ul id="wd-modules" className="m-0 list-none p-0">
  {modules.map((module) => (
    <Module key={module._id} module={module} />
  ))}
</ul>`,
    codeLanguage: "tsx",
    codeFile: "app/(kambaz)/courses/[cid]/modules/page.tsx",
  },
  {
    id: "modules-live",
    title: "Modules list the course",
    kind: "demo",
    bullets: ["These rows are the modules stored inside this course document."],
    embed: "kambaz-styled-modules",
  },
  sectionSlide("section-creating", "Creating Modules"),
  {
    id: "create-path",
    title: "`POST` a module under the course",
    kind: "demo",
    bullets: [
      "Add sends `POST /api/courses/:courseId/modules` with the new module.",
      "`$push` appends the module to the course's `modules` array, and the store appends the module the route returns.",
    ],
    diagram: "emb-modules-create",
  },
  {
    id: "create",
    title: "Modules DAO creates a module",
    kind: "demo",
    bullets: [
      "`$push` appends `newModule` to the `modules` array of the course whose `_id` is `courseId`.",
      "`createModule` returns the new module so the page can show it.",
    ],
    code: `async function createModule(courseId, module) {
  const newModule = { ...module, _id: uuidv4() };
  await CourseModel.updateOne(
    { _id: courseId },
    { $push: { modules: newModule } },
  );
  return newModule;
}
return { findModulesForCourse, createModule };`,
    codeLanguage: "ts",
    codeFile: "webdev-server/Kambaz/Modules/dao.ts",
    codeAddedLines: [1, [3, 6], 9],
    diagram: "emb-modules-create",
    diagramFocus: "dao",
  },
  {
    id: "create-route",
    title: "`POST` module route",
    kind: "demo",
    bullets: [
      "The route passes `courseId` from the path to the DAO, which pushes the module into that course.",
    ],
    code: `const createModuleForCourse = async (req, res) => {
  const { courseId } = req.params;
  const created = await dao.createModule(courseId, req.body);
  res.json(created);
};
app.post("/api/courses/:courseId/modules", createModuleForCourse);`,
    codeLanguage: "ts",
    codeFile: "webdev-server/Kambaz/Modules/routes.ts",
    codeAddedLines: [1, [3, 4]],
    diagram: "emb-modules-create",
    diagramFocus: "routes",
  },
  {
    id: "create-client",
    title: "Create Module from Client (Chapter 5)",
    carryoverNote: CHAPTER_5_CARRYOVER_NOTE,
    kind: "demo",
    code: `export const createModuleForCourse = async (
  courseId: string,
  module: unknown,
) => {
  const response = await axios.post(
    \`\${COURSES_API}/\${courseId}/modules\`,
    module,
  );
  return response.data;
};`,
    codeLanguage: "ts",
    codeFile: "app/(kambaz)/courses/client.ts",
    diagram: "emb-modules-create",
    diagramFocus: "client",
  },
  {
    id: "create-ui",
    title: "Add Appends the New Module (Chapter 5)",
    carryoverNote: CHAPTER_5_CARRYOVER_NOTE,
    kind: "demo",
    code: `const { cid } = useParams();
...
const addModule = useModulesStore((state) => state.addModule);
const onAddModule = async () => {
  const created = await client.createModuleForCourse(String(cid), {
    name: moduleName,
  });
  addModule(created);
};`,
    codeLanguage: "tsx",
    codeFile: "app/(kambaz)/courses/[cid]/modules/ModuleEditor.tsx",
    diagram: "emb-modules-create",
    diagramFocus: "ui",
  },
  {
    id: "create-result",
    title: "New module is on the list",
    kind: "demo",
    bullets: [
      "The new row is the module that `$push` appended to this course's `modules` array.",
    ],
    diagram: "modules-create-result",
  },
  sectionSlide("section-deleting", "Deleting Modules"),
  {
    id: "delete-path",
    title: "Deleting a module",
    kind: "demo",
    bullets: [
      "Delete sends `DELETE /api/courses/:courseId/modules/:moduleId`.",
      "The course id tells the DAO which course document to change, and `$pull` removes the module from its array.",
    ],
    diagram: "emb-modules-delete",
  },
  {
    id: "delete",
    title: "Modules DAO deletes a module",
    kind: "demo",
    bullets: [
      "`$pull` removes the element of `modules` whose `_id` is `moduleId` from the course whose `_id` is `courseId`.",
    ],
    code: `function deleteModule(courseId, moduleId) {
  return CourseModel.updateOne(
    { _id: courseId },
    { $pull: { modules: { _id: moduleId } } },
  );
}
return { findModulesForCourse, createModule, deleteModule };`,
    codeLanguage: "ts",
    codeFile: "webdev-server/Kambaz/Modules/dao.ts",
    codeAddedLines: [[1, 2], 4, 7],
    diagram: "emb-modules-delete",
    diagramFocus: "dao",
  },
  {
    id: "delete-route",
    title: "`DELETE` module route",
    kind: "demo",
    bullets: [
      "The route now needs `courseId` because the module is embedded in its course document, not in a separate `modules` collection.",
    ],
    code: `const deleteModule = async (req, res) => {
  const { courseId, moduleId } = req.params;
  const status = await dao.deleteModule(courseId, moduleId);
  res.send(status);
};
app.delete("/api/courses/:courseId/modules/:moduleId", deleteModule);`,
    codeLanguage: "ts",
    codeFile: "webdev-server/Kambaz/Modules/routes.ts",
    codeAddedLines: [[1, 4], 6],
    diagram: "emb-modules-delete",
    diagramFocus: "routes",
  },
  {
    id: "delete-client",
    title: "Deleting a Module from the Client",
    kind: "demo",
    bullets: [
      "In `courses/client.ts`, `deleteModule` now takes the course id and calls the nested route.",
      "Remove the `MODULES_API` constant. Delete and update now build their URLs from `COURSES_API`.",
    ],
    code: `export const deleteModule = async (courseId: string, moduleId: string) => {
  const { data } = await axios.delete(
    \`\${COURSES_API}/\${courseId}/modules/\${moduleId}\`,
  );
  return data;
};`,
    codeLanguage: "ts",
    codeFile: "app/(kambaz)/courses/client.ts",
    codeAddedLines: [[1, 3]],
    diagram: "emb-modules-delete",
    diagramFocus: "client",
  },
  {
    id: "delete-ui",
    title: "Remove Sends the Course Id",
    kind: "demo",
    bullets: [
      "In `ModuleControlButtons.tsx`, read the course id with `useParams`, the same way `ModuleEditor.tsx` does.",
      "Pass `cid` to `client.deleteModule` along with the module id.",
    ],
    code: `import { useParams } from "next/navigation";
...
export default function ModuleControlButtons({
  moduleId,
}: {
  moduleId: string;
}) {
  const { cid } = useParams();
  const deleteModule = useModulesStore((state) => state.deleteModule);
  const editModule = useModulesStore((state) => state.editModule);
  const onRemoveModule = async (moduleId: string) => {
    await client.deleteModule(String(cid), moduleId);
    deleteModule(moduleId);
  };`,
    codeLanguage: "tsx",
    codeFile: "app/(kambaz)/courses/[cid]/modules/ModuleControlButtons.tsx",
    codeAddedLines: [1, 8, 12],
  },
  {
    id: "delete-result",
    title: "Deleted module leaves the list",
    kind: "demo",
    bullets: [
      "The shorter list is what remains in the course's `modules` array after `$pull` removed that module.",
    ],
    diagram: "modules-delete-result",
  },
  sectionSlide("section-updating", "Updating Modules"),
  {
    id: "update-path",
    title: "Updating a module",
    kind: "demo",
    bullets: [
      "Save sends `PUT /api/courses/:courseId/modules/:moduleId` with the edited module.",
      "The DAO finds the module inside the course with `modules.id()`, updates it, and saves the course.",
    ],
    diagram: "emb-modules-update",
  },
  {
    id: "update",
    title: "Modules DAO updates a module",
    kind: "demo",
    bullets: [
      "`course.modules.id(moduleId)` finds the module whose `_id` is `moduleId` inside the course.",
      "`set` copies the new values onto that module, and `save` writes the course with its `modules` array.",
      "Fields that are not in the module schema, such as `editing`, are not saved.",
    ],
    code: `async function updateModule(courseId, moduleId, moduleUpdates) {
  const course = await CourseModel.findById(courseId);
  const module = course.modules.id(moduleId);
  module.set(moduleUpdates);
  await course.save();
  return module;
}
return {
  findModulesForCourse, createModule,
  deleteModule, updateModule,
};`,
    codeLanguage: "ts",
    codeFile: "webdev-server/Kambaz/Modules/dao.ts",
    codeAddedLines: [1, [3, 5], [8, 11]],
  },
  {
    id: "update-route",
    title: "`PUT` module route",
    kind: "demo",
    bullets: [
      "The route now needs `courseId` because the module is embedded in its course document, not in a separate `modules` collection.",
    ],
    code: `const updateModule = async (req, res) => {
  const { courseId, moduleId } = req.params;
  const updated = await dao.updateModule(courseId, moduleId, req.body);
  res.json(updated);
};
app.put("/api/courses/:courseId/modules/:moduleId", updateModule);`,
    codeLanguage: "ts",
    codeFile: "webdev-server/Kambaz/Modules/routes.ts",
    codeAddedLines: [1, [3, 4], 6],
    diagram: "emb-modules-update",
    diagramFocus: "routes",
  },
  {
    id: "update-client",
    title: "Updating a Module from the Client",
    kind: "demo",
    bullets: [
      "`updateModule` takes the course id and the shared `CourseModule` type from `modulesStore.ts`.",
    ],
    code: `import type { CourseModule } from "../store/modulesStore";
...
export const updateModule = async (courseId: string, module: CourseModule) => {
  const { data } = await axios.put(
    \`\${COURSES_API}/\${courseId}/modules/\${module._id}\`,
    module,
  );
  return data;
};`,
    codeLanguage: "ts",
    codeFile: "app/(kambaz)/courses/client.ts",
    codeAddedLines: [1, [3, 5]],
  },
  {
    id: "update-ui",
    title: "Save Sends the Course Id",
    kind: "demo",
    bullets: [
      "In `Module.tsx`, read the course id with `useParams` and pass it to `client.updateModule`.",
    ],
    code: `import { useParams } from "next/navigation";
...
export default function Module({ module }: { module: CourseModule }) {
  const { cid } = useParams();
  const updateModule = useModulesStore((state) => state.updateModule);
  const onUpdateModule = async (module: CourseModule) => {
    await client.updateModule(String(cid), module);
    updateModule(module);
  };`,
    codeLanguage: "tsx",
    codeFile: "app/(kambaz)/courses/[cid]/modules/Module.tsx",
    codeAddedLines: [1, 4, [7, 8]],
  },
  {
    id: "update-result",
    title: "Saved name is on the row",
    kind: "demo",
    bullets: [
      "The row shows the saved name because `save` wrote it into the course's `modules` array.",
    ],
    diagram: "modules-update-result",
  },
  {
    id: "delete-course",
    title: "Deleting a course deletes its modules",
    kind: "content",
    bullets: [
      "Modules live inside the course document, so deleting the course with `deleteOne` removes its modules too.",
      "With a separate `modules` collection, a deleted course's modules would stay behind unless the route also deleted them.",
    ],
    diagram: "courses-delete",
  },
  {
    id: "recap",
    title: "Embedded modules recap",
    kind: "content",
    bullets: [
      "`modules: [moduleSchema]` on the course, with lessons declared inline",
      "`findById` + `course.modules`, `$push`, `$pull`, `modules.id()` + `save`",
      "Update and delete routes nest under `/api/courses/:courseId/modules`",
      "Dashboard finders exclude `modules` with a projection",
    ],
  },
  {
    id: "next-up",
    title: "Next: Enrollments",
    kind: "title",
    bullets: [
      "A mapping collection turns many-to-many into two 1:N links",
      "`ref`, `populate(\"course\")`, then enroll / unenroll",
    ],
  },
];
