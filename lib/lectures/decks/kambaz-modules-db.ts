import { COVER_KAMBAZ } from "../cover-colors";
import type { LectureSlide } from "../types";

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
    bullets: ["Chapter 6 · Modules 1:N", headline],
  };
}

export const KAMBAZ_MODULES_DB_SLIDES: LectureSlide[] = [
  {
    id: "title",
    title: "WEB DEV",
    kind: "title",
    cover: {
      color: COVER_KAMBAZ,
      icon: "database",
      headline: "Modules 1:N",
    },
    bullets: [
      "Chapter 6 · Modules 1:N",
      "One course, many modules",
    ],
  },
  {
    id: "purpose",
    title: "One course, many modules",
    kind: "content",
    bullets: [
      "A course has many modules, and each module belongs to one course",
      "The link is already a course id on each module in the JSON file",
      "That id has to live on a document, or the Modules page cannot find them",
    ],
    diagram: "modules-1n",
  },
  {
    id: "shapes",
    title: "Three ways to model 1:N",
    kind: "content",
    bullets: [
      "Foreign key on the child — `module.course` equals `course._id`",
      "Array of child ids on the parent — `course.moduleIds`",
      "Embed the children in the parent — a `modules` array, no second collection",
      "Pick one per project. Do not insert the same module in two places",
    ],
    diagram: "modules-shapes",
  },
  {
    id: "modules-picture",
    title: "Modules from the Page to Mongo",
    kind: "demo",
    bullets: [
      "The Modules page asks the courses client, and the client calls the nested course routes.",
      "Each route calls the Modules DAO, which reads and writes the modules collection.",
    ],
    diagram: "modules-stack",
  },
  {
    id: "schema",
    title: "Collection plus a course field",
    kind: "demo",
    bullets: [
      "Keep modules in their own collection",
      "`course` is the id of the parent course",
      "`CourseModel` is still what enrollments `ref`",
    ],
    code: `import mongoose from "mongoose";
const schema = new mongoose.Schema({
  _id: String,
  name: String,
  description: String,
  course: String,
},
{ collection: "modules" });
export default schema;`,
    codeLanguage: "ts",
    codeFile: "webdev-server/Kambaz/Modules/schema.ts",
    codeHighlightLines: [6, 8],
  },
  {
    id: "model",
    title: "ModuleModel from the schema",
    kind: "demo",
    bullets: [
      "The model is how the DAO calls `find`, `create`, `updateOne`, and `deleteOne`",
      "`{ collection: \"modules\" }` on the schema is the collection Compass imported",
    ],
    code: `import mongoose from "mongoose";
import schema from "./schema";
const model = mongoose.model("ModuleModel", schema);
export default model;`,
    codeLanguage: "ts",
    codeFile: "webdev-server/Kambaz/Modules/model.ts",
    codeHighlightLines: [3],
  },
  {
    id: "dao-skeleton",
    title: "Modules DAO drops the array",
    kind: "demo",
    bullets: [
      "Chapter 5 wrote `ModulesDao(db)` and filtered `db.modules`",
      "Import the model and `uuidv4`. Drop the `db` argument",
    ],
    code: `import model from "./model";
import { v4 as uuidv4 } from "uuid";

export default function ModulesDao() {
  return {};
}`,
    codeLanguage: "ts",
    codeFile: "webdev-server/Kambaz/Modules/dao.ts",
    codeAddedLines: [[1, 6]],
  },
  {
    id: "routes-wire",
    title: "Routes call ModulesDao",
    kind: "demo",
    bullets: [
      "Chapter 5 passed `db` into `ModuleRoutes(app, db)`",
      "Drop `db`. The handlers below call this `dao`",
    ],
    code: `import ModulesDao from "./dao";

export default function ModuleRoutes(app) {
  const dao = ModulesDao();
}`,
    codeLanguage: "ts",
    codeFile: "webdev-server/Kambaz/Modules/routes.ts",
    codeAddedLines: [[1, 5]],
  },
  {
    id: "index-wire",
    title: "Register the module routes",
    kind: "demo",
    bullets: [
      "`index.ts` already imports this routes file from Chapter 5",
      "Call `ModuleRoutes(app)` with no database argument",
    ],
    code: `import ModuleRoutes from "./Kambaz/Modules/routes";

ModuleRoutes(app);`,
    codeLanguage: "ts",
    codeFile: "webdev-server/index.ts",
    codeHighlightLines: [3],
  },
  sectionSlide("section-retrieving", "Retrieving Modules"),
  {
    id: "read-path",
    title: "`GET` a course's modules",
    kind: "demo",
    bullets: [
      "The page calls `findModulesForCourse` with the course id from the URL.",
      "The route finds documents whose course field is that id, and `setModules` shows them.",
    ],
    diagram: "modules-read",
  },
  {
    id: "find",
    links: ["http://localhost:4000/api/courses/RS101/modules"],
    title: "Modules DAO finds a course's modules",
    kind: "demo",
    bullets: [
      "`find({ course: courseId })` returns that course's modules",
      "Export `findModulesForCourse` on the DAO",
    ],
    code: `function findModulesForCourse(courseId) {
  return model.find({ course: courseId });
}
return { findModulesForCourse };`,
    codeLanguage: "ts",
    codeFile: "webdev-server/Kambaz/Modules/dao.ts",
    codeAddedLines: [[1, 4]],
    diagram: "modules-read",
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
    codeAddedLines: [[1, 6]],
    diagram: "modules-read",
    diagramFocus: "routes",
  },
  {
    id: "find-client",
    title: "Fetching Modules for a Course",
    kind: "demo",
    code: `export const findModulesForCourse = async (courseId: string) => {
  const { data } = await axios.get(\`\${COURSES_API}/\${courseId}/modules\`);
  return data;
};`,
    codeLanguage: "ts",
    codeFile: "app/(kambaz)/courses/client.ts",
    codeAddedLines: [[1, 4]],
    diagram: "modules-read",
    diagramFocus: "client",
  },
  {
    id: "find-ui",
    title: "Modules Page Loads the Course",
    kind: "demo",
    code: `const setModules = useModulesStore((state) => state.setModules);
...
useEffect(() => {
  const load = async () => {
    setModules(await client.findModulesForCourse(courseId));
  };
  load();
}, [courseId]);`,
    codeLanguage: "tsx",
    codeFile: "app/(kambaz)/courses/[cid]/modules/page.tsx",
    codeHighlightLines: [[1, 8]],
    diagram: "modules-read",
    diagramFocus: "ui",
  },
  {
    id: "modules-live",
    title: "Modules list the course",
    kind: "demo",
    bullets: ["These rows are the documents whose `course` is this course id"],
    embed: "kambaz-styled-modules",
  },
  sectionSlide("section-creating", "Creating Modules"),
  {
    id: "create-path",
    title: "`POST` a module under the course",
    kind: "demo",
    bullets: [
      "Add sends `POST /api/courses/:courseId/modules` with the new module.",
      "The store appends the document the route returns, so the new row appears.",
    ],
    diagram: "modules-create",
  },
  {
    id: "create",
    title: "Modules DAO creates a module",
    kind: "demo",
    bullets: [
      "The route puts `course` on the body before `model.create`",
      "Export `createModule` next to the finder",
    ],
    code: `function createModule(module) {
  const newModule = { ...module, _id: uuidv4() };
  return model.create(newModule);
}
return { findModulesForCourse, createModule };`,
    codeLanguage: "ts",
    codeFile: "webdev-server/Kambaz/Modules/dao.ts",
    codeAddedLines: [[1, 4], 5],
    diagram: "modules-create",
    diagramFocus: "dao",
  },
  {
    id: "create-route",
    title: "`POST` module route",
    kind: "demo",
    code: `const createModuleForCourse = async (req, res) => {
  const { courseId } = req.params;
  const created = await dao.createModule({
    ...req.body,
    course: courseId,
  });
  res.json(created);
};
app.post("/api/courses/:courseId/modules", createModuleForCourse);`,
    codeLanguage: "ts",
    codeFile: "webdev-server/Kambaz/Modules/routes.ts",
    codeAddedLines: [[1, 9]],
    diagram: "modules-create",
    diagramFocus: "routes",
  },
  {
    id: "create-client",
    title: "Creating a Module from the Client",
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
    codeAddedLines: [[1, 10]],
    diagram: "modules-create",
    diagramFocus: "client",
  },
  {
    id: "create-ui",
    title: "Add Appends the New Module",
    kind: "demo",
    code: `const addModule = useModulesStore((state) => state.addModule);
...
const onAddModule = async () => {
  const created = await client.createModuleForCourse(courseId, {
    name: moduleName,
  });
  addModule(created);
};`,
    codeLanguage: "tsx",
    codeFile: "app/(kambaz)/courses/[cid]/modules/page.tsx",
    codeHighlightLines: [[3, 8]],
    diagram: "modules-create",
    diagramFocus: "ui",
  },
  {
    id: "create-result",
    title: "New module is on the list",
    kind: "demo",
    bullets: [
      "The new row is the module document that was inserted, and its course field is this course's id.",
    ],
    diagram: "modules-create-result",
  },
  sectionSlide("section-deleting", "Deleting Modules"),
  {
    id: "delete-path",
    title: "Deleting a module",
    kind: "demo",
    bullets: [
      "Delete sends `DELETE /api/modules/:moduleId`, and the DAO removes that document.",
      "The store then drops the same module from the cached list.",
    ],
    diagram: "modules-delete",
  },
  {
    id: "delete",
    title: "Modules DAO deletes a module",
    kind: "demo",
    bullets: ["Export `deleteModule` on the DAO"],
    code: `function deleteModule(moduleId) {
  return model.deleteOne({ _id: moduleId });
}
return { findModulesForCourse, createModule, deleteModule };`,
    codeLanguage: "ts",
    codeFile: "webdev-server/Kambaz/Modules/dao.ts",
    codeAddedLines: [[1, 3], 4],
    diagram: "modules-delete",
    diagramFocus: "dao",
  },
  {
    id: "delete-route",
    title: "`DELETE` module route",
    kind: "demo",
    code: `const deleteModule = async (req, res) => {
  const status = await dao.deleteModule(req.params.moduleId);
  res.send(status);
};
app.delete("/api/modules/:moduleId", deleteModule);`,
    codeLanguage: "ts",
    codeFile: "webdev-server/Kambaz/Modules/routes.ts",
    codeAddedLines: [[1, 5]],
    diagram: "modules-delete",
    diagramFocus: "routes",
  },
  {
    id: "modules-api",
    title: "Modules API base URL",
    kind: "demo",
    bullets: [
      "`HTTP_SERVER` is already in this client file",
      "Delete and update call `/api/modules/:moduleId`",
    ],
    code: `const MODULES_API = \`\${HTTP_SERVER}/api/modules\`;`,
    codeLanguage: "ts",
    codeFile: "app/(kambaz)/courses/client.ts",
    codeAddedLines: [1],
  },
  {
    id: "delete-client",
    title: "Deleting a Module from the Client",
    kind: "demo",
    code: `export const deleteModule = async (moduleId: string) => {
  const response = await axios.delete(
    \`\${MODULES_API}/\${moduleId}\`,
  );
  return response.data;
};`,
    codeLanguage: "ts",
    codeFile: "app/(kambaz)/courses/client.ts",
    codeAddedLines: [[1, 6]],
    diagram: "modules-delete",
    diagramFocus: "client",
  },
  {
    id: "delete-ui",
    title: "Remove Drops the Module",
    kind: "demo",
    code: `const deleteModule = useModulesStore((state) => state.deleteModule);
...
const onRemoveModule = async (moduleId: string) => {
  await client.deleteModule(moduleId);
  deleteModule(moduleId);
};`,
    codeLanguage: "tsx",
    codeFile: "app/(kambaz)/courses/[cid]/modules/page.tsx",
    codeHighlightLines: [[3, 6]],
    diagram: "modules-delete",
    diagramFocus: "ui",
  },
  {
    id: "delete-result",
    title: "Deleted module leaves the list",
    kind: "demo",
    bullets: [
      "The shorter list is what remains after that module document was removed.",
    ],
    diagram: "modules-delete-result",
  },
  sectionSlide("section-updating", "Updating Modules"),
  {
    id: "update-path",
    title: "Updating a module",
    kind: "demo",
    bullets: [
      "Save sends `PUT /api/modules/:moduleId` with the fields the editor changed.",
      "`$set` writes those fields and leaves every field that was not sent as it was.",
    ],
    diagram: "modules-update",
  },
  {
    id: "update",
    title: "Modules DAO updates a module",
    kind: "demo",
    bullets: ["Export `updateModule` on the DAO"],
    code: `function updateModule(moduleId, moduleUpdates) {
  return model.updateOne({ _id: moduleId }, { $set: moduleUpdates });
}
return {
  findModulesForCourse, createModule,
  deleteModule, updateModule,
};`,
    codeLanguage: "ts",
    codeFile: "webdev-server/Kambaz/Modules/dao.ts",
    codeAddedLines: [[1, 3], 6],
    diagram: "modules-update",
    diagramFocus: "dao",
  },
  {
    id: "update-route",
    title: "`PUT` module route",
    kind: "demo",
    code: `const updateModule = async (req, res) => {
  const status = await dao.updateModule(
    req.params.moduleId,
    req.body,
  );
  res.send(status);
};
app.put("/api/modules/:moduleId", updateModule);`,
    codeLanguage: "ts",
    codeFile: "webdev-server/Kambaz/Modules/routes.ts",
    codeAddedLines: [[1, 8]],
    diagram: "modules-update",
    diagramFocus: "routes",
  },
  {
    id: "update-client",
    title: "Updating a Module from the Client",
    kind: "demo",
    code: `export const updateModule = async (
  module: { _id: string },
) => {
  const { data } = await axios.put(
    \`\${MODULES_API}/\${module._id}\`,
    module,
  );
  return data;
};`,
    codeLanguage: "ts",
    codeFile: "app/(kambaz)/courses/client.ts",
    codeAddedLines: [[1, 9]],
    diagram: "modules-update",
    diagramFocus: "client",
  },
  {
    id: "update-ui",
    title: "Save Writes the Module",
    kind: "demo",
    code: `const updateModule = useModulesStore((state) => state.updateModule);
...
const onUpdateModule = async (module) => {
  const saved = await client.updateModule(module);
  updateModule(saved);
};`,
    codeLanguage: "tsx",
    codeFile: "app/(kambaz)/courses/[cid]/modules/page.tsx",
    codeHighlightLines: [[3, 6]],
    diagram: "modules-update",
    diagramFocus: "ui",
  },
  {
    id: "update-result",
    title: "Saved name is on the row",
    kind: "demo",
    bullets: [
      "The row shows the saved name because `$set` wrote it on that module document.",
    ],
    diagram: "modules-update-result",
  },
  {
    id: "recap",
    title: "Modules 1:N recap",
    kind: "content",
    bullets: [
      "`modules` collection + `course` foreign key",
      "`find({ course })`, create with uuid, `deleteOne`, `$set`",
      "Add, rename, and delete. The row shows the saved name",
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
