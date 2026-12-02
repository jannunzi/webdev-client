/**
 * Predecessor source for the Kambaz Embedded Modules deck.
 *
 * Each entry is the file as students already have it when they start this
 * alternate path:
 * - Chapter 5 (the ch6-starter tag) when the file existed then
 * - the earlier Chapter 6 form (Courses DB / Enrollments, pre-embed) for
 *   mongoose files that Chapter 5 did not have
 *
 * The highlight test seeds this map before walking the deck, then uses
 * `addedLinesAgainstBaseline` so green marks are exactly the lines that
 * changed from that predecessor (plus earlier snippets in this deck).
 */
export const EMBEDDED_MODULES_PREDECESSORS: Record<string, string> = {
  "webdev-server/Kambaz/Courses/schema.ts": `import mongoose from "mongoose";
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
export default courseSchema;
`,

  "webdev-server/Kambaz/Courses/dao.ts": `function findAllCourses() {
  return model.find();
}
`,

  "webdev-server/Kambaz/Enrollments/dao.ts": `async function findCoursesForUser(userId) {
  const enrollments = await model
    .find({ user: userId })
    .populate("course");
  return enrollments.map((enrollment) => enrollment.course);
}
`,

  "webdev-server/Kambaz/Modules/dao.ts": `import { v4 as uuidv4 } from "uuid";
export default function ModulesDao(db) {
  function findModulesForCourse(courseId) {
    const { modules } = db;
    return modules.filter((module) => module.course === courseId);
  }
  function createModule(module) {
    const newModule = { ...module, _id: uuidv4() };
    db.modules = [...db.modules, newModule];
    return newModule;
  }
  function deleteModule(moduleId) {
    const { modules } = db;
    db.modules = modules.filter((module) => module._id !== moduleId);
  }
  function updateModule(moduleId, moduleUpdates) {
    const { modules } = db;
    const module = modules.find((module) => module._id === moduleId);
    Object.assign(module, moduleUpdates);
    return module;
  }
  return { findModulesForCourse, createModule, deleteModule, updateModule };
}
`,

  "webdev-server/Kambaz/Modules/routes.ts": `import ModulesDao from "./dao";
export default function ModuleRoutes(app, db) {
  const dao = ModulesDao(db);
  const findModulesForCourse = (req, res) => {
    const { courseId } = req.params;
    res.json(dao.findModulesForCourse(courseId));
  };
  const createModuleForCourse = (req, res) => {
    const { courseId } = req.params;
    const module = { ...req.body, course: courseId };
    const newModule = dao.createModule(module);
    res.json(newModule);
  };
  const deleteModule = (req, res) => {
    const { moduleId } = req.params;
    dao.deleteModule(moduleId);
    res.sendStatus(200);
  };
  const updateModule = (req, res) => {
    const { moduleId } = req.params;
    const status = dao.updateModule(moduleId, req.body);
    res.json(status);
  };
  app.get("/api/courses/:courseId/modules", findModulesForCourse);
  app.post("/api/courses/:courseId/modules", createModuleForCourse);
  app.delete("/api/modules/:moduleId", deleteModule);
  app.put("/api/modules/:moduleId", updateModule);
}
`,

  "webdev-server/index.ts": `import ModuleRoutes from "./Kambaz/Modules/routes";
ModuleRoutes(app, db);
`,

  "app/(kambaz)/courses/client.ts": `import axios from "axios";
const axiosWithCredentials = axios.create({ withCredentials: true });
const HTTP_SERVER = process.env.NEXT_PUBLIC_HTTP_SERVER;
const COURSES_API = \`${"${HTTP_SERVER}"}/api/courses\`;
const USERS_API = \`${"${HTTP_SERVER}"}/api/users\`;
const MODULES_API = \`${"${HTTP_SERVER}"}/api/modules\`;
const ASSIGNMENTS_API = \`${"${HTTP_SERVER}"}/api/assignments\`;
export const findModulesForCourse = async (courseId: string) => {
  const response = await axios.get(\`${"${COURSES_API}"}/${"${courseId}"}/modules\`);
  return response.data;
};
export const createModuleForCourse = async (courseId: string, module: unknown) => {
  const response = await axios.post(\`${"${COURSES_API}"}/${"${courseId}"}/modules\`, module);
  return response.data;
};
export const deleteModule = async (moduleId: string) => {
  const response = await axios.delete(\`${"${MODULES_API}"}/${"${moduleId}"}\`);
  return response.data;
};
export const updateModule = async (module: { _id: string }) => {
  const { data } = await axios.put(\`${"${MODULES_API}"}/${"${module._id}"}\`, module);
  return data;
};
`,

  "app/(kambaz)/store/modulesStore.ts": `export type CourseModule = {
  _id: string;
  name: string;
  description: string;
  course: string;
  lessons?: Lesson[];
  editing?: boolean;
};
`,

  "app/(kambaz)/courses/[cid]/modules/page.tsx": `const setModules = useModulesStore((state) => state.setModules);
const load = async () => {
  setModules(await client.findModulesForCourse(courseId));
};
useEffect(() => {
  load();
}, [courseId]);
...
<ul id="wd-modules" className="m-0 list-none p-0">
  {modules
    .filter((module) => module.course === cid)
    .map((module) => (
      <Module key={module._id} module={module} />
    ))}
</ul>
`,

  "app/(kambaz)/courses/[cid]/modules/ModuleControlButtons.tsx": `import { FaCheckCircle, FaPencilAlt, FaTrash } from "react-icons/fa";
import { BsPlus } from "react-icons/bs";
import { IoEllipsisVertical } from "react-icons/io5";
import { useModulesStore } from "../../../store/modulesStore";
import * as client from "../../client";

export default function ModuleControlButtons({
  moduleId,
}: {
  moduleId: string;
}) {
  const deleteModule = useModulesStore((state) => state.deleteModule);
  const editModule = useModulesStore((state) => state.editModule);
  const onRemoveModule = async (moduleId: string) => {
    await client.deleteModule(moduleId);
    deleteModule(moduleId);
  };
`,

  "app/(kambaz)/courses/[cid]/modules/Module.tsx": `import ModuleControlButtons from "./ModuleControlButtons";
import Lesson from "./Lesson";
import { useModulesStore, type CourseModule } from "../../../store/modulesStore";
import * as client from "../../client";

export default function Module({ module }: { module: CourseModule }) {
  const updateModule = useModulesStore((state) => state.updateModule);
  const onUpdateModule = async (module: CourseModule) => {
    const saved = await client.updateModule(module);
    updateModule(saved);
  };
`,
};
