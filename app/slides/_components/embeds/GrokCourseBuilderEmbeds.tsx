"use client";

import { useState, type ReactNode } from "react";
import { BsListStars } from "react-icons/bs";
import { FaCheckCircle, FaPencilAlt, FaTrash } from "react-icons/fa";
import { ImSpinner3 } from "react-icons/im";
import { PiStarFourFill } from "react-icons/pi";
import LectureDemoFrame from "./LectureDemoFrame";

/**
 * Slides-only demos for the Grok module and lesson suggestion decks.
 * The insert, replace and save logic mirrors the slide code (findIndex +
 * splice on a copy). Grok's answers are canned so the demo works offline and
 * never calls the xAI API from kambaz.dev.
 */

type DemoLesson = { _id: string; name: string };
type DemoModule = { _id: string; name: string; lessons: DemoLesson[] };

const RS101: DemoModule[] = [
  {
    _id: "M101",
    name: "Introduction to Rocket Propulsion",
    lessons: [
      { _id: "L101", name: "History of Rocketry" },
      { _id: "L102", name: "Rocket Propulsion Fundamentals" },
    ],
  },
  {
    _id: "M102",
    name: "Fuel and Combustion",
    lessons: [
      { _id: "L201", name: "Rocket Fuel" },
      { _id: "L202", name: "Combustion Processes" },
    ],
  },
  {
    _id: "M103",
    name: "Nozzle Design",
    lessons: [
      { _id: "L301", name: "Nozzle Types" },
      { _id: "L302", name: "Nozzle Performance" },
    ],
  },
];

/** Canned Grok answers keyed by the module the new one follows. */
const MODULE_AFTER: Record<string, string> = {
  "Introduction to Rocket Propulsion": "Thrust and the Rocket Equation",
  "Fuel and Combustion": "Propellant Feed Systems",
  "Nozzle Design": "Flight Testing and Launch Operations",
};

const LESSONS_FOR: Record<string, string[]> = {
  "Introduction to Rocket Propulsion": [
    "Newton's Third Law in Rockets",
    "Thrust and Specific Impulse",
    "Solid and Liquid Engines",
  ],
  "Fuel and Combustion": [
    "Oxidizers and Fuels",
    "Combustion Chambers",
    "Measuring Efficiency",
  ],
  "Nozzle Design": [
    "Converging and Diverging Nozzles",
    "Expansion Ratio",
    "Nozzle Cooling",
  ],
};

const LESSON_AFTER: Record<string, string> = {
  "History of Rocketry": "Early Liquid-Fuel Rockets",
  "Rocket Propulsion Fundamentals": "Measuring Thrust on a Test Stand",
  "Rocket Fuel": "Storing Cryogenic Propellants",
  "Combustion Processes": "Combustion Stability Testing",
  "Nozzle Types": "Bell Nozzle Geometry",
  "Nozzle Performance": "Nozzles at Different Altitudes",
};

function newId() {
  return `N${Math.random().toString(36).slice(2, 8)}`;
}

async function waitForGrok() {
  await new Promise((resolve) => window.setTimeout(resolve, 600));
}

function suggestName(table: Record<string, string>, after: string) {
  return table[after] ?? `Building on ${after}`;
}

function IconButton({
  title,
  busy,
  onClick,
  icon,
}: {
  title: string;
  busy: boolean;
  onClick: () => void;
  icon: ReactNode;
}) {
  return (
    <button
      type="button"
      title={title}
      aria-label={title}
      className="border-0 bg-transparent p-0 text-sky-500 disabled:opacity-70"
      onClick={onClick}
      disabled={busy}
    >
      {busy ? <ImSpinner3 className="animate-spin" /> : icon}
    </button>
  );
}

type Features = {
  moduleAfter?: boolean;
  saveModules?: boolean;
  generateLessons?: boolean;
  lessonAfter?: boolean;
  saveLessons?: boolean;
  showLessons?: boolean;
  moduleIds?: string[];
};

