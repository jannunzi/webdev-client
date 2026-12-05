import { COVER_NEUTRAL } from "../cover-colors";
import type { LectureSlide } from "../types";

function sectionSlide(id: string, headline: string): LectureSlide {
  return {
    id,
    title: "WEB DEV",
    kind: "title",
    cover: {
      color: COVER_NEUTRAL,
      icon: "code",
      headline,
      balanceHeadline: true,
    },
    bullets: ["Chapter 7 · Suggesting Modules with Grok", headline],
  };
}

export const GROK_MODULE_SUGGESTIONS_SLIDES: LectureSlide[] = [
  {
    id: "title",
    title: "WEB DEV",
    kind: "title",
    cover: {
      color: COVER_NEUTRAL,
      icon: "code",
      headline: "Suggesting Modules with Grok",
    },
    bullets: [
      "Chapter 7 · Suggesting Modules with Grok",
      "Grok drafts a module between two modules",
    ],
  },
  {
    id: "purpose",
    title: "Growing a course one module at a time",
    kind: "content",
    bullets: [
      "Writing every module of a course by hand is slow, and a suggestion for the whole course at once often does not fit the modules an instructor already wrote.",
      "This chapter adds a sparkle button next to each module's pencil. Clicking it asks Grok for one new module and inserts it right after that module.",
      "Grok reads the course and the modules before and after the new one, so the suggestion builds on the module before it and leads into the module after it.",
      "Suggested modules live only in the browser until the instructor clicks Save, which writes the course's whole `modules` array to MongoDB.",
    ],
  },
  sectionSlide("section-add-module", "Adding a Module After"),
  {
    id: "add-context",
    title: "Giving Grok the surrounding modules",
    kind: "content",
    bullets: [
      "Clicking the sparkle on `Fuel and Combustion` in course `RS101` sends that module as `previous` and the module after it, `Nozzle Design`, as `next`.",
      "The prompt includes the course `name` and `description`, plus the `name` and `description` of `previous` and `next`, so Grok knows what comes before and after.",
      "Clicking the sparkle on the last module sends no `next` module. The prompt then says the new module ends the course, which is how a module is added at the end.",
      "Grok answers with only a `name` and a `description`. The new module starts with an empty `lessons` array.",
    ],
  },
  {
    id: "add-schema",
    title: "Describing a new module with Zod",
    kind: "demo",
    bullets: [
      "In `xai/client.js`, add `NewModuleSchema` below the course schemas as shown below.",
      "The schema has only the fields Grok should write. The browser creates the `_id` and the `lessons` array.",
    ],
    code: `import { zodResponseFormat } from "openai/helpers/zod";
import { z } from "zod";
...
const NewModuleSchema = z.object({
  name: z.string().describe("Title of the module"),
  description: z.string().describe("Description of the module"),
});`,
    codeLanguage: "javascript",
    codeFile: "webdev-server/xai/client.js",
    codeAddedLines: [[4, 7]],
  },
  {
    id: "add-prompt",
    title: "Writing the next-module prompt",
    kind: "demo",
    bullets: [
      "In `xai/client.js`, start `suggestModuleAfter`. `nextModule` describes the next module, or says the new module is the last one when `next` is missing.",
    ],
    code: `export const suggestModuleAfter = async (course, previous, next) => {
  const nextModule = next
    ? \`The next module is "\${next.name}": \${next.description}\`
    : "The new module is the last module of the course.";
  const prompt = \`The course "\${course.name}" covers: \${course.description}
The previous module is "\${previous.name}": \${previous.description}
\${nextModule}
Suggest one new module that builds on the previous module and leads into the next one.\`;`,
    codeLanguage: "javascript",
    codeFile: "webdev-server/xai/client.js",
  },
  {
    id: "add-parse",
    title: "Parsing Grok's suggested module",
    kind: "demo",
    bullets: [
      "In `suggestModuleAfter`, send the prompt and parse the answer with `NewModuleSchema`.",
    ],
    code: `  const completion = await client.chat.completions.parse({
    model: "grok-4.7",
    messages: [
      { role: "system", content: "You are a faculty developing a course." },
      { role: "user", content: prompt },
    ],
    response_format: zodResponseFormat(NewModuleSchema, "module"),
  });
  return completion.choices[0].message.parsed;
};`,
    codeLanguage: "javascript",
    codeFile: "webdev-server/xai/client.js",
    codeStartLine: 9,
  },
  {
    id: "add-route",
    title: "Route that suggests the next module",
    kind: "demo",
    bullets: [
      "In `xai/routes.js`, import `suggestModuleAfter` and add the `POST` route. `courseDao.findCourseById` loads the course, and the body carries `previous` and `next`.",
    ],
    code: `import {
  suggestCourseDescription, suggestCourseStructure, suggestModuleAfter,
} from "./client.js";
...
  const postModuleAfter = async (req, res) => {
    const { cid } = req.params;
    const { previous, next } = req.body;
    const course = await courseDao.findCourseById(cid);
    const module = await suggestModuleAfter(course, previous, next);
    res.json(module);
  };
  app.post("/api/xai/course/:cid/module", postModuleAfter);`,
    codeLanguage: "javascript",
    codeFile: "webdev-server/xai/routes.js",
    codeAddedLines: [[1, 3], [5, 12]],
  },
  {
    id: "add-client",
    title: "Requesting a module from the browser",
    kind: "demo",
    bullets: [
      "In `xAI/client.ts`, add `suggestModuleAfter`. `next` is optional, marked with `?`, because the last module has no module after it.",
    ],
    code: `import type { CourseModule } from "../store/modulesStore";
...
export const suggestModuleAfter = async (
  courseId: string,
  previous: CourseModule,
  next?: CourseModule,
) => {
  const response = await axios.post(
    \`\${XAI_API}/course/\${courseId}/module\`,
    { previous, next },
  );
  return response.data;
};`,
    codeLanguage: "ts",
    codeFile: "app/(kambaz)/xAI/client.ts",
    codeAddedLines: [1, [3, 13]],
  },
  {
    id: "add-store-intro",
    title: "Inserting a module into the list",
    kind: "content",
    bullets: [
      "In `store/modulesStore.ts`, declare `insertModuleAfter` in the store type, then implement it as shown on the next two slides.",
      "`findIndex` returns the position of the first array element that passes a test, such as the module whose `_id` is `moduleId`.",
      "`splice(index + 1, 0, newModule)` changes an array in place: at position `index + 1` it removes `0` elements and inserts `newModule`.",
      "The store calls `splice` on a copy, `[...state.modules]`, so React sees a new array. `crypto.randomUUID()` gives the new module an `_id`.",
    ],
  },
  {
    id: "add-store",
    title: "Declaring `insertModuleAfter`",
    kind: "demo",
    code: `type ModulesStore = {
  ...
  insertModuleAfter: (
    moduleId: string,
    module: { name: string; description: string },
  ) => void;
};`,
    codeLanguage: "ts",
    codeFile: "app/(kambaz)/store/modulesStore.ts",
    codeAddedLines: [[3, 6]],
  },
  {
    id: "add-store-impl",
    title: "Store inserts a module after another",
    kind: "demo",
    bullets: [
      "In `useModulesStore`, implement `insertModuleAfter` as shown below.",
    ],
    code: `export const useModulesStore = create<ModulesStore>((set) => ({
  ...
  insertModuleAfter: (moduleId, module) =>
    set((state) => {
      const index = state.modules.findIndex((m) => m._id === moduleId);
      const modules = [...state.modules];
      modules.splice(index + 1, 0, {
        ...module, _id: crypto.randomUUID(), lessons: [],
      });
      return { modules };
    }),
}));`,
    codeLanguage: "ts",
    codeFile: "app/(kambaz)/store/modulesStore.ts",
    codeAddedLines: [[3, 11]],
  },
  {
    id: "add-state",
    title: "Button state for suggesting a module",
    kind: "demo",
    bullets: [
      "In `ModuleControlButtons.tsx`, add the imports, read `modules` and `insertModuleAfter` from the store, and add a `suggesting` flag.",
    ],
    code: `import { useState } from "react";
import { useParams } from "next/navigation";
import { ImSpinner3 } from "react-icons/im";
import { PiStarFourFill } from "react-icons/pi";
import * as xAIClient from "../../../xAI/client";
...
export default function ModuleControlButtons({ moduleId }: { moduleId: string }) {
  const { cid } = useParams();
  const modules = useModulesStore((state) => state.modules);
  const insertModuleAfter = useModulesStore((state) => state.insertModuleAfter);
  const [suggesting, setSuggesting] = useState(false);`,
    codeLanguage: "tsx",
    codeFile: "app/(kambaz)/courses/[cid]/modules/ModuleControlButtons.tsx",
    codeAddedLines: [1, [3, 5], [9, 11]],
  },
  {
    id: "add-handler",
    title: "Suggesting the module after a row",
    kind: "demo",
    bullets: [
      "Add `onAddModuleAfter`. On the last module `modules[index + 1]` is `undefined`, so Grok writes a module for the end of the course.",
    ],
    code: `  const onAddModuleAfter = async () => {
    setSuggesting(true);
    const index = modules.findIndex((m) => m._id === moduleId);
    const module = await xAIClient.suggestModuleAfter(
      String(cid), modules[index], modules[index + 1],
    );
    insertModuleAfter(moduleId, module);
    setSuggesting(false);
  };`,
    codeLanguage: "tsx",
    codeFile: "app/(kambaz)/courses/[cid]/modules/ModuleControlButtons.tsx",
  },
  {
    id: "add-button",
    title: "Sparkle button next to the pencil",
    kind: "demo",
    bullets: [
      "Add the sparkle button right after the pencil. While Grok answers, it shows a spinning `ImSpinner3` and is disabled.",
    ],
    code: `  return (
    <div className="flex items-center gap-2">
      <FaPencilAlt title="Edit module" className="cursor-pointer text-blue-600"
        onClick={() => editModule(moduleId)} />
      <button type="button" title="Add module after" className="text-sky-500"
        onClick={onAddModuleAfter} disabled={suggesting}>
        {suggesting ? <ImSpinner3 className="animate-spin" /> : <PiStarFourFill />}
      </button>
      <FaTrash title="Delete module" className="cursor-pointer text-red-600"
        onClick={() => onRemoveModule(moduleId)} />
      ...`,
    codeLanguage: "tsx",
    codeFile: "app/(kambaz)/courses/[cid]/modules/ModuleControlButtons.tsx",
    codeAddedLines: [[5, 8]],
  },
  {
    id: "add-demo",
    title: "Adding a Module After",
    kind: "demo",
    bullets: [
      "Click a sparkle to insert a suggested module after that module, or click the last sparkle to add a module at the end.",
    ],
    embed: "grok-module-after",
  },
  sectionSlide("section-save-modules", "Saving Modules"),
  {
    id: "save-intro",
    title: "Saving the whole modules list",
    kind: "content",
    bullets: [
      "Suggested modules exist only in the store, so reloading the page loses them until they are saved.",
      "Save sends the course's whole `modules` array with `PUT /api/courses/:courseId/modules`, in the order the page shows it.",
      "The DAO replaces the course's `modules` field with `$set`, so inserted modules, their order and renamed modules are written in one update.",
      "Fields that are not in the module schema, such as `editing`, are not saved.",
    ],
  },
  {
    id: "save-dao",
    title: "Modules DAO saves a course's modules",
    kind: "demo",
    bullets: [
      "In `Modules/dao.ts`, add `saveModules`, which sets the `modules` array of the course whose `_id` is `courseId`.",
    ],
    code: `function saveModules(courseId, modules) {
  return CourseModel.updateOne(
    { _id: courseId },
    { $set: { modules } },
  );
}
return {
  findModulesForCourse, createModule,
  deleteModule, updateModule, saveModules,
};`,
    codeLanguage: "ts",
    codeFile: "webdev-server/Kambaz/Modules/dao.ts",
    codeAddedLines: [[1, 6], 9],
  },
  {
    id: "save-route",
    title: "Route that saves a course's modules",
    kind: "demo",
    bullets: [
      "In `Modules/routes.ts`, add the `PUT` route shown below. The request body is the `modules` array.",
    ],
    code: `const saveModules = async (req, res) => {
  const { courseId } = req.params;
  const status = await dao.saveModules(courseId, req.body);
  res.send(status);
};
app.put("/api/courses/:courseId/modules", saveModules);`,
    codeLanguage: "ts",
    codeFile: "webdev-server/Kambaz/Modules/routes.ts",
  },
  {
    id: "save-client",
    title: "Sending the modules list to the server",
    kind: "demo",
    bullets: [
      "In `courses/client.ts`, add `saveModules`, which puts the course's `modules` array.",
    ],
    code: `import type { CourseModule } from "../store/modulesStore";
...
export const saveModules = async (courseId: string, modules: CourseModule[]) => {
  const { data } = await axios.put(\`\${COURSES_API}/\${courseId}/modules\`, modules);
  return data;
};`,
    codeLanguage: "ts",
    codeFile: "app/(kambaz)/courses/client.ts",
    codeAddedLines: [[3, 6]],
  },
  {
    id: "save-handler",
    title: "Saving modules from the toolbar",
    kind: "demo",
    bullets: [
      "In `ModulesControls.tsx`, add `onSaveModules`, which sends the store's `modules` to `client.saveModules`.",
    ],
    code: `import { useState } from "react";
import { useParams } from "next/navigation";
import { ImSpinner3 } from "react-icons/im";
import * as client from "../../client";
import { useModulesStore } from "../../../store/modulesStore";
...
export default function ModulesControls() {
  const { cid } = useParams();
  const modules = useModulesStore((state) => state.modules);
  const [saving, setSaving] = useState(false);
  const onSaveModules = async () => {
    setSaving(true);
    await client.saveModules(String(cid), modules);
    setSaving(false);
  };`,
    codeLanguage: "tsx",
    codeFile: "app/(kambaz)/courses/[cid]/modules/ModulesControls.tsx",
    codeAddedLines: [[1, 5], [8, 15]],
  },
  {
    id: "save-button",
    title: "Save button in the toolbar",
    kind: "demo",
    bullets: [
      "In `ModulesControls.tsx`, add the Save button before `ModuleEditor`. It spins while the request runs.",
    ],
    code: `  return (
    <div id="wd-modules-controls" className="mb-3 flex flex-wrap items-center gap-2">
      ...
      <button type="button" id="wd-save-modules" onClick={onSaveModules}
        className="rounded bg-green-600 px-3 py-1.5 text-sm text-white">
        {saving && <ImSpinner3 className="me-2 inline animate-spin" />}
        Save
      </button>
      <ModuleEditor />
    </div>
  );
}`,
    codeLanguage: "tsx",
    codeFile: "app/(kambaz)/courses/[cid]/modules/ModulesControls.tsx",
    codeAddedLines: [[4, 8]],
  },
  {
    id: "save-demo",
    title: "Saving Modules",
    kind: "demo",
    bullets: [
      "Add a module with a sparkle, then click Save to write the list, including the new module, into the course.",
    ],
    embed: "grok-save-modules",
  },
  {
    id: "recap",
    title: "Suggesting modules recap",
    kind: "content",
    bullets: [
      "`suggestModuleAfter` sends the course plus the modules before and after to Grok and parses one module with `NewModuleSchema`.",
      "`POST /api/xai/course/:cid/module` loads the course and returns Grok's module to the browser.",
      "`insertModuleAfter` uses `findIndex` and `splice` to place the module right after the clicked one, or at the end.",
      "Save puts the whole `modules` array, and `saveModules` writes it into the course with `$set`.",
    ],
  },
  {
    id: "next-up",
    title: "Next: Suggesting Lessons with Grok",
    kind: "title",
    bullets: [
      "Generate every lesson of a module, then add one lesson after another",
    ],
  },
];
