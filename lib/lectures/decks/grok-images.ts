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

export const GROK_IMAGES_SLIDES: LectureSlide[] = [
  {
    id: "title",
    title: "WEB DEV",
    kind: "title",
    cover: {
      color: COVER_GROK,
      icon: "code",
      headline: "Generating Images",
    },
  },
  {
    id: "endpoint",
    title: "Image Generation Endpoint",
    kind: "content",
    diagram: "grok-images-goal",
    bullets: [
      "`https://api.x.ai/v1/images/generations`",
      "Chat stays on **`/v1/chat/completions`**",
      "Same `baseURL` `https://api.x.ai/v1` — model **`grok-imagine-image`**",
      "The result is a **JPG** URL",
    ],
  },
  {
    id: "generate",
    title: "Image Generation API",
    kind: "demo",
    bullets: ["`response.data[0].url` is the hosted **JPG**"],
    code: `import "dotenv/config";
import OpenAI from "openai";

const openai = new OpenAI({
  apiKey: process.env.XAI_API_KEY,
  baseURL: "https://api.x.ai/v1",
});

const response = await openai.images.generate({
  model: "grok-imagine-image",
  prompt: "A cat in a tree",
});
console.log(response.data[0].url);

// Run: npx tsx xai/image-generate.ts`,
    codeLanguage: "ts",
    codeFile: "webdev-server/xai/image-generate.ts",
    codeAddedLines: [15],
  },
  sectionSlide("course-image", "Course AI Image"),
  {
    id: "schema",
    title: "Course Schema Stores an Image URL",
    kind: "demo",
    bullets: [
      "The Mongoose `image` field is a `String`, matching `image: string` on the Course type.",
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
    codeHighlightLines: [8],
  },
  {
    id: "course-type",
    title: "Course Type Declares image as string",
    kind: "demo",
    bullets: [
      "`emptyCourse.image` is a string URL, the same shape the Mongoose `image` field stores.",
    ],
    code: `export type Course = (typeof coursesJson)[number];

const emptyCourse: Course = {
  _id: "0", name: "New Course", number: "New Number",
  startDate: "2023-09-10",  endDate: "2023-12-15", department: "D123",
  credits: 4, description: "New Description",
  image: "/images/reactjs.jpg",
};`,
    codeLanguage: "ts",
    codeFile: "app/(kambaz)/store/coursesStore.ts",
    codeHighlightLines: [7],
  },
  {
    id: "suggest-image",
    title: "Describe Prompt",
    kind: "demo",
    bullets: [
      "`suggestAnImageForCourse` asks Grok for a 700 by 400 image about the course title and description, and returns the hosted JPG URL.",
    ],
    code: `export const suggestAnImageForCourse = async (courseName, courseDescription) => {
  const response = await client.images.generate({
    model: "grok-imagine-image",
    prompt: \`Generate an 700 by 400 image for a course titled "\${courseName}" with the description: \${courseDescription}\`,
  });
  return response.data[0].url;
};`,
    codeLanguage: "ts",
    codeFile: "webdev-server/xai/client.ts",
  },
  {
    id: "image-route",
    title: "Save a Generated Course Image",
    kind: "demo",
    bullets: [
      "`POST /api/xai/course/:cid/image` loads the course, generates an image, and writes the URL with `updateCourse`.",
    ],
    code: `import * as courseDao from "../Kambaz/Courses/dao";
import { suggestAnImageForCourse } from "./client";
...
  app.post("/api/xai/course/:cid/image", async (req, res) => {
    const { cid } = req.params;
    const course = await courseDao.findCourseById(cid);
    const image = await suggestAnImageForCourse(
      course.name, course.description,
    );
    await courseDao.updateCourse(cid, { image });
    const updated = await courseDao.findCourseById(cid);
    res.json(updated);
  });`,
    codeLanguage: "ts",
    codeFile: "webdev-server/xai/routes.ts",
    codeAddedLines: [[1, 2], [4, 13]],
  },
  {
    id: "image-client",
    title: "Post a Course Image From the UI",
    kind: "demo",
    bullets: [
      "`suggestCourseImage` posts to `/api/xai/course/:cid/image` and returns the course with its new image URL.",
    ],
    code: `import axios from "axios";
...
export const suggestCourseImage = async (cid: string) => {
  const response = await axios.post(\`\${XAI_API}/course/\${cid}/image\`);
  return response.data;
};`,
    codeLanguage: "ts",
    codeFile: "app/(kambaz)/xAI/client.ts",
    codeAddedLines: [[3, 6]],
  },
  {
    id: "image-sparkle",
    title: "Add AI Sparkle Button to Course Image",
    kind: "demo",
    bullets: [
      "The sparkle calls `suggestCourseImage`, then sets `course.image` and updates the courses store.",
    ],
    code: `import * as xAIClient from "../xAI/client";
import { useCoursesStore } from "../store/coursesStore";

const [loadingImage, setLoadingImage] = useState(false);
const updateCourse = useCoursesStore((state) => state.updateCourse);
...
const onSuggestCourseImage = async (event) => {
  event.preventDefault();
  setLoadingImage(true);
  const saved = await xAIClient.suggestCourseImage(course._id);
  setCourse({ ...course, image: saved.image });
  updateCourse(saved);
  setLoadingImage(false);
};`,
    codeLanguage: "tsx",
    codeFile: "app/(kambaz)/dashboard/page.tsx",
    codeAddedLines: [[4, 5], [7, 14]],
  },
  {
    id: "image-sparkle-button",
    title: "Render the Course Image Sparkle",
    kind: "demo",
    code: `  return (
    ...
    <button className="rounded bg-sky-500 px-2 py-2 text-white">
      {loadingImage ? (
        <ImSpinner3 className="animate-spin" />
      ) : (
        <PiStarFourFill onClick={onSuggestCourseImage} />
      )}
    </button>`,
    codeLanguage: "tsx",
    codeFile: "app/(kambaz)/dashboard/page.tsx",
    codeStartLine: 15,
    codeAddedLines: [[3, 9]],
  },
  {
    id: "image-card",
    title: "Dashboard Cards Show the Course Image",
    kind: "demo",
    code: `        <Image
          src={course.image}
          width={300}
          height={160}
          alt={course.name}
          className="h-40 w-full object-cover"
        />`,
    codeLanguage: "tsx",
    codeFile: "app/(kambaz)/dashboard/CourseCard.tsx",
    embed: "grok-course-image",
  },
  sectionSlide("vision-title", "Understanding Images"),
  {
    id: "vision-intro",
    title: "Image Understanding Endpoint",
    kind: "demo",
    bullets: [
      "`detail`: **`auto`**, **`low`**, or **`high`** (more tokens, more nuance)",
      "JPG/PNG, **20MiB** max. Same `/v1/chat/completions`",
    ],
  },
  {
    id: "vision",
    title: "Image Understanding Endpoint (code)",
    kind: "demo",
    code: `import "dotenv/config";
import OpenAI from "openai";

const openai = new OpenAI({
  apiKey: process.env.XAI_API_KEY,
  baseURL: "https://api.x.ai/v1",
});
const image_url = "https://example.com/course.jpg";

const completion = await openai.chat.completions.create({
  model: "grok-4.7",
  messages: [{
    role: "user",
    content: [
      { type: "image_url", image_url: { url: image_url, detail: "high" } },
      { type: "text", text: "What's in this image?" },
    ],
  }],
});
console.log(completion.choices[0].message.content);

// Run: npx tsx xai/image-understand-openai.ts`,
    codeLanguage: "ts",
    codeFile: "webdev-server/xai/image-understand-openai.ts",
    codeAddedLines: [[1, 9], 22]
  },
  {
    id: "vision-xai",
    title: "Understanding Images with `xAI` API",
    kind: "demo",
    bullets: ["`generateText` with `{ type: \"image\" }`"],
    code: `import "dotenv/config";
import { xai } from "@ai-sdk/xai";
import { generateText } from "ai";

const imageUrl = "https://example.com/course.jpg";

const result = await generateText({
  model: xai("grok-4.7"),
  messages: [{
    role: "user",
    content: [
      { type: "image", image: imageUrl },
      { type: "text", text: "What's in this image?" },
    ],
  }],
});
console.log(result.text);

// Run: npx tsx xai/image-understand-xai.ts`,
    codeLanguage: "ts",
    codeFile: "webdev-server/xai/image-understand-xai.ts",
    codeAddedLines: [[1, 5], 19]
  },
  sectionSlide("structured-title", "Structured Output"),
  {
    id: "invoice",
    title: "Declare Schema with ZOD",
    kind: "demo",
    bullets: [
      "`chat.completions.parse` plus **`zodResponseFormat`**",
    ],
    code: `import "dotenv/config";
import OpenAI from "openai";
import { zodResponseFormat } from "openai/helpers/zod";
import { z } from "zod";

const client = new OpenAI({
  apiKey: process.env.XAI_API_KEY,
  baseURL: process.env.XAI_BASE_URL,
});
const rawInvoice = "Invoice from Acme Corp, number INV-100, total 120 USD";

const InvoiceSchema = z.object({
  vendor_name: z.string(),
  invoice_number: z.string(),
  total_amount: z.number().min(0),
  currency: z.enum(["USD", "EUR", "GBP"]),
});

const completion = await client.chat.completions.parse({
  model: "grok-4.7",
  messages: [
    { role: "system", content: "Extract the invoice into JSON." },
    { role: "user", content: rawInvoice },
  ],
  response_format: zodResponseFormat(InvoiceSchema, "invoice"),
});
const invoice = completion.choices[0].message.parsed;

// Run: npx tsx xai/structured-output-invoice.ts`,
    codeLanguage: "ts",
    codeFile: "webdev-server/xai/structured-output-invoice.ts",
    codeAddedLines: [[1, 2], [6, 10], 29]
  },
  sectionSlide("course-struct", "Structured Course"),
  {
    id: "course-schema",
    title: "Declare Zod Course Schema",
    kind: "demo",
    bullets: ["Same shapes you already store in **Mongo**"],
    code: `import { z } from "zod";

const LessonSchema = z.object({
  _id: z.string().describe("Unique identifier for the lesson"),
  name: z.string().describe("Title of the lesson"),
  description: z.string().describe("Description of the lesson"),
});
const ModuleSchema = z.object({
  _id: z.string(),
  name: z.string(),
  description: z.string(),
  lessons: z.array(LessonSchema),
});
const CourseSchema = z.object({
  _id: z.string(),
  image: z.string(),
  name: z.string(),
  description: z.string(),
  modules: z.array(ModuleSchema),
});`,
    codeLanguage: "ts",
    codeFile: "webdev-server/xai/client.ts",
    codeAddedLines: [1],
  },
  {
    id: "suggest-structure",
    title: "Suggest a Structured Course",
    kind: "demo",
    bullets: [
      "`suggestCourseStructure` asks Grok to parse modules and lessons that match `CourseSchema`.",
    ],
    code: `import { zodResponseFormat } from "openai/helpers/zod";
...
export const suggestCourseStructure = async (
  courseName, courseDescription,
) => {
  const completion = await client.chat.completions.parse({
    model: "grok-4.7",
    messages: [
      { role: "system", content: "You are a faculty developing a course." },
      {
        role: "user",
        content: \`Suggest modules and lessons for a course titled "\${courseName}" with the description: \${courseDescription}\`,
      },
    ],
    response_format: zodResponseFormat(CourseSchema, "course"),
  });
  return completion;
};`,
    codeLanguage: "ts",
    codeFile: "webdev-server/xai/client.ts",
    codeAddedLines: [1],
  },
  {
    id: "upsert",
    title: "Courses DAO upserts a course",
    kind: "demo",
    bullets: [
      "`findOneAndUpdate` with **`upsert: true`**",
    ],
    code: `async function upsertCourse(course) {
  const query = { _id: course._id };
  const update = { $set: course };
  return model.findOneAndUpdate(query, update, {
    upsert: true,
    new: true,
    setDefaultsOnInsert: true,
  });
}
...
return {
  findAllCourses, findCourseById,
  createCourse, deleteCourse, updateCourse, upsertCourse,
};`,
    codeLanguage: "ts",
    codeFile: "webdev-server/Kambaz/Courses/dao.ts",
    codeAddedLines: [[1, 9], 13],
  },
  {
    id: "modules-route",
    title: "Create Course Structure Route",
    kind: "demo",
    bullets: [
      "Load the course, parse a structure, **upsert**, return it",
    ],
    code: `import * as courseDao from "../Kambaz/Courses/dao";
import { suggestCourseStructure } from "./client";
...
app.get("/api/xai/course/:cid/modules", async (req, res) => {
  const { cid } = req.params;
  const course = await courseDao.findCourseById(cid);
  const courseStructure = await suggestCourseStructure(
    course.name, course.description,
  );
  const updated = await courseDao.upsertCourse({
    ...courseStructure.choices[0].message.parsed,
    _id: cid,
  });
  res.json(updated);
});`,
    codeLanguage: "ts",
    codeFile: "webdev-server/xai/routes.ts",
    codeAddedLines: [2, [4, 15]],
  },
  {
    id: "modules-client",
    title: "Get Course Structure From the UI",
    kind: "demo",
    bullets: [
      "`suggestCourseStructure` sends `GET /api/xai/course/:cid/modules` and returns the upserted course.",
    ],
    code: `import axios from "axios";
...
export const suggestCourseStructure = async (cid: string) => {
  const response = await axios.get(\`\${XAI_API}/course/\${cid}/modules\`);
  return response.data;
};`,
    codeLanguage: "ts",
    codeFile: "app/(kambaz)/xAI/client.ts",
    codeAddedLines: [[3, 6]],
  },
  {
    id: "modules-ui",
    title: "Add Suggest Button",
    kind: "demo",
    bullets: [
      "Modules page calls `GET`, then **`setModules`** on the store",
    ],
    code: `import * as xAIClient from "../../../xAI/client";
import { ImSpinner3 } from "react-icons/im";

const [loading, setLoading] = useState(false);
const { cid } = useParams();

const onSuggestCourseStructure = async () => {
  setLoading(true);
  const course = await xAIClient.suggestCourseStructure(cid as string);
  setModules(course.modules);
  setLoading(false);
};

<button
  className="float-right rounded bg-green-600 px-3 py-2 text-white"
  onClick={onSuggestCourseStructure}
>
  {loading && <ImSpinner3 className="me-2 animate-spin" />}
  Suggest Course Structure
</button>`,
    codeLanguage: "tsx",
    codeFile: "app/(kambaz)/courses/[cid]/modules/page.tsx",
    codeAddedLines: [1, 2],
    embed: "grok-modules",
  },
];
