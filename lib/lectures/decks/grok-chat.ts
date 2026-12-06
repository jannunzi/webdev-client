import { COVER_GROK, COVER_MONGO } from "../cover-colors";
import type { LectureSlide } from "../types";

function sectionSlide(id: string, headline: string): LectureSlide {
  return {
    id,
    title: "WEB DEV",
    kind: "title",
    cover: {
      color: COVER_MONGO,
      icon: "code",
      headline,
      balanceHeadline: true,
    },
  };
}

export const GROK_CHAT_SLIDES: LectureSlide[] = [
  {
    id: "title",
    title: "WEB DEV",
    kind: "title",
    cover: {
      color: COVER_GROK,
      icon: "code",
      headline: "Grok Chat",
    },
  },
  {
    id: "chat-intro",
    title: "Introduction",
    kind: "content",
    diagram: "grok-chat-goal",
    bullets: [
      "Chat is the most popular feature on the **xAI API**",
      "Summarize, write, answer, support, or help with **code**",
      "You `POST` a request. The API returns a **complete** response",
    ],
  },
  {
    id: "openai-client",
    title: "Completion API",
    kind: "demo",
    bullets: [
      "`baseURL` is **`https://api.x.ai/v1`** — same shapes as OpenAI",
    ],
    code: `import "dotenv/config";
import OpenAI from "openai";

const client = new OpenAI({
  apiKey: process.env.XAI_API_KEY,
  baseURL: "https://api.x.ai/v1",
  timeout: 360000,
});`,
    codeLanguage: "ts",
    codeFile: "webdev-server/xai/chat.ts",
  },
  {
    id: "completion",
    title: "Completion API",
    kind: "demo",
    bullets: [
      "Model **`grok-4.7`**. Read `choices[0].message`",
    ],
    code: `const completion = await client.chat.completions.create({
  model: "grok-4.7",
  messages: [
    {
      role: "system",
      content: "You are Grok, a chatbot inspired by the Hitchhiker's Guide to the Galaxy.",
    },
    {
      role: "user",
      content: "What is the meaning of life, the universe, and everything?",
    },
  ],
});
console.log(completion.choices[0].message);`,
    codeLanguage: "ts",
    codeFile: "webdev-server/xai/chat.ts",
  },
  {
    id: "stateless",
    title: "Conversations",
    kind: "content",
    bullets: [
      "The `xAI` API is **stateless**",
      "It does **not** remember the previous request",
      "Resend prior prompts and results if you want **context**",
    ],
  },
  {
    id: "sample",
    title: "Sample Conversation",
    kind: "demo",
    bullets: ["Roles: **system**, **user**, **assistant**"],
    code: `{ "role": "system", "content": [{ "type": "text", "text": "You are a helpful and funny assistant." }] }
{ "role": "user", "content": [{ "type": "text", "text": "Why don't eggs tell jokes?" }] }
{ "role": "assistant", "content": [{ "type": "text", "text": "They'd crack up!" }] }
{ "role": "user", "content": [{ "type": "text", "text": "Can you explain the joke?" }] }`,
    codeLanguage: "json",
  },
  {
    id: "roles",
    title: "Roles",
    kind: "content",
    bullets: [
      "**system** — instructive tone for how the model should respond",
      "**user** — requests or data sent to the model",
      "**assistant** — the model's reply, or history you feed back in",
    ],
  },
  {
    id: "order",
    title: "Message Role Order Flexibility",
    kind: "content",
    bullets: [
      "Unlike some providers, `xAI` lets you **mix roles in any order**",
      "Two `system` messages, or `user` **before** `system`, both work",
    ],
  },
  sectionSlide("course-ai", "Course AI Description"),
  {
    id: "server-client",
    title: "Create the Client Instance",
    kind: "demo",
    bullets: ["OpenAI SDK pointed at **`XAI_BASE_URL`**"],
    code: `import "dotenv/config";
import OpenAI from "openai";

const client = new OpenAI({
  apiKey: process.env.XAI_API_KEY,
  baseURL: process.env.XAI_BASE_URL,
});`,
    codeLanguage: "ts",
    codeFile: "webdev-server/xai/client.ts",
  },
  {
    id: "suggest-desc",
    title: "Describe the System's Purpose",
    kind: "demo",
    bullets: [
      "Faculty system prompt. Return **only one short paragraph**",
    ],
    code: `export const suggestCourseDescription = async (courseName) => {
  const completion = await client.chat.completions.create({
    model: "grok-4.7",
    messages: [
      { role: "system", content: "You are a faculty developing a course." },
      {
        role: "user",
        content: \`What is a good course description for a course titled "\${courseName}"? Only respond with the description as a single paragraph. Paragraph should be less than 500 characters.\`,
      },
    ],
  });
  return completion.choices[0].message;
};`,
    codeLanguage: "ts",
    codeFile: "webdev-server/xai/client.ts",
  },
  {
    id: "route",
    title: "Suggest Course Content Route",
    kind: "demo",
    bullets: ["**`name`** → description"],
    code: `import { suggestCourseDescription } from "./client";

export default function XaiRoutes(app) {
  const suggestCourseContent = async (req, res) => {
    const { name } = req.body;
    const description = await suggestCourseDescription(name);
    res.json(description);
  };
  app.post("/api/xai/course", suggestCourseContent);
}`,
    codeLanguage: "ts",
    codeFile: "webdev-server/xai/routes.ts",
  },
  {
    id: "register-xai",
    title: "Registering the Grok Routes",
    kind: "demo",
    bullets: [
      "`XaiRoutes` defines the handlers, but Express only serves them after `index.ts` registers them with `app`.",
      "Import `XaiRoutes` from `./xai/routes` and call `XaiRoutes(app)` next to the other route files.",
    ],
    code: `import Hello from "./Hello";
import Lab5 from "./Lab5/index";
import UserRoutes from "./Kambaz/Users/routes";
import CourseRoutes from "./Kambaz/Courses/routes";
import ModuleRoutes from "./Kambaz/Modules/routes";
import XaiRoutes from "./xai/routes";
...
UserRoutes(app);
CourseRoutes(app);
ModuleRoutes(app);
Lab5(app);
Hello(app);
XaiRoutes(app);`,
    codeLanguage: "ts",
    codeFile: "webdev-server/index.ts",
    codeAddedLines: [6, 13],
  },
  {
    id: "next-client",
    title: "Post Course Name From UI",
    kind: "demo",
    bullets: ["`NEXT_PUBLIC_HTTP_SERVER` plus **`/api/xai`**"],
    code: `import axios from "axios";

const HTTP_SERVER = process.env.NEXT_PUBLIC_HTTP_SERVER;
const XAI_API = \`\${HTTP_SERVER}/api/xai\`;

export const suggestCourseDescription = async (courseName: string) => {
  const response = await axios.post(\`\${XAI_API}/course\`, { name: courseName });
  return response.data;
};`,
    codeLanguage: "ts",
    codeFile: "app/(kambaz)/xAI/client.ts",
  },
  {
    id: "spinner",
    title: "Animate Spinner",
    kind: "demo",
    bullets: [
      "Tailwind's `animate-spin` class rotates the icon while Grok is working.",
    ],
    code: `import { ImSpinner3 } from "react-icons/im";

<ImSpinner3 className="animate-spin" />`,
    codeLanguage: "tsx",
    codeFile: "app/(kambaz)/dashboard/page.tsx",
    codeAddedLines: [1],
  },
  {
    id: "sparkle",
    title: "Add AI Sparkle Button to Description",
    kind: "demo",
    code: `import * as xAIClient from "../xAI/client";
import { PiStarFourFill } from "react-icons/pi";

const [loadingDescription, setLoadingDescription] = useState(false);

const onSuggestCourseDescription = async (event) => {
  event.preventDefault();
  setLoadingDescription(true);
  const message = await xAIClient.suggestCourseDescription(course.name);
  setCourse({ ...course, description: message.content || "" });
  setLoadingDescription(false);
};`,
    codeLanguage: "tsx",
    codeFile: "app/(kambaz)/dashboard/page.tsx",
    codeAddedLines: [1, 2, 4, [6, 12]],
  },
  {
    id: "sparkle-button",
    title: "Render the Description Sparkle",
    kind: "demo",
    code: `  return (
    ...
    <button className="rounded bg-sky-500 px-2 py-2 text-white">
      {loadingDescription ? (
        <ImSpinner3 className="animate-spin" />
      ) : (
        <PiStarFourFill onClick={onSuggestCourseDescription} />
      )}
    </button>`,
    codeLanguage: "tsx",
    codeFile: "app/(kambaz)/dashboard/page.tsx",
    codeStartLine: 13,
    codeAddedLines: [[3, 9]],
    embed: "grok-sparkle",
  },
  sectionSlide("title-ai", "Course AI Name"),
  {
    id: "title-suggest",
    title: "Request Only the Title",
    kind: "demo",
    bullets: [
      "`suggestCourseTitle` asks Grok for a course title about `courseTopic` and returns only that title.",
    ],
    code: `export const suggestCourseTitle = async (courseTopic) => {
  const completion = await client.chat.completions.create({
    model: "grok-4.7",
    messages: [
      { role: "system", content: "You are a faculty developing a course." },
      {
        role: "user",
        content: \`What is a good course title for a course about \${courseTopic}? Only respond with the title.\`,
      },
    ],
  });
  return completion.choices[0].message;
};`,
    codeLanguage: "ts",
    codeFile: "webdev-server/xai/client.ts",
  },
  {
    id: "title-route",
    title: "Suggest a Title from a Description",
    kind: "demo",
    bullets: [
      "If `name` is missing, the same `POST /api/xai/course` route reads `description` from the body and calls `suggestCourseTitle`.",
    ],
    code: `import {
  suggestCourseDescription, suggestCourseTitle,
} from "./client";
...
  const suggestCourseContent = async (req, res) => {
    const { name, description } = req.body;
    if (name) {
      res.json(await suggestCourseDescription(name));
      return;
    }
    res.json(await suggestCourseTitle(description));
  };
  app.post("/api/xai/course", suggestCourseContent);`,
    codeLanguage: "ts",
    codeFile: "webdev-server/xai/routes.ts",
    codeAddedLines: [[1, 3], [5, 13]],
  },
  {
    id: "title-client",
    title: "Post Course Description From UI",
    kind: "demo",
    bullets: [
      "`suggestCourseTitle` posts `{ description }` to `/api/xai/course` and returns Grok's title.",
    ],
    code: `import axios from "axios";
...
export const suggestCourseTitle = async (description: string) => {
  const response = await axios.post(\`\${XAI_API}/course\`, { description });
  return response.data;
};`,
    codeLanguage: "ts",
    codeFile: "app/(kambaz)/xAI/client.ts",
    codeAddedLines: [[3, 6]],
  },
  {
    id: "title-sparkle",
    title: "Add AI Sparkle Button to Course Name",
    kind: "demo",
    code: `import * as xAIClient from "../xAI/client";

const [loadingDescription, setLoadingDescription] = useState(false);
const [loadingTitle, setLoadingTitle] = useState(false);
...
const onSuggestCourseTitle = async (event) => {
  event.preventDefault();
  setLoadingTitle(true);
  const message = await xAIClient.suggestCourseTitle(course.description);
  setCourse({ ...course, name: message.content || "" });
  setLoadingTitle(false);
};`,
    codeLanguage: "tsx",
    codeFile: "app/(kambaz)/dashboard/page.tsx",
    codeAddedLines: [4, [6, 12]],
  },
  {
    id: "title-sparkle-button",
    title: "Render the Course Name Sparkle",
    kind: "demo",
    code: `  return (
    ...
    <button className="rounded bg-sky-500 px-2 py-2 text-white">
      {loadingTitle ? (
        <ImSpinner3 className="animate-spin" />
      ) : (
        <PiStarFourFill onClick={onSuggestCourseTitle} />
      )}
    </button>`,
    codeLanguage: "tsx",
    codeFile: "app/(kambaz)/dashboard/page.tsx",
    codeStartLine: 13,
    codeAddedLines: [[3, 9]],
    embed: "grok-sparkle-title",
  },
];
