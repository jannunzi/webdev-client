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
    bullets: ["Chapter 7 · Suggesting Lessons with Grok", headline],
  };
}

export const GROK_LESSON_SUGGESTIONS_SLIDES: LectureSlide[] = [
  {
    id: "title",
    title: "WEB DEV",
    kind: "title",
    cover: {
      color: COVER_NEUTRAL,
      icon: "code",
      headline: "Suggesting Lessons with Grok",
    },
    bullets: [
      "Chapter 7 · Suggesting Lessons with Grok",
      "Grok drafts the lessons inside a module",
    ],
  },
  {
    id: "purpose",
    title: "Filling a module with lessons",
    kind: "content",
    bullets: [
      "A new module starts with no lessons, and writing each lesson by hand is slow.",
      "This chapter adds a button on each module that asks Grok for all of that module's lessons at once.",
      "It also adds a sparkle at the end of each lesson that asks Grok for one lesson that fits between that lesson and the next one.",
      "Suggested lessons live only in the browser until the instructor clicks Save Lessons, which writes that module's lessons to MongoDB.",
    ],
  },
  sectionSlide("section-generate-lessons", "Generating All Lessons"),
  {
    id: "generate-context",
    title: "Giving Grok the course and module",
    kind: "content",
    bullets: [
      "Clicking the lessons button on `Nozzle Design` in course `RS101` sends that module to the server.",
      "The prompt includes the course `name` and `description` and the module `name` and `description`, so the lessons stay inside the module's topic.",
      "Structured output must be a JSON object, so Grok answers with an object whose `lessons` field is the array of lessons.",
      "The suggested lessons replace the lessons the module showed before.",
    ],
  },
  {
    id: "generate-schema",
    title: "Describing lessons with Zod",
    kind: "demo",
    bullets: [
      "In `xai/client.js`, add `NewLessonSchema` for one lesson and `LessonsSchema` for the object that holds the array.",
    ],
    code: `import { zodResponseFormat } from "openai/helpers/zod";
import { z } from "zod";
...
const NewLessonSchema = z.object({
  name: z.string().describe("Title of the lesson"),
  description: z.string().describe("Description of the lesson"),
});
const LessonsSchema = z.object({
  lessons: z.array(NewLessonSchema),
});`,
    codeLanguage: "javascript",
    codeFile: "webdev-server/xai/client.js",
    codeAddedLines: [[4, 10]],
  },
  {
    id: "generate-prompt",
    title: "Asking Grok for a module's lessons",
    kind: "demo",
    bullets: [
      "In `xai/client.js`, add `suggestLessonsForModule`, which returns the `lessons` array from Grok's parsed answer.",
    ],
    code: `export const suggestLessonsForModule = async (course, module) => {
  const prompt = \`The course "\${course.name}" covers: \${course.description}
The module "\${module.name}" covers: \${module.description}
Suggest the lessons of this module, in the order students should take them.\`;
  const completion = await client.chat.completions.parse({
    model: "grok-4.7",
    messages: [
      { role: "system", content: "You are a faculty developing a course." },
      { role: "user", content: prompt },
    ],
    response_format: zodResponseFormat(LessonsSchema, "lessons"),
  });
  return completion.choices[0].message.parsed.lessons;
};`,
    codeLanguage: "javascript",
    codeFile: "webdev-server/xai/client.js",
  },
  {
    id: "generate-route",
    title: "Route that suggests a module's lessons",
    kind: "demo",
    bullets: [
      "In `xai/routes.js`, import `suggestLessonsForModule` and add the `POST` route. The body carries the `module`.",
    ],
    code: `import {
  suggestCourseDescription, suggestCourseStructure, suggestModuleAfter,
  suggestLessonsForModule,
} from "./client.js";
...
  const postLessonsForModule = async (req, res) => {
    const { cid } = req.params;
    const { module } = req.body;
    const course = await courseDao.findCourseById(cid);
    const lessons = await suggestLessonsForModule(course, module);
    res.json(lessons);
  };
  app.post("/api/xai/course/:cid/lessons", postLessonsForModule);`,
    codeLanguage: "javascript",
    codeFile: "webdev-server/xai/routes.js",
    codeAddedLines: [3, [6, 13]],
  },
  {
    id: "generate-client",
    title: "Requesting lessons from the browser",
    kind: "demo",
    bullets: [
      "In `xAI/client.ts`, add `suggestLessonsForModule`, which posts the module and returns Grok's lessons.",
    ],
    code: `import type { CourseModule } from "../store/modulesStore";
...
export const suggestLessonsForModule = async (
  courseId: string,
  module: CourseModule,
) => {
  const response = await axios.post(
    \`\${XAI_API}/course/\${courseId}/lessons\`,
    { module },
  );
  return response.data;
};`,
    codeLanguage: "ts",
    codeFile: "app/(kambaz)/xAI/client.ts",
    codeAddedLines: [[3, 12]],
  },
  {
    id: "generate-store",
    title: "Declaring `setLessons`",
    kind: "demo",
    bullets: [
      "In `store/modulesStore.ts`, declare `setLessons`, which takes a module's id and Grok's lessons.",
    ],
    code: `type ModulesStore = {
  ...
  setLessons: (
    moduleId: string,
    lessons: { name: string; description: string }[],
  ) => void;
};`,
    codeLanguage: "ts",
    codeFile: "app/(kambaz)/store/modulesStore.ts",
    codeAddedLines: [[3, 6]],
  },
  {
    id: "generate-store-impl",
    title: "Store replaces a module's lessons",
    kind: "demo",
    bullets: [
      "Implement `setLessons`. Each suggested lesson gets an `_id` from `crypto.randomUUID()` and the module's id.",
    ],
    code: `export const useModulesStore = create<ModulesStore>((set) => ({
  ...
  setLessons: (moduleId, lessons) =>
    set((state) => ({
      modules: state.modules.map((m) =>
        m._id === moduleId
          ? { ...m, lessons: lessons.map((lesson) => ({
              ...lesson, _id: crypto.randomUUID(), module: moduleId,
            })) }
          : m,
      ),
    })),
}));`,
    codeLanguage: "ts",
    codeFile: "app/(kambaz)/store/modulesStore.ts",
    codeAddedLines: [[3, 12]],
  },
  {
    id: "generate-handler",
    title: "Generating lessons from a module row",
    kind: "demo",
    bullets: [
      "In `ModuleControlButtons.tsx`, add `onGenerateLessons`, which sends this module to Grok and passes the answer to `setLessons`.",
    ],
    code: `  const setLessons = useModulesStore((state) => state.setLessons);
  const [generating, setGenerating] = useState(false);
  const onGenerateLessons = async () => {
    setGenerating(true);
    const module = modules.find((m) => m._id === moduleId);
    const lessons = await xAIClient.suggestLessonsForModule(String(cid), module);
    setLessons(moduleId, lessons);
    setGenerating(false);
  };`,
    codeLanguage: "tsx",
    codeFile: "app/(kambaz)/courses/[cid]/modules/ModuleControlButtons.tsx",
  },
  {
    id: "generate-button",
    title: "Lessons button after the sparkle",
    kind: "demo",
    bullets: [
      "Import `BsListStars` and add the lessons button after the sparkle. It spins while Grok answers.",
    ],
    code: `import { BsListStars, BsPlus } from "react-icons/bs";
...
      <button type="button" title="Add module after" className="text-sky-500"
        onClick={onAddModuleAfter} disabled={suggesting}>
        {suggesting ? <ImSpinner3 className="animate-spin" /> : <PiStarFourFill />}
      </button>
      <button type="button" title="Generate lessons" className="text-sky-500"
        onClick={onGenerateLessons} disabled={generating}>
        {generating ? <ImSpinner3 className="animate-spin" /> : <BsListStars />}
      </button>`,
    codeLanguage: "tsx",
    codeFile: "app/(kambaz)/courses/[cid]/modules/ModuleControlButtons.tsx",
    codeAddedLines: [1, [7, 10]],
  },
  {
    id: "generate-demo",
    title: "Generating All Lessons",
    kind: "demo",
    bullets: [
      "Click the lessons button on a module to replace its lessons with the lessons Grok suggests.",
    ],
    embed: "grok-generate-lessons",
  },
  sectionSlide("section-add-lesson", "Adding a Lesson After"),
  {
    id: "lesson-context",
    title: "Giving Grok the surrounding lessons",
    kind: "content",
    bullets: [
      "Clicking the sparkle at the end of `Nozzle Types` sends that lesson as `previous` and the lesson after it, `Nozzle Performance`, as `next`.",
      "The prompt also includes the course and the module, so the new lesson stays inside the module's topic.",
      "On the last lesson of a module there is no `next`, so the prompt says the new lesson ends the module. That is how a lesson is added at the end.",
    ],
  },
  {
    id: "lesson-prompt",
    title: "Writing the next-lesson prompt",
    kind: "demo",
    bullets: [
      "In `xai/client.js`, start `suggestLessonAfter`. `nextLesson` describes the next lesson, or says the new lesson is the last one.",
    ],
    code: `export const suggestLessonAfter = async (course, module, previous, next) => {
  const nextLesson = next
    ? \`The next lesson is "\${next.name}": \${next.description}\`
    : "The new lesson is the last lesson of the module.";
  const prompt = \`The course "\${course.name}" covers: \${course.description}
The module "\${module.name}" covers: \${module.description}
The previous lesson is "\${previous.name}": \${previous.description}
\${nextLesson}
Suggest one new lesson that builds on the previous lesson and leads into the next one.\`;`,
    codeLanguage: "javascript",
    codeFile: "webdev-server/xai/client.js",
  },
  {
    id: "lesson-parse",
    title: "Parsing Grok's suggested lesson",
    kind: "demo",
    bullets: [
      "In `suggestLessonAfter`, send the prompt and parse one lesson with `NewLessonSchema`.",
    ],
    code: `  const completion = await client.chat.completions.parse({
    model: "grok-4.7",
    messages: [
      { role: "system", content: "You are a faculty developing a course." },
      { role: "user", content: prompt },
    ],
    response_format: zodResponseFormat(NewLessonSchema, "lesson"),
  });
  return completion.choices[0].message.parsed;
};`,
    codeLanguage: "javascript",
    codeFile: "webdev-server/xai/client.js",
    codeStartLine: 10,
  },
  {
    id: "lesson-route",
    title: "Route that suggests the next lesson",
    kind: "demo",
    bullets: [
      "In `xai/routes.js`, import `suggestLessonAfter` and add the `POST` route. The body carries `module`, `previous` and `next`.",
    ],
    code: `import {
  suggestCourseDescription, suggestCourseStructure, suggestModuleAfter,
  suggestLessonsForModule, suggestLessonAfter,
} from "./client.js";
...
  const postLessonAfter = async (req, res) => {
    const { cid } = req.params;
    const { module, previous, next } = req.body;
    const course = await courseDao.findCourseById(cid);
    const lesson = await suggestLessonAfter(course, module, previous, next);
    res.json(lesson);
  };
  app.post("/api/xai/course/:cid/lesson", postLessonAfter);`,
    codeLanguage: "javascript",
    codeFile: "webdev-server/xai/routes.js",
    codeAddedLines: [3, [6, 13]],
  },
  {
    id: "lesson-client",
    title: "Requesting a lesson from the browser",
    kind: "demo",
    bullets: [
      "In `xAI/client.ts`, import the `Lesson` type and add `suggestLessonAfter`. `next` is optional for the last lesson.",
    ],
    code: `import type { CourseModule, Lesson } from "../store/modulesStore";
...
export const suggestLessonAfter = async (
  courseId: string,
  module: CourseModule,
  previous: Lesson,
  next?: Lesson,
) => {
  const response = await axios.post(
    \`\${XAI_API}/course/\${courseId}/lesson\`,
    { module, previous, next },
  );
  return response.data;
};`,
    codeLanguage: "ts",
    codeFile: "app/(kambaz)/xAI/client.ts",
    codeAddedLines: [1, [3, 14]],
  },
  {
    id: "lesson-store",
    title: "Declaring `insertLessonAfter`",
    kind: "demo",
    bullets: [
      "In `store/modulesStore.ts`, declare `insertLessonAfter`, which takes the module's id, the clicked lesson's id and Grok's lesson.",
    ],
    code: `type ModulesStore = {
  ...
  insertLessonAfter: (
    moduleId: string,
    lessonId: string,
    lesson: { name: string; description: string },
  ) => void;
};`,
    codeLanguage: "ts",
    codeFile: "app/(kambaz)/store/modulesStore.ts",
    codeAddedLines: [[3, 7]],
  },
  {
    id: "lesson-store-impl",
    title: "Store inserts a lesson after another",
    kind: "demo",
    bullets: [
      "Implement `insertLessonAfter` with `findIndex` and `splice` on a copy of the module's `lessons`.",
    ],
    code: `export const useModulesStore = create<ModulesStore>((set) => ({
  ...
  insertLessonAfter: (moduleId, lessonId, lesson) =>
    set((state) => ({
      modules: state.modules.map((m) => {
        if (m._id !== moduleId) return m;
        const lessons = [...(m.lessons || [])];
        const index = lessons.findIndex((l) => l._id === lessonId);
        lessons.splice(index + 1, 0, {
          ...lesson, _id: crypto.randomUUID(), module: moduleId,
        });
        return { ...m, lessons };
      }),
    })),
}));`,
    codeLanguage: "ts",
    codeFile: "app/(kambaz)/store/modulesStore.ts",
    codeAddedLines: [[3, 14]],
  },
  {
    id: "lesson-extra",
    title: "Lesson accepts extra buttons",
    kind: "demo",
    bullets: [
      "In `Lesson.tsx`, add an optional `extra` property for buttons that belong at the end of the row.",
    ],
    code: `import type { ReactNode } from "react";
import { FaCheckCircle } from "react-icons/fa";

export default function Lesson({
  title,
  extra,
  children,
}: {
  title: string;
  extra?: ReactNode;
  children?: ReactNode;
}) {`,
    codeLanguage: "tsx",
    codeFile: "app/(kambaz)/courses/[cid]/modules/Lesson.tsx",
    codeAddedLines: [6, 10],
  },
  {
    id: "lesson-extra-row",
    title: "Extra buttons at the end of a lesson",
    kind: "demo",
    bullets: [
      "Render `extra` at the end of the row, before the check mark.",
    ],
    code: `  return (
    <li className="wd-lesson border-l-[3px] border-green-600 p-3 pl-1">
      <div className="flex items-center justify-between">
        <span className="wd-title">{title}</span>
        <span className="flex items-center gap-2">
          {extra}
            <FaCheckCircle className="text-green-600" />
        </span>
      </div>
      <ul className="wd-content mt-2 list-disc pl-6">{children}</ul>
    </li>
  );
}`,
    codeLanguage: "tsx",
    codeFile: "app/(kambaz)/courses/[cid]/modules/Lesson.tsx",
    codeStartLine: 12,
    codeAddedLines: [[5, 6], 8],
  },
  {
    id: "lesson-state",
    title: "Button state for suggesting a lesson",
    kind: "demo",
    bullets: [
      "In a new `LessonControlButtons.tsx` component, read the course id, `insertLessonAfter` and a `suggesting` flag as shown below.",
    ],
    code: `"use client";
import { useState } from "react";
import { useParams } from "next/navigation";
import { ImSpinner3 } from "react-icons/im";
import { PiStarFourFill } from "react-icons/pi";
import * as xAIClient from "../../../xAI/client";
import { useModulesStore, type CourseModule } from "../../../store/modulesStore";

export default function LessonControlButtons({
  module, lessonId,
}: { module: CourseModule; lessonId: string }) {
  const { cid } = useParams();
  const insertLessonAfter = useModulesStore((state) => state.insertLessonAfter);
  const [suggesting, setSuggesting] = useState(false);`,
    codeLanguage: "tsx",
    codeFile: "app/(kambaz)/courses/[cid]/modules/LessonControlButtons.tsx",
  },
  {
    id: "lesson-handler",
    title: "Suggesting the lesson after a row",
    kind: "demo",
    bullets: [
      "Add `onAddLessonAfter`, which sends the module, this lesson and the lesson after it, then inserts Grok's lesson.",
    ],
    code: `  const onAddLessonAfter = async () => {
    setSuggesting(true);
    const lessons = module.lessons || [];
    const index = lessons.findIndex((l) => l._id === lessonId);
    const lesson = await xAIClient.suggestLessonAfter(
      String(cid), module, lessons[index], lessons[index + 1],
    );
    insertLessonAfter(module._id, lessonId, lesson);
    setSuggesting(false);
  };`,
    codeLanguage: "tsx",
    codeFile: "app/(kambaz)/courses/[cid]/modules/LessonControlButtons.tsx",
    codeStartLine: 15,
  },
  {
    id: "lesson-button",
    title: "Sparkle button at the end of a lesson",
    kind: "demo",
    bullets: [
      "Return the sparkle button. It spins and is disabled while Grok answers.",
    ],
    code: `  return (
    <button type="button" title="Add lesson after" className="text-sky-500"
      onClick={onAddLessonAfter} disabled={suggesting}>
      {suggesting ? <ImSpinner3 className="animate-spin" /> : <PiStarFourFill />}
    </button>
  );
}`,
    codeLanguage: "tsx",
    codeFile: "app/(kambaz)/courses/[cid]/modules/LessonControlButtons.tsx",
    codeStartLine: 25,
  },
  {
    id: "lesson-module",
    title: "Each lesson gets its sparkle",
    kind: "demo",
    bullets: [
      "In `Module.tsx`, import `LessonControlButtons` and pass it to each `Lesson` as `extra`.",
    ],
    code: `import ModuleControlButtons from "./ModuleControlButtons";
import Lesson from "./Lesson";
import LessonControlButtons from "./LessonControlButtons";
...
      <ul className="wd-lessons m-0 list-none p-0">
        {module.lessons?.map((lesson) => (
          <Lesson key={lesson._id} title={lesson.name}
            extra={<LessonControlButtons module={module} lessonId={lesson._id} />} />
        ))}
      </ul>`,
    codeLanguage: "tsx",
    codeFile: "app/(kambaz)/courses/[cid]/modules/Module.tsx",
    codeAddedLines: [3, [7, 8]],
  },
  {
    id: "lesson-demo",
    title: "Adding a Lesson After",
    kind: "demo",
    bullets: [
      "Click the sparkle at the end of a lesson to insert a suggested lesson after it. The last sparkle adds a lesson at the end.",
    ],
    embed: "grok-lesson-after",
  },
  sectionSlide("section-save-lessons", "Saving Lessons"),
  {
    id: "save-intro",
    title: "Saving one module's lessons",
    kind: "content",
    bullets: [
      "Suggested lessons exist only in the store, so reloading the page loses them until they are saved.",
      "Save Lessons sends one module's `lessons` array with `PUT /api/courses/:courseId/modules/:moduleId/lessons`.",
      "The DAO loads the course, finds the module with `course.modules.id(moduleId)`, sets its `lessons`, and calls `save`.",
    ],
  },
  {
    id: "save-dao",
    title: "Modules DAO saves a module's lessons",
    kind: "demo",
    bullets: [
      "In `Modules/dao.ts`, add `saveLessons` and return it with the other functions.",
    ],
    code: `async function saveLessons(courseId, moduleId, lessons) {
  const course = await CourseModel.findById(courseId);
  const module = course.modules.id(moduleId);
  module.lessons = lessons;
  await course.save();
  return module;
}
return {
  findModulesForCourse, createModule, deleteModule,
  updateModule, saveModules, saveLessons,
};`,
    codeLanguage: "ts",
    codeFile: "webdev-server/Kambaz/Modules/dao.ts",
    codeAddedLines: [[1, 7], 10],
  },
  {
    id: "save-route",
    title: "Route that saves a module's lessons",
    kind: "demo",
    bullets: [
      "In `Modules/routes.ts`, add the `PUT` route shown below. The request body is the `lessons` array.",
    ],
    code: `const saveLessons = async (req, res) => {
  const { courseId, moduleId } = req.params;
  const module = await dao.saveLessons(courseId, moduleId, req.body);
  res.json(module);
};
app.put("/api/courses/:courseId/modules/:moduleId/lessons", saveLessons);`,
    codeLanguage: "ts",
    codeFile: "webdev-server/Kambaz/Modules/routes.ts",
  },
  {
    id: "save-client",
    title: "Sending a module's lessons to the server",
    kind: "demo",
    bullets: [
      "In `courses/client.ts`, import the `Lesson` type and add `saveLessons`.",
    ],
    code: `import type { CourseModule, Lesson } from "../store/modulesStore";
...
export const saveLessons = async (
  courseId: string,
  moduleId: string,
  lessons: Lesson[],
) => {
  const { data } = await axios.put(
    \`\${COURSES_API}/\${courseId}/modules/\${moduleId}/lessons\`,
    lessons,
  );
  return data;
};`,
    codeLanguage: "ts",
    codeFile: "app/(kambaz)/courses/client.ts",
    codeAddedLines: [1, [3, 13]],
  },
  {
    id: "save-handler",
    title: "Saving lessons from a module",
    kind: "demo",
    bullets: [
      "In `Module.tsx`, add `onSaveLessons`, which sends this module's `lessons` to `client.saveLessons`.",
    ],
    code: `import { useState } from "react";
import { ImSpinner3 } from "react-icons/im";
...
  const { cid } = useParams();
  const [saving, setSaving] = useState(false);
  const onSaveLessons = async () => {
    setSaving(true);
    await client.saveLessons(String(cid), module._id, module.lessons || []);
    setSaving(false);
  };`,
    codeLanguage: "tsx",
    codeFile: "app/(kambaz)/courses/[cid]/modules/Module.tsx",
    codeAddedLines: [[1, 2], [5, 10]],
  },
  {
    id: "save-button",
    title: "Save Lessons button under a module",
    kind: "demo",
    bullets: [
      "Add the Save Lessons button after the lessons list. It spins while the request runs.",
    ],
    code: `      <ul className="wd-lessons m-0 list-none p-0">
        ...
      </ul>
      <button type="button" onClick={onSaveLessons}
        className="m-2 rounded bg-green-600 px-3 py-1.5 text-sm text-white">
        {saving && <ImSpinner3 className="me-2 inline animate-spin" />}
        Save Lessons
      </button>
    </li>`,
    codeLanguage: "tsx",
    codeFile: "app/(kambaz)/courses/[cid]/modules/Module.tsx",
    codeAddedLines: [[4, 8]],
  },
  {
    id: "save-demo",
    title: "Saving Lessons",
    kind: "demo",
    bullets: [
      "Generate or add lessons, then click Save Lessons to write that module's lessons into the course.",
    ],
    embed: "grok-save-lessons",
  },
  {
    id: "recap",
    title: "Suggesting lessons recap",
    kind: "content",
    bullets: [
      "`suggestLessonsForModule` parses `LessonsSchema` and returns every lesson of a module, and `setLessons` shows them.",
      "`suggestLessonAfter` sends the module and the lessons before and after, and `insertLessonAfter` places the answer.",
      "`LessonControlButtons` renders the sparkle at the end of each lesson through the new `extra` property of `Lesson`.",
      "Save Lessons puts one module's `lessons`, and `saveLessons` writes them with `modules.id()` and `save`.",
    ],
  },
];