function GrokCourseBuilderDemo({
  label,
  features,
}: {
  label: string;
  features: Features;
}) {
  const [modules, setModules] = useState<DemoModule[]>(() =>
    RS101.filter((m) => !features.moduleIds || features.moduleIds.includes(m._id)),
  );
  const [busy, setBusy] = useState<string | null>(null);
  const [status, setStatus] = useState("");

  async function addModuleAfter(moduleId: string) {
    setBusy(`m-${moduleId}`);
    await waitForGrok();
    setModules((current) => {
      const index = current.findIndex((m) => m._id === moduleId);
      const copy = [...current];
      copy.splice(index + 1, 0, {
        _id: newId(),
        name: suggestName(MODULE_AFTER, current[index].name),
        lessons: [],
      });
      return copy;
    });
    setStatus("");
    setBusy(null);
  }

  async function generateLessons(moduleId: string) {
    setBusy(`g-${moduleId}`);
    await waitForGrok();
    setModules((current) =>
      current.map((m) =>
        m._id === moduleId
          ? {
              ...m,
              lessons: (LESSONS_FOR[m.name] ?? [
                `${m.name}: Key Ideas`,
                `${m.name}: Worked Examples`,
                `${m.name}: Practice`,
              ]).map((name) => ({ _id: newId(), name })),
            }
          : m,
      ),
    );
    setStatus("");
    setBusy(null);
  }

  async function addLessonAfter(moduleId: string, lessonId: string) {
    setBusy(`l-${lessonId}`);
    await waitForGrok();
    setModules((current) =>
      current.map((m) => {
        if (m._id !== moduleId) return m;
        const lessons = [...m.lessons];
        const index = lessons.findIndex((l) => l._id === lessonId);
        lessons.splice(index + 1, 0, {
          _id: newId(),
          name: suggestName(LESSON_AFTER, lessons[index].name),
        });
        return { ...m, lessons };
      }),
    );
    setStatus("");
    setBusy(null);
  }

  async function saveModules() {
    setBusy("save");
    await waitForGrok();
    setStatus(`Saved ${modules.length} modules to course RS101.`);
    setBusy(null);
  }

  async function saveLessons(module: DemoModule) {
    setBusy(`s-${module._id}`);
    await waitForGrok();
    setStatus(`Saved ${module.lessons.length} lessons to ${module.name}.`);
    setBusy(null);
  }

  return (
    <LectureDemoFrame label={label} url="/courses/RS101/modules">
      <div className="font-sans">
        {features.saveModules ? (
          <div className="mb-2 flex flex-wrap items-center gap-2">
            <button
              type="button"
              id="wd-save-modules"
              onClick={saveModules}
              className="rounded bg-green-600 px-2 py-1 text-xs text-white"
            >
              {busy === "save" && <ImSpinner3 className="me-2 inline animate-spin" />}
              Save
            </button>
          </div>
        ) : null}
        <ul className="m-0 list-none p-0">
          {modules.map((module) => (
            <li
              key={module._id}
              className="wd-module mb-2 overflow-hidden border border-neutral-400 p-0 text-sm"
            >
              <div className="flex items-center justify-between bg-neutral-200 px-2 py-1">
                <span className="min-w-0 flex-1">{module.name}</span>
                <span className="ms-2 flex items-center gap-2">
                  <FaPencilAlt className="text-blue-600" title="Edit module" />
                  {features.moduleAfter ? (
                    <IconButton
                      title="Add module after"
                      busy={busy === `m-${module._id}`}
                      onClick={() => addModuleAfter(module._id)}
                      icon={<PiStarFourFill />}
                    />
                  ) : null}
                  {features.generateLessons ? (
                    <IconButton
                      title="Generate lessons"
                      busy={busy === `g-${module._id}`}
                      onClick={() => generateLessons(module._id)}
                      icon={<BsListStars />}
                    />
                  ) : null}
                  <FaTrash className="text-red-600" title="Delete module" />
                  <FaCheckCircle className="text-green-600" />
                </span>
              </div>
              {features.showLessons ? (
                <ul className="wd-lessons m-0 list-none p-0">
                  {module.lessons.map((lesson) => (
                    <li
                      key={lesson._id}
                      className="wd-lesson border-l-[3px] border-green-600 px-2 py-1 text-xs"
                    >
                      <div className="flex items-center justify-between">
                        <span className="wd-title">{lesson.name}</span>
                        <span className="flex items-center gap-2">
                          {features.lessonAfter ? (
                            <IconButton
                              title="Add lesson after"
                              busy={busy === `l-${lesson._id}`}
                              onClick={() => addLessonAfter(module._id, lesson._id)}
                              icon={<PiStarFourFill />}
                            />
                          ) : null}
                          <FaCheckCircle className="text-green-600" />
                        </span>
                      </div>
                    </li>
                  ))}
                </ul>
              ) : null}
              {features.saveLessons ? (
                <button
                  type="button"
                  onClick={() => saveLessons(module)}
                  className="m-1 rounded bg-green-600 px-2 py-1 text-xs text-white"
                >
                  {busy === `s-${module._id}` && (
                    <ImSpinner3 className="me-2 inline animate-spin" />
                  )}
                  Save Lessons
                </button>
              ) : null}
            </li>
          ))}
        </ul>
        {status ? (
          <p className="m-0 mt-1 text-xs font-semibold text-green-700" role="status">
            {status}
          </p>
        ) : null}
      </div>
    </LectureDemoFrame>
  );
}

export function GrokModuleAfterEmbed() {
  return (
    <GrokCourseBuilderDemo
      label="modules/ModuleControlButtons.tsx"
      features={{ moduleAfter: true }}
    />
  );
}

export function GrokSaveModulesEmbed() {
  return (
    <GrokCourseBuilderDemo
      label="modules/ModulesControls.tsx"
      features={{ moduleAfter: true, saveModules: true }}
    />
  );
}

export function GrokGenerateLessonsEmbed() {
  return (
    <GrokCourseBuilderDemo
      label="modules/ModuleControlButtons.tsx"
      features={{ generateLessons: true, showLessons: true, moduleIds: ["M102", "M103"] }}
    />
  );
}

export function GrokLessonAfterEmbed() {
  return (
    <GrokCourseBuilderDemo
      label="modules/LessonControlButtons.tsx"
      features={{ lessonAfter: true, showLessons: true, moduleIds: ["M102", "M103"] }}
    />
  );
}

export function GrokSaveLessonsEmbed() {
  return (
    <GrokCourseBuilderDemo
      label="modules/Module.tsx"
      features={{
        generateLessons: true,
        lessonAfter: true,
        showLessons: true,
        saveLessons: true,
        moduleIds: ["M103"],
      }}
    />
  );
}
