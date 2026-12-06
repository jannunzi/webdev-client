import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { renderToStaticMarkup } from "react-dom/server";
import {
  authoredSlideBullets,
  authoredSlideTextParts,
  deckUsesBlockModel,
  isBlockSlide,
  toBlockSlide,
  toBlockSlides,
} from "./blocks";
import { demoFrameClips, MARGINS_LIVE_CLIP_BEFORE } from "./demo-clip";
import { addedLinesAgainstBaseline, addedLinesForSnippet, marksCoverEveryLine } from "./highlight-policy";
import { EMBEDDED_MODULES_PREDECESSORS } from "./baselines/embedded-modules-predecessors";
import {
  COURSE_SITE_ORIGIN,
  adjacentLectureSlugs,
  bookHrefForSection,
  getLecture,
  getLectureDeck,
  isLectureSlug,
  lectureCompanionLinkLabel,
  lectureDeckThumbnail,
  lecturePublicUrl,
  listCanvasLectureGroups,
  listChapterTopicGroups,
  listDecksForBookSection,
  listLectureChapters,
  listLectureDecks,
  listLectureSlugs,
  listLectures,
} from "./catalog";
import {
  BOOK_CHAPTERS,
  LECTURE_1_SLUGS,
  LECTURE_2_SLUGS,
  LECTURE_3_SLUGS,
  LECTURE_4_SLUGS,
  LECTURE_6_SLUGS,
  LECTURE_7_SLUGS,
  CHAPTER_3_SLUGS,
  CHAPTER_4_SLUGS,
  CHAPTER_5_SLUGS,
  CHAPTER_6_SLUGS,
  PROJECT_SLUGS,
  LECTURE_TOPICS,
  LECTURE_DIAGRAM_IDS,
  LECTURE_EMBED_IDS,
  LECTURE_SLUGS,
  LECTURE_TITLE_MAX_CHARS,
  isBookKambazTargetSrc,
  lectureChapterLabel,
  lectureSlideAssetPath,
  lectureSlideDensity,
  lectureSlideCodeBlocks,
  lectureThumbPath,
} from "./types";
import { expandLineMarks } from "../code-block/lines";
import {
  DIAGRAM_LABEL_TARGET_PX,
  DIAGRAM_MAX_HEIGHT_OF_SLIDE,
  DIAGRAM_OPEN_GAP_Y_PAD,
  balanceBoxWidths,
  diagramFitScale,
  diagramMinFontPx,
  fontPxThatFits,
  isLectureIconSvg,
  openGapWidth,
  stackedLabelGap,
  tableColumnWidth,
} from "./diagram-fit";
import {
  OneCurrentUserDiagram,
  SessionCreateDiagram,
  SessionReadDiagram,
  SessionUpdateDiagram,
} from "../../app/slides/_components/diagrams/SessionDiagrams";
import { slidePaneOverflows, slidePaneScrollStep } from "./slide-pane";
import {
  LECTURE_PRESENT_STATE,
  isLectureNextUpSlide,
  isLecturePresentHistoryState,
  lectureDeckHref,
  lecturePresentHref,
  lectureSearchIsPresent,
  lectureShouldShowContinue,
  nativeFullscreenEnabled,
  nativeFullscreenElement,
  preferNativeFullscreen,
  swipeSlideDelta,
  swipeTargetIsInteractive,
} from "./present-mode";

function slideText(deckSlug: string): string {
  const deck = getLectureDeck(deckSlug);
  assert.ok(deck);
  return deck.slides
    .flatMap((slide) => [slide.title, ...authoredSlideTextParts(slide)])
    .join("\n");
}

/** Home (`href="/labs"`) must not carry the Lab 1 id. */
const HOME_LABS_AS_LAB1 =
  /<(?:Link|a)\b[^>]*href=["']\/labs["'][^>]*id=["']wd-lab1-link["']|<(?:Link|a)\b[^>]*id=["']wd-lab1-link["'][^>]*href=["']\/labs["']/s;

function sourceFilesUnder(dir: string): string[] {
  const out: string[] = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) out.push(...sourceFilesUnder(full));
    else if (/\.(tsx|ts)$/.test(entry.name)) out.push(full);
  }
  return out;
}

function findSlide(deckSlug: string, id: string) {
  const deck = getLectureDeck(deckSlug);
  assert.ok(deck);
  const slide = deck.slides.find((row) => row.id === id);
  assert.ok(slide, `${deckSlug} missing slide ${id}`);
  return slide;
}

/**
 * Talking points for a slide: its own bullets, or those on its explanation
 * slide (`<id>-intro`) when the text was split off so it would not bury the code.
 */
function slideBullets(deckSlug: string, id: string) {
  const slide = findSlide(deckSlug, id);
  if (slide.bullets?.length) return slide.bullets;
  return getLectureDeck(deckSlug)!.slides.find((row) => row.id === `${id}-intro`)?.bullets ?? slide.bullets;
}

/** Slide ids in order, minus the `<id>-intro` explanation slides split off a code slide. */
function idsWithoutIntros(deckSlug: string): string[] {
  const ids = getLectureDeck(deckSlug)!.slides.map((row) => row.id);
  return ids.filter((id) => !(id.endsWith("-intro") && ids.includes(id.slice(0, -"-intro".length))));
}

/** Every deck where code and its live demo sit on separate slides: all of Chapters 3 and 4, plus single-page-navigation. */
const SPLIT_DEMO_DECKS = [...CHAPTER_3_SLUGS, ...CHAPTER_4_SLUGS, "single-page-navigation"] as const;

/**
 * A listing split across slides (code before `return`, then the JSX) joined
 * back together: the slide with `id`, plus each following slide in the same
 * file whose `codeStartLine` continues the line count.
 */
function joinedListing(deckSlug: string, id: string): string {
  const slides = getLectureDeck(deckSlug)!.slides;
  const at = slides.findIndex((row) => row.id === id);
  assert.ok(at >= 0, `${deckSlug} missing slide ${id}`);
  const first = slides[at]!;
  assert.equal(first.codeStartLine, undefined, `${deckSlug}#${id} starts a listing`);
  let code = first.code ?? "";
  for (const next of slides.slice(at + 1)) {
    const lines = code.split("\n").length;
    if (next.codeFile !== first.codeFile || next.codeStartLine !== lines + 1) break;
    code += `\n${next.code}`;
  }
  return code;
}

/** Body of a named book `<CodeBlock>`, character-for-character. */
function bookCodeBlockByName(relativeFile: string, name: string): string {
  const src = readFileSync(join(process.cwd(), relativeFile), "utf8");
  const at = src.indexOf(`name="${name}"`);
  assert.ok(at >= 0, `${name} in ${relativeFile}`);
  const start = src.indexOf(">{`", at);
  const end = src.indexOf("`}</CodeBlock>", start);
  assert.ok(start >= 0 && end > start, `${name} template`);
  const raw = src.slice(start + 3, end);
  return Function(`"use strict"; return \`${raw}\`;`)() as string;
}

/** Body of a book `<CodeBlock name=… file=…>` listing, unescaped. */
function bookCodeBlock(bookFile: string, name: string, file: string): string {
  const source = readFileSync(join(process.cwd(), bookFile), "utf8");
  const escape = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const match = source.match(
    new RegExp(
      `name="${escape(name)}"\\s+file="${escape(file)}"\\s*>\\{\`([\\s\\S]*?)\`\\}</CodeBlock>`,
    ),
  );
  assert.ok(match, `${bookFile} missing CodeBlock ${name} (${file})`);
  return match[1].replace(/\\([`$\\])/g, "$1");
}

describe("lecture catalog", () => {
  it("lists slugs in book-spine order (Ch1–Ch6, then Project decks)", () => {
    assert.deepEqual(listLectureSlugs(), [
      ...LECTURE_1_SLUGS,
      ...LECTURE_2_SLUGS,
      ...LECTURE_3_SLUGS,
      ...LECTURE_4_SLUGS,
      ...LECTURE_6_SLUGS,
      ...LECTURE_7_SLUGS,
      ...CHAPTER_3_SLUGS,
      ...CHAPTER_4_SLUGS,
      ...CHAPTER_5_SLUGS,
      ...CHAPTER_6_SLUGS,
      ...PROJECT_SLUGS,
    ]);
    assert.deepEqual(listLectureSlugs(), [...LECTURE_SLUGS]);
    assert.equal(LECTURE_1_SLUGS.length, 5);
    assert.equal(LECTURE_2_SLUGS.length, 6);
    assert.equal(LECTURE_3_SLUGS.length, 7);
    assert.equal(LECTURE_4_SLUGS.length, 8);
    assert.equal(LECTURE_6_SLUGS.length, 7);
    assert.equal(LECTURE_7_SLUGS.length, 6);
    assert.equal(CHAPTER_3_SLUGS.length, 23);
    assert.equal(CHAPTER_4_SLUGS.length, 18);
    assert.equal(CHAPTER_5_SLUGS.length, 13);
    assert.equal(CHAPTER_6_SLUGS.length, 11);
    assert.equal(PROJECT_SLUGS.length, 11);
    assert.ok(!PROJECT_SLUGS.some((slug) => slug.startsWith("napster")));
  });

  it("marks Lecture 1 entries as Canvas Lecture 1 / Chapter 1", () => {
    const items = listLectures().filter((item) => item.canvasLecture === 1);
    assert.equal(items.length, 5);
    for (const item of items) {
      assert.equal(item.chapter, 1);
      assert.equal(item.canvasLecture, 1);
      assert.equal(item.chapterHref, "/2026/fall/webdev/book/ch1");
      assert.ok(item.chapterTitle.length > 0);
      assert.ok(item.title.length > 0);
      assert.ok(item.summary.length > 0);
      assert.equal(item.publicUrl, `${COURSE_SITE_ORIGIN}/2026/fall/webdev/slides/${item.slug}`);
      assert.equal(lecturePublicUrl(item.slug), item.publicUrl);
      assert.equal(item.thumbnailSrc, lectureDeckThumbnail(item.slug));
      assert.doesNotMatch(item.thumbnailSrc, /slide-01/);
      assert.match(item.thumbnailSrc, /\/lectures\/thumbs\/.+\.svg$/);
    }
    assert.equal(items[0]?.topicId, "intro");
    assert.equal(items[0]?.topic, "Introduction");
    assert.equal(items[0]?.bookSectionId, "intro");
    assert.equal(items[0]?.bookHref, "/2026/fall/webdev/book/ch1#intro");
    assert.equal(items[1]?.topicId, "setup");
    assert.equal(items[2]?.topicId, "setup");
    assert.equal(items[3]?.topicId, "source-control");
    assert.equal(items[3]?.bookSectionId, "sec-1-5");
    assert.equal(items[3]?.bookHref, "/2026/fall/webdev/book/ch1#sec-1-5");
    assert.equal(items[4]?.topicId, "deploy");
    assert.equal(items[4]?.bookSectionId, "sec-1-6");
  });

  it("marks Lecture 2 entries as Canvas Lecture 2 / Chapter 1", () => {
    const items = listLectures().filter((item) => item.canvasLecture === 2);
    assert.equal(items.length, 6);
    assert.deepEqual(
      items.map((item) => item.slug),
      [...LECTURE_2_SLUGS],
    );
    for (const item of items) {
      assert.equal(item.chapter, 1);
      assert.equal(item.topicId, "html");
      assert.equal(item.topic, "1.3 Introduction to HTML");
      assert.equal(item.canvasLecture, 2);
      assert.equal(item.chapterHref, "/2026/fall/webdev/book/ch1");
      assert.match(item.thumbnailSrc, /\/lectures\/thumbs\/.+\.svg$/);
    }
  });

  it("returns undefined for unknown slugs", () => {
    assert.equal(getLecture("not-a-deck"), undefined);
    assert.equal(getLectureDeck("vite-spa"), undefined);
    assert.equal(isLectureSlug("intro-to-web-development"), true);
    assert.equal(isLectureSlug("html-and-dom"), true);
    assert.equal(isLectureSlug("css-intro"), true);
    assert.equal(isLectureSlug("react-icons"), true);
    assert.equal(isLectureSlug("kambaz-styling"), true);
    assert.equal(isLectureSlug("intro-to-javascript"), true);
    assert.equal(isLectureSlug("javascript-functions"), true);
    assert.equal(isLectureSlug("click-events"), true);
    assert.equal(isLectureSlug("zustand-counter"), true);
    assert.equal(isLectureSlug("kambaz-courses-store"), true);
    assert.equal(isLectureSlug("http-server"), true);
    assert.equal(isLectureSlug("next-routes"), true);
    assert.equal(isLectureSlug("kambaz-account-rest"), true);
    assert.equal(isLectureSlug("deploy-api"), true);
    assert.equal(isLectureSlug("local-mongo"), true);
    assert.equal(isLectureSlug("mongoose"), true);
    assert.equal(isLectureSlug("mongo-apis"), true);
    assert.equal(isLectureSlug("atlas"), true);
    assert.equal(isLectureSlug("atlas-compass"), true);
    assert.equal(isLectureSlug("atlas-node"), true);
    assert.equal(isLectureSlug("atlas-sessions"), true);
    assert.equal(isLectureSlug("kambaz-courses-db"), true);
    assert.equal(isLectureSlug("youtube-api"), true);
    assert.equal(isLectureSlug("chatgpt-api"), true);
    assert.equal(isLectureSlug("grok-api"), true);
    assert.equal(isLectureSlug("napster-api"), false);
    assert.equal(isLectureSlug("intro"), false);
  });

  it("marks Tailwind library decks as Canvas Lecture 6 / Chapter 2", () => {
    const items = listLectures().filter((item) => item.canvasLecture === 6);
    assert.equal(items.length, 7);
    assert.deepEqual(
      items.map((item) => item.slug),
      [...LECTURE_6_SLUGS],
    );
    for (const item of items) {
      assert.equal(item.chapter, 2);
      assert.equal(item.topicId, item.slug === "react-icons" ? "react-icons" : "tailwind");
      assert.equal(
        item.topic,
        item.slug === "react-icons"
          ? "2.2 Decorating Documents with React Icons"
          : "2.3 Styling Webpages with Tailwind CSS",
      );
      assert.equal(item.canvasLecture, 6);
      assert.equal(item.chapterHref, "/2026/fall/webdev/book/ch2");
      assert.match(item.thumbnailSrc, /\/lectures\/thumbs\/.+\.svg$/);
    }
  });

  it("marks Kambaz styling decks as Canvas Lecture 7 / Chapter 2", () => {
    const items = listLectures().filter((item) => item.canvasLecture === 7);
    assert.equal(items.length, 6);
    assert.deepEqual(
      items.map((item) => item.slug),
      [...LECTURE_7_SLUGS],
    );
    for (const item of items) {
      assert.equal(item.chapter, 2);
      assert.equal(item.topicId, "kambaz-styling");
      assert.equal(item.topic, "2.4 Styling Kambaz with CSS and Tailwind");
      assert.equal(item.canvasLecture, 7);
      assert.equal(item.chapterHref, "/2026/fall/webdev/book/ch2");
      assert.match(item.thumbnailSrc, /\/lectures\/thumbs\/.+\.svg$/);
    }
  });

  it("marks Lecture 4 entries as Canvas Lecture 4 / Chapter 2", () => {
    const items = listLectures().filter((item) => item.canvasLecture === 4);
    assert.equal(items.length, 8);
    assert.deepEqual(
      items.map((item) => item.slug),
      [...LECTURE_4_SLUGS],
    );
    for (const item of items) {
      assert.equal(item.chapter, 2);
      assert.equal(item.topicId, "css");
      assert.equal(item.topic, "2.1 Styling React Components with CSS");
      assert.equal(item.canvasLecture, 4);
      assert.equal(item.chapterHref, "/2026/fall/webdev/book/ch2");
      assert.equal(
        item.chapterTitle,
        "Styling User Interfaces with CSS and Tailwind",
      );
      assert.match(item.thumbnailSrc, /\/lectures\/thumbs\/.+\.svg$/);
    }
  });

  it("marks Lecture 3 entries as Canvas Lecture 3 / Chapter 1", () => {
    const items = listLectures().filter((item) => item.canvasLecture === 3);
    assert.equal(items.length, 7);
    assert.deepEqual(
      items.map((item) => item.slug),
      [...LECTURE_3_SLUGS],
    );
    for (const item of items) {
      assert.equal(item.chapter, 1);
      assert.equal(item.topicId, "kambaz-html");
      assert.equal(item.topic, "1.4 Prototyping the React Kambaz User Interface with HTML");
      assert.equal(item.canvasLecture, 3);
      assert.equal(item.chapterHref, "/2026/fall/webdev/book/ch1");
      assert.match(item.thumbnailSrc, /\/lectures\/thumbs\/.+\.svg$/);
    }
  });

  it("groups the hub by book chapter and topic, not Canvas lecture folders", () => {
    const groups = listChapterTopicGroups();
    assert.deepEqual(
      groups.map((group) => group.chapter),
      [1, 2, 3, 4, 5, 6, 7],
    );
    assert.equal(groups[0]?.href, "/2026/fall/webdev/book/ch1");
    assert.equal(
      groups[0]?.title,
      "Building Next.js User Interfaces with HTML",
    );
    assert.deepEqual(
      groups.map((group) => group.weeks),
      [
        "9/14, 9/21",
        "9/28, 10/5",
        "10/12, 10/19",
        "10/26, 11/2",
        "11/9, 11/16",
        "11/23, 11/30",
        "12/7",
      ],
    );
    assert.deepEqual(
      BOOK_CHAPTERS.map((chapter) => chapter.weeks),
      groups.map((group) => group.weeks),
    );
    assert.deepEqual(
      groups[0]?.topics.map((topic) => topic.topicId),
      ["intro", "setup", "source-control", "deploy", "html", "kambaz-html"],
    );
    assert.deepEqual(
      groups[0]?.topics.map((topic) => topic.title),
      [
        "Introduction",
        "1.2 Setting Up the Development Environment",
        "1.5 Committing Code to Source Control",
        "1.6 Deploying Next.js Projects to the Web",
        "1.3 Introduction to HTML",
        "1.4 Prototyping the React Kambaz User Interface with HTML",
      ],
    );
    assert.deepEqual(
      groups[0]?.topics[0]?.decks.map((deck) => deck.slug),
      ["intro-to-web-development"],
    );
    assert.deepEqual(
      groups[0]?.topics[1]?.decks.map((deck) => deck.slug),
      ["installing-nodejs", "creating-a-nextjs-react-application"],
    );
    assert.deepEqual(
      groups[0]?.topics[2]?.decks.map((deck) => deck.slug),
      ["commit-to-github"],
    );
    assert.deepEqual(
      groups[0]?.topics[3]?.decks.map((deck) => deck.slug),
      ["deploying-to-vercel"],
    );
    assert.deepEqual(
      groups[0]?.topics[4]?.decks.map((deck) => deck.slug),
      [...LECTURE_2_SLUGS],
    );
    assert.deepEqual(
      groups[0]?.topics[5]?.decks.map((deck) => deck.slug),
      [...LECTURE_3_SLUGS],
    );

    assert.equal(groups[1]?.href, "/2026/fall/webdev/book/ch2");
    assert.deepEqual(
      groups[1]?.topics.map((topic) => topic.topicId),
      ["css", "react-icons", "tailwind", "kambaz-styling"],
    );
    assert.deepEqual(
      groups[1]?.topics.map((topic) => topic.title),
      [
        "2.1 Styling React Components with CSS",
        "2.2 Decorating Documents with React Icons",
        "2.3 Styling Webpages with Tailwind CSS",
        "2.4 Styling Kambaz with CSS and Tailwind",
      ],
    );
    assert.deepEqual(
      groups[1]?.topics[0]?.decks.map((deck) => deck.slug),
      [...LECTURE_4_SLUGS],
    );
    assert.deepEqual(
      groups[1]?.topics[1]?.decks.map((deck) => deck.slug),
      ["react-icons"],
    );
    assert.deepEqual(
      groups[1]?.topics[2]?.decks.map((deck) => deck.slug),
      LECTURE_6_SLUGS.filter((slug) => slug !== "react-icons"),
    );
    assert.deepEqual(
      groups[1]?.topics[3]?.decks.map((deck) => deck.slug),
      [...LECTURE_7_SLUGS],
    );

    assert.equal(groups[2]?.href, "/2026/fall/webdev/book/ch3");
    assert.deepEqual(
      groups[2]?.topics.map((topic) => topic.topicId),
      [
        "js-intro",
        "js-functions",
        "js-data",
        "typescript-types",
        "dynamic-styling",
        "client-server",
        "parameterizing",
        "kambaz-data",
      ],
    );
    assert.deepEqual(
      groups[2]?.topics.map((topic) => topic.title),
      [
        "3.2 Introduction to JavaScript",
        "3.3 JavaScript Functions",
        "3.4 JavaScript Data Structures",
        "3.5 TypeScript Types",
        "3.6 Dynamic Styling",
        "3.7 Client and Server Components",
        "3.8 Parameterizing Components",
        "3.10 Implementing a Data Driven Kambaz Application",
      ],
    );
    assert.equal(groups[2]?.topics[0]?.bookHref, "/2026/fall/webdev/book/ch3#sec-3-2");
    assert.deepEqual(
      groups[2]?.topics[0]?.decks.map((deck) => deck.slug),
      CHAPTER_3_SLUGS.slice(0, 5),
    );
    assert.deepEqual(
      groups[2]?.topics[1]?.decks.map((deck) => deck.slug),
      ["javascript-functions"],
    );
    assert.deepEqual(
      groups[2]?.topics[2]?.decks.map((deck) => deck.slug),
      [
        "javascript-arrays",
        "array-iteration",
        "array-search",
        "reduce-and-json",
        "javascript-objects",
        "spread-and-destructuring",
        "optional-chaining",
      ],
    );
    assert.deepEqual(
      groups[2]?.topics[3]?.decks.map((deck) => deck.slug),
      ["typescript-types"],
    );
    assert.deepEqual(
      groups[2]?.topics[4]?.decks.map((deck) => deck.slug),
      ["dynamic-styling"],
    );
    assert.deepEqual(
      groups[2]?.topics[5]?.decks.map((deck) => deck.slug),
      ["client-and-server"],
    );
    assert.deepEqual(
      groups[2]?.topics[6]?.decks.map((deck) => deck.slug),
      ["parameterizing-components", "path-params-and-todos"],
    );
    assert.deepEqual(
      groups[2]?.topics[7]?.decks.map((deck) => deck.slug),
      [
        "kambaz-database",
        "kambaz-dashboard-data",
        "kambaz-courses-data",
        "kambaz-modules-data",
        "kambaz-assignments-data",
      ],
    );

    assert.equal(groups[3]?.href, "/2026/fall/webdev/book/ch4");
    assert.deepEqual(
      groups[3]?.topics.map((topic) => topic.topicId),
      [
        "events-state",
        "sharing-url",
        "react-context",
        "zustand",
        "effects",
        "kambaz-state",
      ],
    );
    assert.deepEqual(
      groups[3]?.topics.map((topic) => topic.title),
      [
        "4.2 Managing State and User Input with Forms",
        "4.3 Sharing State, Prop Drilling, and URLs",
        "4.4 React Context",
        "4.5 Zustand",
        "4.7 Side Effects with useEffect",
        "4.10 Adding State to the Kambaz User Interface",
      ],
    );
    assert.equal(groups[3]?.topics[0]?.bookHref, "/2026/fall/webdev/book/ch4#sec-4-2");
    assert.deepEqual(
      groups[3]?.topics[0]?.decks.map((deck) => deck.slug),
      CHAPTER_4_SLUGS.slice(0, 4),
    );
    assert.deepEqual(
      groups[3]?.topics[1]?.decks.map((deck) => deck.slug),
      ["sharing-parent-child", "prop-drilling-and-url"],
    );
    assert.deepEqual(
      groups[3]?.topics[2]?.decks.map((deck) => deck.slug),
      ["react-context"],
    );
    assert.deepEqual(
      groups[3]?.topics[3]?.decks.map((deck) => deck.slug),
      ["zustand-counter", "zustand-todos"],
    );
    assert.deepEqual(
      groups[3]?.topics[4]?.decks.map((deck) => deck.slug),
      ["use-effect", "custom-hooks"],
    );
    assert.deepEqual(
      groups[3]?.topics[5]?.decks.map((deck) => deck.slug),
      [
        "kambaz-courses-store",
        "kambaz-dashboard-crud",
        "kambaz-modules-store",
        "kambaz-account-context",
        "kambaz-account-pages",
        "kambaz-course-enrollments",
        "kambaz-people-table",
      ],
    );

    assert.equal(groups[4]?.href, "/2026/fall/webdev/book/ch5");
    assert.deepEqual(
      groups[4]?.topics.map((topic) => topic.topicId),
      [
        "http-server",
        "lab5-api",
        "next-routes",
        "kambaz-server",
        "deploy-api",
      ],
    );
    assert.deepEqual(
      groups[4]?.topics.map((topic) => topic.title),
      [
        "5.1 Installing and Configuring an HTTP Web Server",
        "5.2 Lab Exercises",
        "5.3 Next.js Server Routes",
        "5.4 Implementing the Kambaz Node.js HTTP Server",
        "5.5 Deploying to a Public Remote Server",
      ],
    );
    assert.equal(groups[4]?.topics[0]?.bookHref, "/2026/fall/webdev/book/ch5#sec-5-1");
    assert.deepEqual(
      groups[4]?.topics[0]?.decks.map((deck) => deck.slug),
      ["http-server", "nodemon-es6-routes"],
    );
    assert.deepEqual(
      groups[4]?.topics[1]?.decks.map((deck) => deck.slug),
      [
        "lab5-env",
        "path-and-query",
        "remote-objects",
        "remote-arrays",
        "async-http",
      ],
    );
    assert.deepEqual(
      groups[4]?.topics[2]?.decks.map((deck) => deck.slug),
      ["next-routes"],
    );
    assert.deepEqual(
      groups[4]?.topics[3]?.decks.map((deck) => deck.slug),
      [
        "kambaz-migrate-db",
        "kambaz-account-rest",
        "kambaz-sessions",
        "kambaz-courses-api",
      ],
    );
    assert.deepEqual(
      groups[4]?.topics[4]?.decks.map((deck) => deck.slug),
      ["deploy-api"],
    );

    assert.equal(groups[5]?.href, "/2026/fall/webdev/book/ch6");
    assert.deepEqual(
      groups[5]?.topics.map((topic) => topic.topicId),
      [
        "local-mongo",
        "mongoose",
        "mongo-apis",
        "kambaz-db",
        "atlas",
      ],
    );
    assert.deepEqual(
      groups[5]?.topics.map((topic) => topic.title),
      [
        "6.1 Working with a Local MongoDB Instance",
        "6.2 Programming with a MongoDB Database",
        "6.2.6 Implementing APIs to Interact with MongoDB",
        "6.4 Integrating the Kambaz Web Application with a Database",
        "6.3 Integrating with MongoDB Hosted in Atlas Cloud Service",
      ],
    );
    assert.equal(groups[5]?.topics[0]?.bookHref, "/2026/fall/webdev/book/ch6#sec-6-1");
    assert.deepEqual(
      groups[5]?.topics[0]?.decks.map((deck) => deck.slug),
      ["local-mongo"],
    );
    assert.deepEqual(
      groups[5]?.topics[1]?.decks.map((deck) => deck.slug),
      ["mongoose"],
    );
    assert.deepEqual(
      groups[5]?.topics[2]?.decks.map((deck) => deck.slug),
      ["mongo-apis"],
    );
    assert.deepEqual(
      groups[5]?.topics[3]?.decks.map((deck) => deck.slug),
      [
        "kambaz-courses-db",
        "kambaz-modules-db",
        "kambaz-modules-embedded-db",
        "kambaz-enrollments-db",
      ],
    );
    assert.deepEqual(
      groups[5]?.topics[4]?.decks.map((deck) => deck.slug),
      ["atlas", "atlas-compass", "atlas-node", "atlas-sessions"],
    );

    assert.equal(groups[6]?.href, "/2026/fall/webdev/project");
    assert.equal(groups[6]?.title, "Integrating with External APIs");
    assert.equal(groups[6]?.weeks, "12/7");
    assert.deepEqual(
      groups[6]?.topics.map((topic) => topic.topicId),
      ["youtube-api", "chatgpt-api", "grok-api"],
    );
    assert.deepEqual(
      groups[6]?.topics.map((topic) => topic.title),
      [
        "Integrating with the YouTube Video API",
        "Integrating with the ChatGPT API",
        "Integrating with the Grok API",
      ],
    );
    assert.deepEqual(
      groups[6]?.topics[0]?.decks.map((deck) => deck.slug),
      ["youtube-api", "youtube-search", "youtube-details"],
    );
    assert.deepEqual(
      groups[6]?.topics[1]?.decks.map((deck) => deck.slug),
      ["chatgpt-api", "chatgpt-text", "chatgpt-ui"],
    );
    assert.deepEqual(
      groups[6]?.topics[2]?.decks.map((deck) => deck.slug),
      ["grok-api", "grok-chat", "grok-images", "grok-module-suggestions", "grok-lesson-suggestions"],
    );
    for (const topic of groups[6]?.topics ?? []) {
      assert.equal(topic.bookHref, "/2026/fall/webdev/project");
    }

    for (const group of groups) {
      assert.doesNotMatch(group.title, /^Lecture \d+$/);
      for (const topic of group.topics) {
        assert.doesNotMatch(topic.title, /^Lecture \d+$/);
      }
    }
  });

  it("lists Lecture 1 setup decks before HTML on the Ch1 hub", () => {
    const ch1 = listChapterTopicGroups()[0];
    assert.ok(ch1);
    const slugs = ch1.topics.flatMap((topic) => topic.decks.map((deck) => deck.slug));
    const intro = slugs.indexOf("intro-to-web-development");
    const node = slugs.indexOf("installing-nodejs");
    const next = slugs.indexOf("creating-a-nextjs-react-application");
    const github = slugs.indexOf("commit-to-github");
    const vercel = slugs.indexOf("deploying-to-vercel");
    const html = slugs.indexOf("html-and-dom");
    assert.ok(intro >= 0 && node > intro && next > node);
    assert.ok(github > next && vercel > github);
    assert.ok(html > vercel);
    const nav = readFileSync(
      join(process.cwd(), "app/slides/_components/LectureHubNav.tsx"),
      "utf8",
    );
    assert.match(nav, /\/slides#chapter-\$\{chapter\.chapter\}-heading/);
    const page = readFileSync(
      join(process.cwd(), "app/slides/_components/SlidesHub.tsx"),
      "utf8",
    );
    assert.match(page, /Lecture 1 setup first/);
  });

  it("renders Canvas module week dates on hub chapter headers, not L# badges", () => {
    const page = readFileSync(
      join(process.cwd(), "app/slides/_components/SlidesHub.tsx"),
      "utf8",
    );
    assert.match(page, /group\.weeks/);
    assert.match(page, /lectureChapterLabel\(group\.chapter\)/);
    assert.doesNotMatch(page, /Canvas L/);
    const groups = listChapterTopicGroups();
    assert.ok(groups.every((group) => Boolean(group.weeks)));
    assert.ok(
      !groups.some((group) => /midterm|final|\bX1\b|\bX2\b/i.test(group.title)),
    );
  });

  it("derives hub nav chapters from published decks, not a hardcoded Ch1/Ch2 list", () => {
    const chapters = listLectureChapters();
    assert.deepEqual(
      chapters.map((entry) => entry.chapter),
      [1, 2, 3, 4, 5, 6, 7],
    );
    assert.deepEqual(
      chapters.map((entry) => entry.href),
      ["/2026/fall/webdev/book/ch1", "/2026/fall/webdev/book/ch2", "/2026/fall/webdev/book/ch3", "/2026/fall/webdev/book/ch4", "/2026/fall/webdev/book/ch5", "/2026/fall/webdev/book/ch6", "/2026/fall/webdev/project"],
    );
    assert.equal(chapters[0]?.title, BOOK_CHAPTERS[0]?.title);
    assert.equal(chapters[1]?.title, BOOK_CHAPTERS[1]?.title);
    assert.equal(chapters[2]?.title, BOOK_CHAPTERS[2]?.title);
    assert.equal(chapters[3]?.title, BOOK_CHAPTERS[3]?.title);
    assert.equal(chapters[4]?.title, BOOK_CHAPTERS[4]?.title);
    assert.equal(chapters[5]?.title, BOOK_CHAPTERS[5]?.title);
    assert.equal(chapters[6]?.title, BOOK_CHAPTERS[6]?.title);
    assert.equal(lectureChapterLabel(1), "Chapter 1");
    assert.equal(lectureChapterLabel(6), "Chapter 6");
    assert.equal(lectureChapterLabel(7), "Project");
    assert.ok(LECTURE_TOPICS.some((topic) => topic.topicId === "tailwind"));
    assert.ok(LECTURE_TOPICS.some((topic) => topic.topicId === "kambaz-styling"));
    assert.ok(LECTURE_TOPICS.some((topic) => topic.topicId === "react-icons"));
    assert.ok(LECTURE_TOPICS.some((topic) => topic.topicId === "source-control"));
    assert.ok(LECTURE_TOPICS.some((topic) => topic.topicId === "parameterizing"));
    assert.ok(LECTURE_TOPICS.some((topic) => topic.topicId === "js-data"));
    assert.ok(LECTURE_TOPICS.some((topic) => topic.topicId === "events-state"));
    assert.ok(LECTURE_TOPICS.some((topic) => topic.topicId === "zustand"));
    assert.ok(LECTURE_TOPICS.some((topic) => topic.topicId === "kambaz-state"));
    assert.ok(LECTURE_TOPICS.some((topic) => topic.topicId === "http-server"));
    assert.ok(LECTURE_TOPICS.some((topic) => topic.topicId === "lab5-api"));
    assert.ok(LECTURE_TOPICS.some((topic) => topic.topicId === "next-routes"));
    assert.ok(LECTURE_TOPICS.some((topic) => topic.topicId === "kambaz-server"));
    assert.ok(LECTURE_TOPICS.some((topic) => topic.topicId === "deploy-api"));
    assert.ok(LECTURE_TOPICS.some((topic) => topic.topicId === "local-mongo"));
    assert.ok(LECTURE_TOPICS.some((topic) => topic.topicId === "mongoose"));
    assert.ok(LECTURE_TOPICS.some((topic) => topic.topicId === "mongo-apis"));
    assert.ok(LECTURE_TOPICS.some((topic) => topic.topicId === "atlas"));
    assert.ok(LECTURE_TOPICS.some((topic) => topic.topicId === "kambaz-db"));
    assert.ok(LECTURE_TOPICS.some((topic) => topic.topicId === "youtube-api"));
    assert.ok(LECTURE_TOPICS.some((topic) => topic.topicId === "chatgpt-api"));
    assert.ok(LECTURE_TOPICS.some((topic) => topic.topicId === "grok-api"));
    assert.ok(!LECTURE_TOPICS.some((topic) => topic.topicId === "napster-api"));
  });

  it("keeps Book’s preferred Ch1 bookSectionId anchors", () => {
    const preferred = {
      "intro-to-web-development": "/2026/fall/webdev/book/ch1#intro",
      "installing-nodejs": "/2026/fall/webdev/book/ch1#sec-1-2-1",
      "creating-a-nextjs-react-application": "/2026/fall/webdev/book/ch1#sec-1-2-4",
      "commit-to-github": "/2026/fall/webdev/book/ch1#sec-1-5",
      "deploying-to-vercel": "/2026/fall/webdev/book/ch1#sec-1-6",
      "html-and-dom": "/2026/fall/webdev/book/ch1#sec-1-3",
      "headings-and-paragraphs": "/2026/fall/webdev/book/ch1#sec-1-3-1",
      "lists-and-tables": "/2026/fall/webdev/book/ch1#sec-1-3-3",
      "web-forms": "/2026/fall/webdev/book/ch1#sec-1-3-6",
      anchors: "/2026/fall/webdev/book/ch1#sec-1-3-9",
      "single-page-navigation": "/2026/fall/webdev/book/ch1#sec-1-3-10",
      "kambaz-overview": "/2026/fall/webdev/book/ch1#sec-1-4-1",
      "kambaz-account": "/2026/fall/webdev/book/ch1#sec-1-4-2",
      "kambaz-dashboard": "/2026/fall/webdev/book/ch1#sec-1-4-3",
      "kambaz-navigation": "/2026/fall/webdev/book/ch1#sec-1-4-3-1",
      "kambaz-courses": "/2026/fall/webdev/book/ch1#sec-1-4-4",
      "kambaz-modules": "/2026/fall/webdev/book/ch1#sec-1-4-5",
      "kambaz-assignments": "/2026/fall/webdev/book/ch1#sec-1-4-7",
    } as const;
    for (const [slug, href] of Object.entries(preferred)) {
      const item = getLecture(slug);
      assert.ok(item, slug);
      assert.equal(item.bookHref, href, slug);
      assert.equal(item.bookSectionId, href.split("#")[1], slug);
    }
  });

  it("maps Ch1–Ch3 decks to book section anchors for bidirectional links", () => {
    assert.equal(getLecture("installing-nodejs")?.bookHref, "/2026/fall/webdev/book/ch1#sec-1-2-1");
    assert.equal(
      getLecture("creating-a-nextjs-react-application")?.bookHref,
      "/2026/fall/webdev/book/ch1#sec-1-2-4",
    );
    assert.equal(getLecture("html-and-dom")?.bookHref, "/2026/fall/webdev/book/ch1#sec-1-3");
    assert.equal(getLecture("headings-and-paragraphs")?.bookHref, "/2026/fall/webdev/book/ch1#sec-1-3-1");
    assert.equal(getLecture("css-intro")?.bookHref, "/2026/fall/webdev/book/ch2#sec-2-1");
    assert.equal(getLecture("react-icons")?.bookHref, "/2026/fall/webdev/book/ch2#sec-2-2");
    assert.equal(getLecture("tailwind-spacing")?.bookHref, "/2026/fall/webdev/book/ch2#sec-2-3-1");
    assert.equal(getLecture("kambaz-nav-styling")?.bookHref, "/2026/fall/webdev/book/ch2#sec-2-4-1");
    assert.equal(getLecture("intro-to-javascript")?.bookHref, "/2026/fall/webdev/book/ch3#sec-3-2");
    assert.equal(getLecture("javascript-functions")?.bookHref, "/2026/fall/webdev/book/ch3#sec-3-3");
    assert.equal(getLecture("javascript-arrays")?.bookHref, "/2026/fall/webdev/book/ch3#sec-3-4");
    assert.equal(getLecture("dynamic-styling")?.bookHref, "/2026/fall/webdev/book/ch3#sec-3-6");
    assert.equal(getLecture("client-and-server")?.bookHref, "/2026/fall/webdev/book/ch3#sec-3-7");
    assert.equal(getLecture("parameterizing-components")?.bookHref, "/2026/fall/webdev/book/ch3#sec-3-8");
    assert.equal(getLecture("kambaz-database")?.bookHref, "/2026/fall/webdev/book/ch3#sec-3-10");
    assert.equal(getLecture("kambaz-dashboard-data")?.bookHref, "/2026/fall/webdev/book/ch3#sec-3-10-3");
    assert.equal(getLecture("click-events")?.bookHref, "/2026/fall/webdev/book/ch4#sec-4-2-1");
    assert.equal(getLecture("usestate-counter")?.bookHref, "/2026/fall/webdev/book/ch4#sec-4-2-4");
    assert.equal(getLecture("sharing-parent-child")?.bookHref, "/2026/fall/webdev/book/ch4#sec-4-3-1");
    assert.equal(getLecture("react-context")?.bookHref, "/2026/fall/webdev/book/ch4#sec-4-4");
    assert.equal(getLecture("zustand-counter")?.bookHref, "/2026/fall/webdev/book/ch4#sec-4-5-1");
    assert.equal(getLecture("zustand-todos")?.bookHref, "/2026/fall/webdev/book/ch4#sec-4-5-2");
    assert.equal(getLecture("use-effect")?.bookHref, "/2026/fall/webdev/book/ch4#sec-4-7");
    assert.equal(getLecture("kambaz-courses-store")?.bookHref, "/2026/fall/webdev/book/ch4#sec-4-10-1");
    assert.equal(getLecture("kambaz-dashboard-crud")?.bookHref, "/2026/fall/webdev/book/ch4#sec-4-10-2");
    assert.equal(getLecture("kambaz-modules-store")?.bookHref, "/2026/fall/webdev/book/ch4#sec-4-10-4");
    assert.equal(getLecture("kambaz-account-context")?.bookHref, "/2026/fall/webdev/book/ch4#sec-4-10-5");
    assert.equal(getLecture("http-server")?.bookHref, "/2026/fall/webdev/book/ch5#sec-5-1");
    assert.equal(getLecture("nodemon-es6-routes")?.bookHref, "/2026/fall/webdev/book/ch5#sec-5-1-6");
    assert.equal(getLecture("lab5-env")?.bookHref, "/2026/fall/webdev/book/ch5#sec-5-2-1");
    assert.equal(getLecture("path-and-query")?.bookHref, "/2026/fall/webdev/book/ch5#sec-5-2-2");
    assert.equal(getLecture("remote-objects")?.bookHref, "/2026/fall/webdev/book/ch5#sec-5-2-3");
    assert.equal(getLecture("remote-arrays")?.bookHref, "/2026/fall/webdev/book/ch5#sec-5-2-4");
    assert.equal(getLecture("async-http")?.bookHref, "/2026/fall/webdev/book/ch5#sec-5-2-5");
    assert.equal(getLecture("next-routes")?.bookHref, "/2026/fall/webdev/book/ch5#sec-5-3");
    assert.equal(getLecture("kambaz-migrate-db")?.bookHref, "/2026/fall/webdev/book/ch5#sec-5-4-1");
    assert.equal(getLecture("kambaz-account-rest")?.bookHref, "/2026/fall/webdev/book/ch5#sec-5-4-2");
    assert.equal(getLecture("kambaz-sessions")?.bookHref, "/2026/fall/webdev/book/ch5#sec-5-4-3");
    assert.equal(getLecture("kambaz-courses-api")?.bookHref, "/2026/fall/webdev/book/ch5#sec-5-4-5");
    assert.equal(getLecture("deploy-api")?.bookHref, "/2026/fall/webdev/book/ch5#sec-5-5");
    assert.equal(getLecture("local-mongo")?.bookHref, "/2026/fall/webdev/book/ch6#sec-6-1");
    assert.equal(getLecture("mongoose")?.bookHref, "/2026/fall/webdev/book/ch6#sec-6-2");
    assert.equal(getLecture("mongo-apis")?.bookHref, "/2026/fall/webdev/book/ch6#sec-6-2-6");
    assert.equal(getLecture("atlas")?.bookHref, "/2026/fall/webdev/book/ch6#sec-6-3");
    assert.equal(getLecture("atlas-compass")?.bookHref, "/2026/fall/webdev/book/ch6#sec-6-3-1-1");
    assert.equal(getLecture("atlas-node")?.bookHref, "/2026/fall/webdev/book/ch6#sec-6-3-1-2");
    assert.equal(getLecture("atlas-sessions")?.bookHref, "/2026/fall/webdev/book/ch6#sec-6-3-2");
    assert.equal(getLecture("kambaz-courses-db")?.bookHref, "/2026/fall/webdev/book/ch6#sec-6-4-1");
    assert.equal(getLecture("kambaz-modules-db")?.bookHref, "/2026/fall/webdev/book/ch6#sec-6-4-2");
    assert.equal(getLecture("kambaz-enrollments-db")?.bookHref, "/2026/fall/webdev/book/ch6#sec-6-4-3");
    assert.equal(getLecture("youtube-api")?.bookHref, "/2026/fall/webdev/project");
    assert.equal(getLecture("chatgpt-api")?.bookHref, "/2026/fall/webdev/project");
    assert.equal(getLecture("grok-api")?.bookHref, "/2026/fall/webdev/project");
    assert.equal(getLecture("youtube-api")?.bookSectionId, undefined);
    assert.equal(getLecture("youtube-api")?.chapter, 7);
    assert.equal(getLecture("youtube-api")?.canvasLecture, 25);
    for (const slug of PROJECT_SLUGS) {
      const item = getLecture(slug);
      assert.equal(item?.bookSectionId, undefined);
      assert.equal(item?.bookHref, "/2026/fall/webdev/project");
      assert.equal(item?.chapter, 7);
      assert.doesNotMatch(item?.bookHref ?? "", /\/book\/ch/);
    }
    for (const topic of LECTURE_TOPICS.filter((entry) => entry.chapter === 7)) {
      assert.equal(topic.bookSectionId, undefined);
    }
    assert.equal(bookHrefForSection(7), "/2026/fall/webdev/project");
    assert.equal(bookHrefForSection(7, "sec-7-1"), "/2026/fall/webdev/project");
    assert.equal(lectureCompanionLinkLabel(7), "Open the project");
    assert.equal(
      lectureCompanionLinkLabel(3, "sec-3-2"),
      "§3.2 in the book",
    );
    const deckPage = readFileSync(
      join(process.cwd(), "app/slides/_components/LectureDeckApp.tsx"),
      "utf8",
    );
    assert.match(deckPage, /lectureCompanionLinkLabel/);
    assert.doesNotMatch(deckPage, /Open in the book/);
    const chapterLink = readFileSync(
      join(process.cwd(), "app/slides/_components/LectureChapterLink.tsx"),
      "utf8",
    );
    assert.match(chapterLink, /Open the project page/);
    assert.match(chapterLink, /chapter > 6 \? "Project"/);
    assert.equal(listDecksForBookSection("sec-3-2")[0]?.slug, "intro-to-javascript");
    assert.equal(listDecksForBookSection("sec-4-5-1")[0]?.slug, "zustand-counter");
    assert.equal(listDecksForBookSection("sec-5-1")[0]?.slug, "http-server");
    assert.equal(listDecksForBookSection("sec-5-3")[0]?.slug, "next-routes");
    assert.equal(listDecksForBookSection("sec-5-5")[0]?.slug, "deploy-api");
    assert.equal(listDecksForBookSection("sec-6-1")[0]?.slug, "local-mongo");
    assert.equal(listDecksForBookSection("sec-6-2")[0]?.slug, "mongoose");
    assert.equal(listDecksForBookSection("sec-6-3")[0]?.slug, "atlas");
    assert.equal(listDecksForBookSection("sec-6-3-1-1")[0]?.slug, "atlas-compass");
    assert.equal(listDecksForBookSection("sec-6-3-1-2")[0]?.slug, "atlas-node");
    assert.equal(listDecksForBookSection("sec-6-3-2")[0]?.slug, "atlas-sessions");
    assert.equal(listDecksForBookSection("sec-6-4-1")[0]?.slug, "kambaz-courses-db");
    assert.equal(listDecksForBookSection("sec-1-2-1")[0]?.slug, "installing-nodejs");
    assert.equal(listDecksForBookSection("sec-2-3")[0]?.slug, "tailwind-intro");
    assert.equal(listDecksForBookSection("sec-2-2")[0]?.slug, "react-icons");
    assert.equal(getLecture("css-rotation")?.bookSectionId, undefined);
    assert.equal(getLecture("css-rotation")?.bookHref, "/2026/fall/webdev/book/ch2");
    for (const item of listLectures()) {
      if (item.bookSectionId) {
        assert.match(item.bookHref, /^\/2026\/fall\/webdev\/book\/ch\d#/);
      }
    }
  });

  it("keeps canvasLecture metadata grouped for Canvas sync", () => {
    const groups = listCanvasLectureGroups();
    assert.ok(groups.length >= 11);
    assert.equal(groups[0]?.title, "Lecture 1");
    assert.equal(groups[0]?.canvasLecture, 1);
    assert.equal(groups[0]?.decks.length, 5);
    assert.deepEqual(
      groups[0]?.decks.map((deck) => deck.slug),
      [...LECTURE_1_SLUGS],
    );
    assert.equal(groups[1]?.title, "Lecture 2");
    assert.equal(groups[1]?.canvasLecture, 2);
    assert.equal(groups[1]?.decks.length, 6);
    assert.deepEqual(
      groups[1]?.decks.map((deck) => deck.slug),
      [...LECTURE_2_SLUGS],
    );
    assert.equal(
      lectureDeckThumbnail(groups[0]!.decks[0]!),
      "/lectures/thumbs/intro-to-web-development.svg",
    );
    assert.equal(
      lectureDeckThumbnail("commit-to-github"),
      "/lectures/thumbs/commit-to-github.svg",
    );
    assert.equal(
      lectureDeckThumbnail("html-and-dom"),
      "/lectures/thumbs/html-and-dom.svg",
    );
    for (const slug of LECTURE_SLUGS) {
      const thumb = lectureDeckThumbnail(slug);
      assert.notEqual(thumb, lectureSlideAssetPath(slug, 1));
      assert.equal(thumb, lectureThumbPath(slug));
      assert.doesNotMatch(thumb, /slide-\d\d/);
      const disk = join(process.cwd(), thumb.replace(/^\//, "public/"));
      assert.ok(existsSync(disk), `${thumb} is missing on disk`);
      const xml = readFileSync(disk, "utf8");
      assert.match(xml, /^<\?xml /);
      assert.doesNotMatch(
        xml,
        /<text\b[^>]*>[^<]*<(?![/])/,
        `${thumb} has unescaped < in a text node`,
      );
      assert.doesNotMatch(xml, /Canvas L\d/);
    }
    assert.equal(groups[2]?.title, "Lecture 3");
    assert.equal(groups[2]?.canvasLecture, 3);
    assert.equal(groups[2]?.decks.length, 7);
    assert.deepEqual(
      groups[2]?.decks.map((deck) => deck.slug),
      [...LECTURE_3_SLUGS],
    );
    assert.equal(
      lectureDeckThumbnail("kambaz-overview"),
      "/lectures/thumbs/kambaz-overview.svg",
    );
    assert.equal(groups[3]?.title, "Lecture 4");
    assert.equal(groups[3]?.canvasLecture, 4);
    assert.equal(groups[3]?.decks.length, 8);
    assert.deepEqual(
      groups[3]?.decks.map((deck) => deck.slug),
      [...LECTURE_4_SLUGS],
    );
    assert.equal(
      lectureDeckThumbnail("css-intro"),
      "/lectures/thumbs/css-intro.svg",
    );
    assert.equal(groups[4]?.title, "Lecture 5");
    assert.equal(groups[4]?.canvasLecture, 5);
    assert.equal(groups[4]?.decks.length, 0);
    assert.equal(groups[5]?.title, "Lecture 6");
    assert.equal(groups[5]?.canvasLecture, 6);
    assert.equal(groups[5]?.decks.length, 7);
    assert.deepEqual(
      groups[5]?.decks.map((deck) => deck.slug),
      [...LECTURE_6_SLUGS],
    );
    assert.equal(groups[6]?.title, "Lecture 7");
    assert.equal(groups[6]?.canvasLecture, 7);
    assert.equal(groups[6]?.decks.length, 6);
    assert.deepEqual(
      groups[6]?.decks.map((deck) => deck.slug),
      [...LECTURE_7_SLUGS],
    );
    assert.equal(
      lectureDeckThumbnail("react-icons"),
      "/lectures/thumbs/react-icons.svg",
    );
    assert.equal(groups[7]?.title, "Lecture 8");
    assert.equal(groups[7]?.canvasLecture, 8);
    assert.equal(groups[7]?.decks.length, 18);
    assert.deepEqual(
      groups[7]?.decks.map((deck) => deck.slug),
      CHAPTER_3_SLUGS.filter((slug) => getLecture(slug)?.canvasLecture === 8),
    );
    assert.equal(groups[8]?.title, "Lecture 9");
    assert.equal(groups[8]?.canvasLecture, 9);
    assert.equal(groups[8]?.decks.length, 5);
    assert.deepEqual(
      groups[8]?.decks.map((deck) => deck.slug),
      [
        "kambaz-database",
        "kambaz-dashboard-data",
        "kambaz-courses-data",
        "kambaz-modules-data",
        "kambaz-assignments-data",
      ],
    );
    assert.equal(
      lectureDeckThumbnail("intro-to-javascript"),
      "/lectures/thumbs/intro-to-javascript.svg",
    );
    assert.equal(groups[9]?.title, "Lecture 10");
    assert.equal(groups[9]?.canvasLecture, 10);
    assert.equal(groups[9]?.decks.length, 4);
    assert.deepEqual(
      groups[9]?.decks.map((deck) => deck.slug),
      CHAPTER_4_SLUGS.filter((slug) => getLecture(slug)?.canvasLecture === 10),
    );
    assert.equal(groups[10]?.title, "Lecture 11");
    assert.equal(groups[10]?.canvasLecture, 11);
    assert.equal(groups[10]?.decks.length, 3);
    assert.equal(groups[11]?.title, "Lecture 12");
    assert.equal(groups[11]?.canvasLecture, 12);
    assert.deepEqual(
      groups[11]?.decks.map((deck) => deck.slug),
      ["zustand-counter", "zustand-todos"],
    );
    assert.equal(groups[12]?.title, "Lecture 13");
    assert.equal(groups[12]?.canvasLecture, 13);
    assert.deepEqual(
      groups[12]?.decks.map((deck) => deck.slug),
      ["use-effect", "custom-hooks"],
    );
    assert.equal(groups[13]?.title, "Lecture 14");
    assert.equal(groups[13]?.canvasLecture, 14);
    assert.deepEqual(
      groups[13]?.decks.map((deck) => deck.slug),
      ["kambaz-courses-store", "kambaz-dashboard-crud"],
    );
    assert.equal(groups[14]?.title, "Lecture 15");
    assert.equal(groups[14]?.canvasLecture, 15);
    assert.deepEqual(
      groups[14]?.decks.map((deck) => deck.slug),
      [
        "kambaz-modules-store",
        "kambaz-account-context",
        "kambaz-account-pages",
        "kambaz-course-enrollments",
        "kambaz-people-table",
      ],
    );
    assert.equal(
      lectureDeckThumbnail("click-events"),
      "/lectures/thumbs/click-events.svg",
    );
    assert.equal(groups[15]?.title, "Lecture 16");
    assert.equal(groups[15]?.canvasLecture, 16);
    assert.deepEqual(
      groups[15]?.decks.map((deck) => deck.slug),
      ["http-server", "nodemon-es6-routes"],
    );
    assert.equal(groups[16]?.title, "Lecture 17");
    assert.deepEqual(
      groups[16]?.decks.map((deck) => deck.slug),
      ["lab5-env", "path-and-query", "remote-objects"],
    );
    assert.equal(groups[17]?.title, "Lecture 18");
    assert.deepEqual(
      groups[17]?.decks.map((deck) => deck.slug),
      [
        "remote-arrays",
        "async-http",
        "next-routes",
      ],
    );
    assert.equal(groups[18]?.title, "Lecture 19");
    assert.deepEqual(
      groups[18]?.decks.map((deck) => deck.slug),
      [
        "kambaz-migrate-db",
        "kambaz-account-rest",
        "kambaz-sessions",
        "kambaz-courses-api",
      ],
    );
    assert.equal(groups[19]?.title, "Lecture 20");
    assert.deepEqual(
      groups[19]?.decks.map((deck) => deck.slug),
      ["deploy-api"],
    );
    assert.equal(
      lectureDeckThumbnail("http-server"),
      "/lectures/thumbs/http-server.svg",
    );
    assert.equal(groups[20]?.title, "Lecture 21");
    assert.deepEqual(
      groups[20]?.decks.map((deck) => deck.slug),
      ["local-mongo"],
    );
    assert.equal(groups[21]?.title, "Lecture 22");
    assert.deepEqual(
      groups[21]?.decks.map((deck) => deck.slug),
      ["mongoose", "mongo-apis"],
    );
    assert.equal(groups[22]?.title, "Lecture 23");
    assert.deepEqual(
      groups[22]?.decks.map((deck) => deck.slug),
      [
        "atlas",
        "atlas-compass",
        "atlas-node",
        "atlas-sessions",
      ],
    );
    assert.equal(groups[23]?.title, "Lecture 24");
    assert.deepEqual(
      groups[23]?.decks.map((deck) => deck.slug),
      [
        "kambaz-courses-db",
        "kambaz-modules-db",
        "kambaz-modules-embedded-db",
        "kambaz-enrollments-db",
      ],
    );
    assert.equal(
      lectureDeckThumbnail("local-mongo"),
      "/lectures/thumbs/local-mongo.svg",
    );
    assert.equal(groups[24]?.title, "Lecture 25");
    assert.deepEqual(
      groups[24]?.decks.map((deck) => deck.slug),
      [...PROJECT_SLUGS],
    );
    for (const group of groups.slice(25)) {
      assert.equal(group.title, `Lecture ${group.canvasLecture}`);
      assert.equal(group.decks.length, 0);
    }
  });

  it("walks adjacent decks across Chapter 1 into Chapter 3", () => {
    const first = adjacentLectureSlugs("intro-to-web-development");
    assert.equal(first.prev, undefined);
    assert.equal(first.next?.slug, "installing-nodejs");
    const lastLecture1 = adjacentLectureSlugs("deploying-to-vercel");
    assert.equal(lastLecture1.next?.slug, "html-and-dom");
    assert.equal(lastLecture1.prev?.slug, "commit-to-github");
    const lastLecture2 = adjacentLectureSlugs("single-page-navigation");
    assert.equal(lastLecture2.next?.slug, "kambaz-overview");
    assert.equal(lastLecture2.prev?.slug, "anchors");
    const lastLecture3 = adjacentLectureSlugs("kambaz-assignments");
    assert.equal(lastLecture3.next?.slug, "css-intro");
    assert.equal(lastLecture3.prev?.slug, "kambaz-modules");
    const lastLecture4 = adjacentLectureSlugs("css-rotation");
    assert.equal(lastLecture4.next?.slug, "react-icons");
    assert.equal(lastLecture4.prev?.slug, "css-media-queries");
    const lastLecture6 = adjacentLectureSlugs("tailwind-filters-and-grid");
    assert.equal(lastLecture6.next?.slug, "kambaz-styling");
    const lastCh2 = adjacentLectureSlugs("kambaz-account-styling");
    assert.equal(lastCh2.next?.slug, "intro-to-javascript");
    assert.equal(lastCh2.prev?.slug, "kambaz-assignments-styling");
    const afterFns = adjacentLectureSlugs("javascript-functions");
    assert.equal(afterFns.next?.slug, "javascript-arrays");
    assert.equal(afterFns.prev?.slug, "null-and-undefined");
    const lastCh3 = adjacentLectureSlugs("kambaz-assignments-data");
    assert.equal(lastCh3.next?.slug, "click-events");
    assert.equal(lastCh3.prev?.slug, "kambaz-modules-data");
    const afterZustand = adjacentLectureSlugs("zustand-todos");
    assert.equal(afterZustand.next?.slug, "use-effect");
    assert.equal(afterZustand.prev?.slug, "zustand-counter");
    const account = adjacentLectureSlugs("kambaz-account-context");
    assert.equal(account.next?.slug, "kambaz-account-pages");
    assert.equal(account.prev?.slug, "kambaz-modules-store");
    const pages = adjacentLectureSlugs("kambaz-account-pages");
    assert.equal(pages.next?.slug, "kambaz-course-enrollments");
    const enroll = adjacentLectureSlugs("kambaz-course-enrollments");
    assert.equal(enroll.prev?.slug, "kambaz-account-pages");
    assert.equal(enroll.next?.slug, "kambaz-people-table");
    const lastCh4 = adjacentLectureSlugs("kambaz-people-table");
    assert.equal(lastCh4.next?.slug, "http-server");
    assert.equal(lastCh4.prev?.slug, "kambaz-course-enrollments");
    const afterHttp = adjacentLectureSlugs("http-server");
    assert.equal(afterHttp.next?.slug, "nodemon-es6-routes");
    assert.equal(afterHttp.prev?.slug, "kambaz-people-table");
    const lastCh5 = adjacentLectureSlugs("deploy-api");
    assert.equal(lastCh5.next?.slug, "local-mongo");
    assert.equal(lastCh5.prev?.slug, "kambaz-courses-api");
    const afterLocal = adjacentLectureSlugs("local-mongo");
    assert.equal(afterLocal.next?.slug, "mongoose");
    assert.equal(afterLocal.prev?.slug, "deploy-api");
    assert.equal(adjacentLectureSlugs("mongoose").next?.slug, "mongo-apis");
    assert.equal(adjacentLectureSlugs("mongo-apis").next?.slug, "kambaz-courses-db");
    const courses = adjacentLectureSlugs("kambaz-courses-db");
    assert.equal(courses.prev?.slug, "mongo-apis");
    assert.equal(courses.next?.slug, "kambaz-modules-db");
    const fkModules = adjacentLectureSlugs("kambaz-modules-db");
    assert.equal(fkModules.prev?.slug, "kambaz-courses-db");
    assert.equal(fkModules.next?.slug, "kambaz-enrollments-db");
    const embeddedModules = adjacentLectureSlugs("kambaz-modules-embedded-db");
    assert.equal(embeddedModules.prev?.slug, "kambaz-courses-db");
    assert.equal(embeddedModules.next?.slug, "kambaz-enrollments-db");
    const last = adjacentLectureSlugs("kambaz-enrollments-db");
    assert.equal(last.next?.slug, "atlas");
    assert.equal(last.prev?.slug, "kambaz-modules-db");
    const afterSessions = adjacentLectureSlugs("atlas-sessions");
    assert.equal(afterSessions.next?.slug, "youtube-api");
    assert.equal(afterSessions.prev?.slug, "atlas-node");
    const images = adjacentLectureSlugs("grok-images");
    assert.equal(images.next?.slug, "grok-module-suggestions");
    assert.equal(images.prev?.slug, "grok-chat");
    const lastProject = adjacentLectureSlugs("grok-lesson-suggestions");
    assert.equal(lastProject.next, undefined);
    assert.equal(lastProject.prev?.slug, "grok-module-suggestions");
  });
});

describe("lecture decks", () => {
  it("exports typed slides at the expected lengths", () => {
    const decks = listLectureDecks();
    const counts = Object.fromEntries(
      decks.map((deck) => [deck.slug, deck.slides.length]),
    );
    assert.equal(counts["intro-to-web-development"], 16);
    assert.ok((counts["installing-nodejs"] ?? 0) >= 16);
    assert.equal(counts["creating-a-nextjs-react-application"], 19);
    assert.equal(counts["commit-to-github"], 7);
    assert.equal(counts["deploying-to-vercel"], 11);
    assert.equal(counts["html-and-dom"], 20);
    assert.equal(counts["headings-and-paragraphs"], 21);
    assert.equal(counts["lists-and-tables"], 24);
    assert.equal(counts["web-forms"], 58);
    assert.equal(counts["anchors"], 9);
    assert.equal(counts["single-page-navigation"], 20);
    assert.equal(counts["kambaz-overview"], 9);
    assert.equal(counts["kambaz-account"], 20);
    assert.equal(counts["kambaz-dashboard"], 10);
    assert.equal(counts["kambaz-navigation"], 11);
    assert.equal(counts["kambaz-courses"], 13);
    assert.equal(counts["kambaz-modules"], 17);
    assert.equal(counts["kambaz-assignments"], 18);
    assert.equal(counts["css-intro"], 28);
    assert.equal(counts["css-colors"], 14);
    assert.equal(counts["css-box-model"], 25);
    assert.equal(counts["css-size-and-position"], 32);
    assert.equal(counts["css-media-queries"], 10);
    assert.equal(counts["css-float"], 13);
    assert.equal(counts["css-flex"], 16);
    assert.equal(counts["css-rotation"], 6);
    assert.equal(counts["react-icons"], 13);
    assert.equal(counts["tailwind-intro"], 11);
    assert.equal(counts["tailwind-spacing"], 8);
    assert.equal(counts["tailwind-typography"], 8);
    assert.equal(counts["tailwind-colors"], 6);
    assert.equal(counts["tailwind-filters-and-grid"], 28);
    assert.equal(counts["tailwind-responsive"], 25);
    assert.equal(counts["kambaz-styling"], 10);
    assert.equal(counts["kambaz-nav-styling"], 17);
    assert.equal(counts["kambaz-dashboard-styling"], 9);
    assert.equal(counts["kambaz-courses-styling"], 27);
    assert.equal(counts["kambaz-assignments-styling"], 14);
    assert.equal(counts["kambaz-account-styling"], 10);
    assert.equal(counts["intro-to-javascript"], 9);
    assert.equal(counts["variables-and-constants"], 9);
    assert.equal(counts["variable-types"], 7);
    assert.equal(counts["booleans-and-conditionals"], 14);
    assert.equal(counts["null-and-undefined"], 7);
    assert.equal(counts["javascript-functions"], 12);
    assert.equal(counts["javascript-arrays"], 11);
    assert.equal(counts["array-iteration"], 9);
    assert.equal(counts["array-search"], 12);
    assert.equal(counts["reduce-and-json"], 8);
    assert.equal(counts["javascript-objects"], 10);
    assert.equal(counts["spread-and-destructuring"], 15);
    assert.equal(counts["optional-chaining"], 6);
    assert.equal(counts["typescript-types"], 33);
    assert.equal(counts["dynamic-styling"], 10);
    assert.equal(counts["client-and-server"], 57);
    assert.equal(counts["parameterizing-components"], 25);
    assert.equal(counts["path-params-and-todos"], 16);
    assert.equal(counts["kambaz-database"], 14);
    assert.equal(counts["kambaz-dashboard-data"], 8);
    assert.equal(counts["kambaz-courses-data"], 11);
    assert.equal(counts["kambaz-modules-data"], 9);
    assert.equal(counts["kambaz-assignments-data"], 15);
    assert.equal(counts["click-events"], 9);
    assert.equal(counts["passing-data-and-functions"], 10);
    assert.equal(counts["usestate-counter"], 14);
    assert.equal(counts["form-state-types"], 30);
    assert.equal(counts["sharing-parent-child"], 8);
    assert.equal(counts["prop-drilling-and-url"], 17);
    assert.equal(counts["react-context"], 16);
    assert.equal(counts["zustand-counter"], 8);
    assert.equal(counts["zustand-todos"], 17);
    assert.equal(counts["use-effect"], 8);
    assert.equal(counts["custom-hooks"], 23);
    assert.equal(counts["kambaz-courses-store"], 10);
    assert.equal(counts["kambaz-dashboard-crud"], 15);
    assert.equal(counts["kambaz-modules-store"], 25);
    assert.equal(counts["kambaz-account-context"], 16);
    assert.equal(counts["kambaz-account-pages"], 22);
    assert.equal(counts["kambaz-course-enrollments"], 21);
    assert.equal(counts["kambaz-people-table"], 12);
    assert.equal(counts["http-server"], 16);
    assert.equal(counts["nodemon-es6-routes"], 9);
    assert.equal(counts["lab5-env"], 10);
    assert.equal(counts["path-and-query"], 17);
    assert.equal(counts["remote-objects"], 14);
    assert.equal(counts["remote-arrays"], 23);
    assert.equal(counts["async-http"], 48);
    assert.equal(counts["next-routes"], 27);
    assert.equal(counts["kambaz-migrate-db"], 7);
    assert.equal(counts["kambaz-account-rest"], 24);
    assert.equal(counts["kambaz-sessions"], 21);
    assert.equal(counts["kambaz-courses-api"], 58);
    assert.equal(counts["deploy-api"], 7);
    assert.equal(counts["local-mongo"], 12);
    assert.equal(counts["mongoose"], 13);
    assert.equal(counts["mongo-apis"], 84);
    assert.equal(counts["atlas"], 9);
    assert.equal(counts["atlas-compass"], 9);
    assert.equal(counts["atlas-node"], 10);
    assert.equal(counts["atlas-sessions"], 11);
    assert.equal(counts["kambaz-courses-db"], 44);
    assert.equal(counts["kambaz-modules-db"], 39);
    assert.equal(counts["kambaz-modules-embedded-db"], 50);
    assert.equal(counts["kambaz-enrollments-db"], 69);
    assert.equal(counts["youtube-api"], 9);
    assert.equal(counts["youtube-search"], 11);
    assert.equal(counts["youtube-details"], 23);
    assert.equal(counts["chatgpt-api"], 14);
    assert.equal(counts["chatgpt-text"], 23);
    assert.equal(counts["chatgpt-ui"], 21);
    assert.equal(counts["grok-api"], 18);
    assert.equal(counts["grok-chat"], 22);
    assert.equal(counts["grok-images"], 25);
    assert.equal(counts["grok-module-suggestions"], 26);
    assert.equal(counts["grok-lesson-suggestions"], 37);
    for (const deck of decks) {
      const ids = deck.slides.map((slide) => slide.id);
      assert.equal(new Set(ids).size, ids.length, `${deck.slug} duplicate slide id`);
      for (const slide of deck.slides) {
        assert.ok(slide.id);
        assert.ok(slide.title);
        assert.ok(
          slide.title.length <= LECTURE_TITLE_MAX_CHARS,
          `${deck.slug} ${slide.id} title is ${slide.title.length} chars: ${slide.title}`,
        );
      }
    }
  });

  it("keeps spacious bullets ~50% larger than the crushed post-#31 sizes", () => {
    const css = readFileSync(join(process.cwd(), "app/book/book.css"), "utf8");
    assert.match(css, /\.lecture-slide-title\s*\{[^}]*white-space:\s*nowrap/);
    assert.match(css, /max\(0\.95rem,\s*calc\(100cqi \/ 24\)\)/);
    assert.match(css, /--lecture-bullet-fit/);
    assert.match(
      css,
      /\.lecture-slide-spacious \.lecture-slide-bullets,[\s\S]*?font-size:\s*calc\(\s*2\.25rem/,
    );
    assert.match(css, /font-size:\s*calc\(\s*2\.75rem/);
    assert.match(css, /font-size:\s*calc\(\s*3\.15rem/);
    assert.doesNotMatch(
      css,
      /\.lecture-slide-dense \.lecture-slide-bullets \{[^}]*font-size:\s*calc\(1\.7rem/,
    );
    assert.doesNotMatch(
      css,
      /\.lecture-slide-spacious \.lecture-slide-bullets \{[^}]*font-size:\s*1\.5rem/,
    );
    assert.match(css, /--lecture-block-font-scale:\s*1/);
    assert.match(css, /\[data-demo-stage="true"\] \.lecture-demo-frame-body/);
    assert.match(css, /font-size:\s*1\.3em/);
    assert.match(css, /zoom: var\(--demo-zoom, 1\)/);
    assert.doesNotMatch(
      css,
      /\.lecture-block-font-md \.lecture-slide-bullets \{[^}]*font-size:\s*1em/,
    );
    assert.doesNotMatch(
      css,
      /\.lecture-block-font-sm \.lecture-slide-bullets \{[^}]*font-size:\s*0\.75em/,
    );
  });

  it("keeps lecture code and live embeds full-slide-width with ~25% larger type", () => {
    const css = readFileSync(join(process.cwd(), "app/book/book.css"), "utf8");
    assert.match(
      css,
      /\.lecture-slide \.book-code-block-body \{[^}]*font-size:\s*calc\(1\.5625rem/,
    );
    assert.match(css, /font-size:\s*calc\(1\.875rem/);
    assert.doesNotMatch(
      css,
      /\.lecture-slide \.book-code-block-body \{[^}]*font-size:\s*calc\(1\.25rem/,
    );
    assert.match(
      css,
      /\.lecture-slide figure \{[^}]*margin-inline:\s*0/,
    );
    assert.match(
      css,
      /\.lecture-slide \.lecture-demo-frame \{[^}]*max-width:\s*100%/,
    );
    assert.match(
      css,
      /\.lecture-slide \.lecture-demo-frame-body \.text-base:not\(\[class\*="sm:text-"\]\):not\(\[class\*="md:text-"\]\):not\(\[class\*="lg:text-"\]\):not\(\[class\*="xl:text-"\]\):not\(\[class\*="2xl:text-"\]\)/,
    );
    assert.doesNotMatch(css, /\[class\*=":text-"\]/);
    assert.doesNotMatch(
      css,
      /\.lecture-slide \.book-code-block-body pre \{[^}]*white-space:\s*pre-wrap/,
    );
    assert.doesNotMatch(
      css,
      /\.lecture-slide \.book-code-block-lined \.line \{[^}]*overflow-wrap:\s*anywhere/,
    );
    assert.match(
      css,
      /\.lecture-block-size-lg \{[^}]*max-width:\s*100%/,
    );
    const blocks = readFileSync(
      join(process.cwd(), "app/slides/_components/SlideBlocks.tsx"),
      "utf8",
    );
    assert.match(blocks, /blockFrameClass/);
    assert.doesNotMatch(blocks, /lecture-block-size-md"/);
  });

  it("lets live-demo frames grow instead of clipping on a max height", () => {
    const css = readFileSync(join(process.cwd(), "app/book/book.css"), "utf8");
    assert.match(
      css,
      /\.lecture-slide \.lecture-demo-frame-body \{[^}]*display:\s*flow-root/,
    );
    assert.match(
      css,
      /\.lecture-slide \.lecture-demo-frame-body > \* \{[^}]*max-height:\s*none/,
    );
    const embedDir = join(process.cwd(), "app/slides/_components/embeds");
    for (const name of readdirSync(embedDir)) {
      if (!name.endsWith(".tsx")) continue;
      const source = readFileSync(join(embedDir, name), "utf8");
      assert.doesNotMatch(
        source,
        /max-h-\d+/,
        `${name} caps a live demo and clips content`,
      );
    }

    const deck = getLectureDeck("css-box-model");
    assert.ok(deck);
    const margins = deck.slides.find((row) => row.id === MARGINS_LIVE_CLIP_BEFORE.id);
    assert.equal(margins?.id, MARGINS_LIVE_CLIP_BEFORE.id);
    assert.equal(margins?.embed, MARGINS_LIVE_CLIP_BEFORE.embed);
    const embeds = readFileSync(
      join(embedDir, "CssLabEmbeds.tsx"),
      "utf8",
    );
    assert.match(embeds, /function CssMarginsEmbed\(\)[\s\S]*<Margins \/>/);
    assert.doesNotMatch(embeds, /function CssMarginsEmbed\(\)[\s\S]*max-h-/);
    assert.match(
      embeds,
      /function CssRotateEmbed\(\)[\s\S]*px-8 py-8/,
      "rotated cards need room inside the frame",
    );
    const styling = readFileSync(join(embedDir, "KambazStylingEmbeds.tsx"), "utf8");
    assert.match(
      styling,
      /function KambazStyledNavEmbed\(\)[\s\S]*<ContainFixed height="auto">/,
      "the fixed sidebar needs a frame tall enough to show Courses",
    );

    // Known positive: the pre-fix Live Margins.tsx frame. If this stays
    // quiet, the clip check is not actually looking for a scroller or a
    // box past the frame.
    assert.equal(demoFrameClips(MARGINS_LIVE_CLIP_BEFORE), true);
    assert.equal(
      demoFrameClips({
        scrolls: [
          {
            scrollHeight: 590,
            clientHeight: 590,
            scrollWidth: 1178,
            clientWidth: 1178,
            overflowX: "visible",
            overflowY: "visible",
          },
        ],
        boxes: [{ top: -4, right: -8, bottom: -30, left: -8 }],
      }),
      false,
    );
  });

  it("gives every lecture code block a one-click Copy overlay", () => {
    const codeBlock = readFileSync(
      join(process.cwd(), "app/slides/_components/LectureCodeBlock.tsx"),
      "utf8",
    );
    assert.match(codeBlock, /CopyButton/);
    assert.match(codeBlock, /variant="lecture"/);
    const copyButton = readFileSync(
      join(process.cwd(), "app/book/components/CopyButton.tsx"),
      "utf8",
    );
    assert.match(copyButton, /navigator\.clipboard/);
    assert.match(copyButton, /execCommand\("copy"\)/);
    assert.match(copyButton, /stopPropagation/);
    assert.match(copyButton, /variant === "lecture"/);
    const shell = readFileSync(
      join(process.cwd(), "app/slides/_components/LectureDeckShell.tsx"),
      "utf8",
    );
    assert.match(shell, /tagName === "BUTTON"/);
    assert.match(shell, /swipeTargetIsInteractive\(event\.target\)/);
    const css = readFileSync(join(process.cwd(), "app/book/book.css"), "utf8");
    assert.match(css, /\.lecture-code-copy\s*\{/);
    assert.match(css, /\.lecture-code-copy\s*\{[^}]*position:\s*absolute/);
    assert.match(
      css,
      /\.lecture-slide \.book-code-block-body \{[^}]*font-size:\s*calc\(1\.5625rem/,
    );
    assert.doesNotMatch(
      css,
      /\.lecture-code-copy\s*\{[^}]*font-size:\s*calc\(1\.5625rem/,
    );
  });

  it("leaves Chapter 1 authored bullets on the CSS default (no sm/md fontSize)", () => {
    for (const deck of listLectureDecks()) {
      if (deck.chapter !== 1) continue;
      for (const slide of toBlockSlides(deck.slides)) {
        for (const block of slide.blocks) {
          if (block.type === "bullets" || block.type === "code") {
            assert.equal(
              block.fontSize,
              undefined,
              `${deck.slug} ${slide.id} ${block.id} should omit fontSize`,
            );
          }
        }
      }
    }
  });

  it("sizes text-only slides spacious and diagram/embed slides dense", () => {
    const textOnly = findSlide("intro-to-web-development", "web");
    const diagram = findSlide("intro-to-web-development", "client-server");
    const embed = findSlide("creating-a-nextjs-react-application", "welcome-page");
    const htmlText = findSlide("html-and-dom", "plain-text");
    const htmlDiagram = findSlide("html-and-dom", "the-dom");
    const htmlEmbed = findSlide("headings-and-paragraphs", "lab1-nest-live");
    assert.equal(lectureSlideDensity(textOnly), "spacious");
    assert.equal(lectureSlideDensity(diagram), "dense");
    assert.equal(lectureSlideDensity(embed), "dense");
    assert.equal(lectureSlideDensity(htmlText), "spacious");
    assert.equal(lectureSlideDensity(htmlDiagram), "dense");
    assert.equal(lectureSlideDensity(htmlEmbed), "dense");
    assert.equal(
      lectureSlideDensity({ id: "forced", title: "Forced", density: "dense" }),
      "dense",
    );
  });

  it("teaches App Router only in the Next.js deck", () => {
    const text = slideText("creating-a-nextjs-react-application");
    assert.match(text, /App Router/);
    assert.match(text, /Welcome to Web Dev/);
    assert.match(text, /labs\/lab1/);
    assert.match(text, /globals\.css/);
    assert.match(text, /next\/link/);
    assert.doesNotMatch(text, /npm create vite/i);
    assert.doesNotMatch(text, /create-vite/);
    assert.doesNotMatch(text, /vite\.config/i);
    assert.doesNotMatch(text, /Vite SPA leftover/i);
    assert.doesNotMatch(text, /No Vite SPA setup/i);
  });

  it("drops Vite SPA leftover phrasing from authored decks", () => {
    for (const deck of listLectureDecks()) {
      const text = slideText(deck.slug);
      assert.doesNotMatch(text, /Vite SPA leftover/i);
      assert.doesNotMatch(text, /No Vite SPA setup/i);
      assert.doesNotMatch(text, /Vite-only SPA/i);
    }
    const creating = getLecture("creating-a-nextjs-react-application");
    assert.ok(creating);
    assert.doesNotMatch(creating.summary, /Vite SPA leftover/i);
    const nextUp = findSlide("installing-nodejs", "next-up");
    assert.match(nextUp.title, /Next: create the Next\.js app/);
    assert.ok(!authoredSlideBullets(nextUp).some((row) => /vite/i.test(row)));
  });

  it("embeds live Ch1 demos instead of UI screenshots", () => {
    const expected = {
      "user-component": "user-card",
      "welcome-page": "welcome-home",
      "lab1-route": "lab1-stub",
      "link-to-lab1": "link-nav",
      "user-on-page": "user-card",
    } as const;
    for (const [id, embed] of Object.entries(expected)) {
      const slide = findSlide("creating-a-nextjs-react-application", id);
      assert.equal(slide.embed, embed);
      assert.equal(slide.imageSrc, undefined);
      assert.ok((LECTURE_EMBED_IDS as readonly string[]).includes(embed));
    }
  });

  it("embeds Lab 1 HTML previews on Lecture 2 decks", () => {
    const expected = {
      "html-and-dom": { "hello-html": "html-skeleton", "jsx-lab1": "lab1-stub" },
      "headings-and-paragraphs": {
        "heading-scale": "heading-scale",
        "lab1-nest-live": "heading-tags",
        "heading-practice-live": "heading-practice",
        "wrap-p-live": "paragraph-tag",
      },
      "lists-and-tables": {
        "list-tags-live": "list-tags",
        "quiz-table": "tables",
        "images-live": "images",
      },
      "web-forms": {
        "text-fields-live": "text-fields",
        "textarea-live": "textarea",
        "radio-groups-live": "radio-buttons",
        "checkboxes-live": "checkboxes",
        "select-many-live": "dropdowns",
        "date-live": "typed-fields",
        "buttons-live": "buttons",
        "forms-complete-live": "lab1-forms",
        "highlighted-paragraph-live": "highlighted-paragraph",
        "highlighted-box-live": "highlighted-box",
      },
      anchors: {
        "href-documents-live": "anchors",
        "mailto-tel": "mailto-tel",
        "hash-toc": "hash-toc",
      },
      "single-page-navigation": {
        "link-toc": "labs-index",
        "labs-index-toc": "labs-index",
        "layout-children": "labs-layout",
        "lab2-page": "labs-layout",
        "lab3-page": "labs-layout",
      },
      "kambaz-overview": { landing: "kambaz-landing" },
      "kambaz-account": {
        "signin-live": "kambaz-signin",
        "signup-live": "kambaz-signup",
        "profile-live": "kambaz-profile",
        "account-layout-live": "kambaz-account-nav",
      },
      "kambaz-dashboard": { "dashboard-page-live": "kambaz-dashboard" },
      "kambaz-navigation": { "layout-live": "kambaz-navigation" },
      "kambaz-courses": { "layout-live": "kambaz-courses" },
      "kambaz-modules": {
        "modules-page-live": "kambaz-modules",
        "home-live": "kambaz-home",
      },
      "kambaz-assignments": {
        "await-params-live": "kambaz-assignments-step",
        "finished-live": "kambaz-assignments-finished",
        "editor-finished-live": "kambaz-assignment-editor",
      },
      "css-intro": {
        "style-attr": "css-style-attr",
        "import-live": "css-import",
        "id-live": "css-id-selectors",
        "class-live": "css-class-selectors",
        "structure-live": "css-structure-selectors",
      },
      "css-colors": {
        "fg-demo": "css-foreground",
        "bg-demo": "css-background",
      },
      "css-box-model": {
        "borders-demo": "css-borders",
        "padding-live": "css-padding",
        "margins-live": "css-margins",
        "box-model-demo": "css-box-model",
        "corners-live": "css-corners",
      },
      "css-size-and-position": {
        "dimensions-live": "css-dimensions",
        "display-demo": "css-display",
        "relative-live": "css-position-relative",
        "absolute-live": "css-position-absolute",
        "fixed-live": "css-position-fixed",
        "zindex-live": "css-zindex",
      },
      "css-media-queries": { demo: "css-media-queries" },
      "css-float": {
        "float-demo": "css-float",
        "grid-demo": "css-grid-layout",
      },
      "css-flex": {
        "row-live": "css-flex-row",
        "grow-live": "css-flex-grow",
        "pin-live": "css-flex-width",
      },
      "css-rotation": {
        rotate: "css-rotate",
        gradient: "css-gradient",
      },
      "react-icons": { "sampler-live": "react-icons" },
      "tailwind-spacing": { demo: "tw-spacing" },
      "tailwind-typography": { demo: "tw-typography" },
      "tailwind-colors": {
        demo: "tw-backgrounds",
      },
      "tailwind-filters-and-grid": {
        "filters-demo": "tw-filters",
        "flex-demo": "tw-flex",
        "grid-demo": "tw-grids",
      },
      "tailwind-responsive": {
        "breakpoint-demo": "tw-responsive-breakpoint",
        "show-hide-demo": "tw-responsive-show-hide",
        "flex-demo": "tw-responsive-flex",
        "grid-demo": "tw-responsive-grid",
        "spacing-demo": "tw-responsive-spacing",
        demo: "tw-responsive",
      },
      "kambaz-nav-styling": { demo: "kambaz-styled-nav" },
      "kambaz-dashboard-styling": { demo: "kambaz-styled-dashboard" },
      "kambaz-courses-styling": {
        "course-nav-demo": "kambaz-styled-course-nav",
        "modules-demo": "kambaz-styled-modules",
        "home-demo": "kambaz-styled-home",
      },
      "kambaz-assignments-styling": {
        "people-demo": "kambaz-styled-people",
        "assignments-demo": "kambaz-styled-assignments",
        "editor-live": "kambaz-styled-assignment-editor",
      },
      "kambaz-account-styling": { demo: "kambaz-styled-signin" },
      "intro-to-javascript": { "lab3-stub": "lab3-stub" },
      "variables-and-constants": { sample: "js-variables" },
      "variable-types": { sample: "js-variable-types" },
      "booleans-and-conditionals": {
        "boolean-sample": "js-booleans",
        "if-else": "js-if-else",
        ternary: "js-ternary",
        "output-if-else": "js-conditional-if-else",
        "output-inline": "js-conditional-inline",
      },
      "null-and-undefined": { sample: "js-null-undefined" },
      "javascript-functions": {
        legacy: "js-legacy-functions",
        arrow: "js-arrow-functions",
        implied: "js-implied-return",
        templates: "js-template-literals",
      },
      "javascript-arrays": {
        simple: "js-simple-arrays",
        index: "js-array-index",
        mutate: "js-array-add-remove",
      },
      "array-iteration": {
        "for-loop": "js-for-loops",
        map: "js-map",
      },
      "array-search": {
        find: "js-find",
        "find-index": "js-find-index",
        filter: "js-filter",
        booleans: "js-includes-some-every",
      },
      "reduce-and-json": {
        reduce: "js-reduce",
        json: "js-json-stringify",
      },
      "javascript-objects": { house: "js-house" },
      "spread-and-destructuring": {
        spread: "js-spreader",
        destruct: "js-destructing",
        "fn-destruct": "js-function-destructing",
        "destructing-imports": "js-destructing-imports",
      },
      "optional-chaining": { sample: "js-optional-chaining" },
      "typescript-types": {
        annotations: "ts-type-annotations",
        "object-types": "ts-object-types",
        interfaces: "ts-interfaces",
        unions: "ts-union-types",
        enums: "ts-enums",
        functions: "ts-function-types",
        props: "ts-typed-props",
        narrowing: "ts-narrowing",
        "any-unknown": "ts-any-vs-unknown",
        utility: "ts-utility-types",
      },
      "dynamic-styling": {
        classes: "js-classes",
        styles: "js-styles",
      },
      "client-and-server": {
        client: "js-client-component",
        server: "js-server-component",
        "pathname": "lab3-pathname",
        "search-params": "lab3-search-params",
        "window": "lab3-window",
        "geolocation": "lab3-geolocation",
        "map": "lab3-map",
        "client-ip": "lab3-client-ip",
        "server-time": "lab3-server-time",
        "os": "lab3-os",
        "env": "lab3-env",
        "request-headers": "lab3-request-headers",
        "weather": "lab3-weather",
        "visit-counter": "lab3-visit-counter",
        "child-process": "lab3-child-process",
      },
      "parameterizing-components": {
        add: "js-add",
        square: "js-square",
        highlight: "js-highlight",
        "box-demo": "js-children-box",
        "box-model": "js-children-box-model",
        "nesting-order": "js-children-nesting-order",
        "card-demo": "js-children-card",
      },
      "path-params-and-todos": {
        "path-links": "js-path-parameters",
        "todo-list": "js-todo-list",
      },
      "kambaz-database": { nav: "kambaz-links-nav" },
      "kambaz-dashboard-data": { page: "kambaz-ch3-dashboard" },
      "kambaz-courses-data": { "course-nav": "kambaz-styled-course-nav" },
      "kambaz-modules-data": { page: "kambaz-ch3-modules" },
      "kambaz-assignments-data": {
        list: "kambaz-ch3-assignments",
        people: "kambaz-ch3-people",
      },
      "click-events": {
        "lab4-stub": "lab4-stub",
        click: "click-event",
      },
      "passing-data-and-functions": {
        "passing-data": "passing-data",
        "passing-functions": "passing-functions",
      },
      "usestate-counter": {
        broken: "counter-broken",
        working: "counter",
      },
      "form-state-types": {
        boolean: "boolean-state",
        string: "string-state",
        date: "date-state",
        object: "object-state",
        array: "array-state",
      },
      "sharing-parent-child": { parent: "parent-child-state" },
      "prop-drilling-and-url": {
        drilling: "prop-drilling",
        "url-form": "url-encoding",
      },
      "react-context": { siblings: "context-counter" },
      "zustand-counter": { component: "zustand-counter" },
      "zustand-todos": { list: "zustand-todos" },
      "use-effect": { demo: "use-effect" },
      "kambaz-courses-store": {
        "why-not-local": "kambaz-ch4-course-form",
        store: "kambaz-courses-crud",
      },
      "kambaz-dashboard-crud": {
        purpose: "kambaz-ch4-course-form",
        add: "kambaz-courses-crud",
        delete: "kambaz-ch4-course-card",
        edit: "kambaz-courses-crud",
      },
      "kambaz-modules-store": {
        "editor-intro": "kambaz-ch4-module-editor",
        "controls-intro": "kambaz-ch4-modules-controls",
        "buttons-intro": "kambaz-ch4-module-row",
        page: "kambaz-ch4-modules",
        store: "kambaz-styled-modules",
      },
      "kambaz-account-context": {
        "signin-live": "kambaz-styled-signin",
      },
      "kambaz-account-pages": {
        profile: "kambaz-ch4-profile",
        signup: "kambaz-ch4-signup",
      },
      "kambaz-course-enrollments": {
        "enroll-card-intro": "kambaz-ch4-enroll-course-card",
        "enroll-dash-live": "kambaz-enrollments",
      },
      "kambaz-people-table": { "people-table-live": "kambaz-people-crud" },
      "lab5-env": { environment: "lab5-env" },
      "next-routes": {
        "hello-ui-live": "lab5-hello",
        "client-live": "lab5-calculator",
      },
      "kambaz-account-rest": { "signin-live": "kambaz-styled-signin" },
      "kambaz-courses-api": { client: "kambaz-styled-dashboard" },
      "mongo-apis": {
        "signin-live": "kambaz-styled-signin",
        "signup-live": "kambaz-ch4-signup",
        "people-table": "kambaz-people-table-file",
        "users-create": "lab6-users",
      },
      "kambaz-courses-db": { dashboard: "kambaz-styled-dashboard" },
      "kambaz-modules-db": { "modules-live": "kambaz-styled-modules" },
      "kambaz-enrollments-db": {
        people: "kambaz-styled-people",
      },
      "youtube-search": { field: "youtube-search" },
      "youtube-details": {
        embed: "youtube-details",
        "lesson-icon": "youtube-lesson",
      },
      "chatgpt-ui": {
        page: "openai-chat",
        "image-route": "openai-images",
        vision: "openai-vision",
      },
      "grok-chat": { "sparkle-button": "grok-sparkle", "title-sparkle-button": "grok-sparkle-title" },
      "grok-images": { "modules-ui": "grok-modules", "image-card": "grok-course-image" },
    } as const;
    const used = new Set<string>();
    for (const [slug, slides] of Object.entries(expected)) {
      for (const [id, embed] of Object.entries(slides)) {
        const liveSplit = getLectureDeck(slug)!.slides.some((row) => row.id === `${id}-live`);
        const slide = findSlide(slug, liveSplit ? `${id}-live` : id);
        assert.equal(slide.embed, embed);
        assert.equal(slide.imageSrc, undefined);
        assert.ok((LECTURE_EMBED_IDS as readonly string[]).includes(embed));
        used.add(embed);
      }
    }
    for (const deck of listLectureDecks()) {
      for (const slide of deck.slides) {
        if (slide.embed) used.add(slide.embed);
      }
    }
    assert.deepEqual(
      [...LECTURE_EMBED_IDS].sort(),
      [...used].sort(),
      "every embed id should be wired to a slide",
    );
  });

  it("authors Installing Node.js on the block slide model", () => {
    const deck = getLectureDeck("installing-nodejs");
    assert.ok(deck);
    assert.equal(deckUsesBlockModel(deck.slides), true);
    const hello = findSlide("installing-nodejs", "hello-js");
    assert.equal(isBlockSlide(hello), true);
    const adapted = toBlockSlide(findSlide("html-and-dom", "hello-html"));
    assert.equal(adapted.blocks.some((block) => block.type === "code"), true);
    assert.equal(adapted.blocks.some((block) => block.type === "component"), true);
  });

  it("summarizes Installing Node.js as install + hello.js, not Express", () => {
    const item = getLecture("installing-nodejs");
    assert.ok(item);
    assert.match(item.summary, /hello\.js/);
    assert.match(item.summary, /Node/);
    assert.doesNotMatch(item.summary, /Express/i);
    assert.doesNotMatch(item.summary, /4000/);
    assert.equal(item.bookHref, "/2026/fall/webdev/book/ch1#sec-1-2-1");
    const text = slideText("installing-nodejs");
    assert.match(text, /localhost:4000\/hello/);
  });

  it("keeps Node deck evergreen and uses kambaz spelling", () => {
    const text = slideText("installing-nodejs");
    assert.match(text, /mkdir -p webdev/);
    assert.match(text, /kambaz-node-server-app/);
    assert.match(text, /localhost:4000\/hello/);
    assert.doesNotMatch(text, /Fall 2026/);
    assert.doesNotMatch(text, /2026\/fall\/webdev/);
    assert.doesNotMatch(text, /Winter 2034/);
    assert.doesNotMatch(text, /kanbas/);
    assert.doesNotMatch(text, /kanbaz-node/);
  });

  it("omits semester and course-section strings from authored slides", () => {
    for (const deck of listLectureDecks()) {
      const text = slideText(deck.slug);
      assert.doesNotMatch(text, /Fall 20\d\d/);
      assert.doesNotMatch(text, /Winter 20\d\d/);
      assert.doesNotMatch(text, /CS 4550/);
      assert.doesNotMatch(text, /CS 5610/);
      assert.doesNotMatch(text, /2026\/fall/);
      assert.doesNotMatch(text, /Kanbas/);
      assert.doesNotMatch(text, /HashRouter/);
      assert.doesNotMatch(text, /src\/Kanbas/);
      assert.doesNotMatch(text, /Jose Annunziato/, deck.slug);
      assert.doesNotMatch(text, /OFFICE HOURS/, deck.slug);
      assert.doesNotMatch(text, /\bgraders?\b/i, deck.slug);
      assert.doesNotMatch(text, /\bTAs\b/, deck.slug);
      assert.doesNotMatch(text, /\b12\/7\b/, deck.slug);
      assert.doesNotMatch(text, /this week/i, deck.slug);
      assert.doesNotMatch(text, /this semester/i, deck.slug);
      assert.doesNotMatch(text, /before you submit/i, deck.slug);
      assert.doesNotMatch(text, /not graded/i, deck.slug);
      assert.doesNotMatch(text, /help us test your work/i, deck.slug);
    }
  });

  it("rewrites deploy notes to Vercel and not Netlify", () => {
    const text = slideText("deploying-to-vercel");
    assert.match(text, /Vercel/);
    assert.match(text, /Deployment Protection/);
    assert.match(text, /Vercel Authentication/);
    assert.match(text, /webdev-client/);
    assert.doesNotMatch(text, /kambaz-next-js/);
    assert.doesNotMatch(text, /netlify\.com/i);
    assert.doesNotMatch(text, /Netlify/);
    assert.doesNotMatch(text, /Deploy to Netlify/);
    assert.doesNotMatch(text, /kanbas/);
    assert.doesNotMatch(text, /Push to update/);
    assert.doesNotMatch(text, /Install Vercel on GitHub/);
    assert.doesNotMatch(text, /OFFICE HOURS/);
    assert.doesNotMatch(text, /\bBREAK\b/);
    assert.doesNotMatch(text, /Jose Annunziato/);
    assert.doesNotMatch(text, /TAs and instructors/);
  });

  it("names the GitHub repo webdev-client", () => {
    const text = slideText("commit-to-github");
    assert.match(text, /webdev-client/);
    assert.match(text, /node_modules/);
    assert.match(text, /git push -u origin main/);
    assert.doesNotMatch(text, /kambaz-next-js/);
    assert.doesNotMatch(text, /kanbas/);
    assert.doesNotMatch(text, /kanbaz/);
  });

  it("keeps the student project name webdev-client on lecture slides and mocks", () => {
    for (const deck of listLectureDecks()) {
      assert.doesNotMatch(slideText(deck.slug), /kambaz-next-js/, deck.slug);
      const lecture = getLecture(deck.slug);
      assert.ok(lecture);
      assert.doesNotMatch(lecture.summary, /kambaz-next-js/, deck.slug);
    }
    const creating = slideText("creating-a-nextjs-react-application");
    assert.match(creating, /npx create-next-app@16.3 webdev-client/);
    assert.match(creating, /cd webdev-client/);
    const diagrams = join(process.cwd(), "app/slides/_components/diagrams");
    for (const file of sourceFilesUnder(diagrams)) {
      assert.doesNotMatch(readFileSync(file, "utf8"), /kambaz-next-js/, file);
    }
  });

  it("teaches Chapter 1 HTML topics in the Lecture 2 decks", () => {
    const html = slideText("html-and-dom");
    assert.match(html, /HyperText Markup Language|HTML = HyperText/);
    assert.match(html, /DOCTYPE/);
    assert.match(html, /hello\.html/);
    assert.match(html, /<!--/);
    assert.match(html, /\{\/\*/);
    assert.match(html, /Window/);
    assert.match(html, /wd-lab1/);

    const headings = slideText("headings-and-paragraphs");
    assert.match(headings, /h1/);
    assert.match(headings, /wd-h-tag/);
    assert.match(headings, /wd-p-2/);
    assert.match(headings, /wd-p-4/);

    const lists = slideText("lists-and-tables");
    assert.match(lists, /wd-pancakes/);
    assert.match(lists, /wd-tables/);
    assert.match(lists, /colSpan/);
    assert.match(lists, /not layout|not a layout/i);
    const quizTable = findSlide("lists-and-tables", "quiz-table");
    const quizCode = lectureSlideCodeBlocks(quizTable).map((block) => block.code).join("\n");
    const tablesSource = readFileSync(
      join(process.cwd(), "app/labs/lab1/Tables.tsx"),
      "utf8",
    ).trim();
    assert.equal(quizCode.trim(), tablesSource);
    assert.match(quizCode, /<th align="center">Date<\/th>/);
    assert.match(quizCode, /colSpan=\{3\}/);
    assert.doesNotMatch(quizCode, /colSpan=\{2\}/);

    const forms = slideText("web-forms");
    assert.match(forms, /defaultValue/);
    assert.match(forms, /htmlFor/);
    assert.match(forms, /type="file"/);
    assert.match(forms, /radio-genre/);
    assert.match(forms, /preventDefault/);
    assert.doesNotMatch(forms, /Fall 2026/);

    const anchors = slideText("anchors");
    assert.match(anchors, /wd-lipsum/);
    assert.match(anchors, /mailto:/);
    assert.match(anchors, /tel:/);
    assert.match(anchors, /#wd-anchor-bottom/);

    const spa = slideText("single-page-navigation");
    assert.match(spa, /next\/link/);
    assert.match(spa, /History API/);
    assert.match(spa, /layout\.tsx/);
    assert.match(spa, /app\/labs\/page\.tsx/);
    assert.match(spa, /TOC\.tsx/);
    assert.match(spa, /app\/labs\/lab2\/page\.tsx/);
    assert.match(spa, /app\/labs\/lab3\/page\.tsx/);
    assert.match(spa, /\(kambaz\)/);
    assert.match(spa, /#\/lab1/);
    const tocSlide = findSlide("single-page-navigation", "labs-index-toc");
    const tocFiles = lectureSlideCodeBlocks(tocSlide).map((block) => block.file);
    assert.ok(tocFiles.includes("app/labs/page.tsx"));
    assert.ok(tocFiles.includes("app/labs/TOC.tsx"));
  });

  it("teaches Chapter 1 Kambaz A1 screens in the Lecture 3 decks", () => {
    const overview = slideText("kambaz-overview");
    assert.match(overview, /app\/\(kambaz\)\/page\.tsx/);
    assert.match(overview, /wd-kambaz/);
    assert.match(overview, /wd-kambaz-link/);
    assert.match(overview, /href="\/labs" id="wd-home-link"/);
    assert.match(overview, /next\/navigation/);
    assert.match(overview, /redirect\("\/account\/signin"\)/);
    assert.doesNotMatch(overview, /HashRouter/);
    assert.doesNotMatch(overview, /src\/Kanbas/);
    assert.doesNotMatch(overview, HOME_LABS_AS_LAB1);

    const account = slideText("kambaz-account");
    assert.match(account, /wd-signin-screen/);
    assert.match(account, /wd-signin-btn/);
    assert.match(account, /\/account\/signin/);
    assert.match(account, /wd-password-verify/);
    assert.match(account, /wd-firstname/);
    assert.match(account, /wd-kambaz-account/);
    assert.match(account, /app\/\(kambaz\)\/account\/layout\.tsx/);
    assert.doesNotMatch(account, /next\/dist\/client/);
    assert.doesNotMatch(account, /href=\{?"signin"/);

    const dashboard = slideText("kambaz-dashboard");
    assert.match(dashboard, /CourseCard/);
    assert.match(dashboard, /next\/image/);
    assert.match(dashboard, /\/courses\/\$\{id\}\/home/);
    assert.match(dashboard, /wd-dashboard/);
    assert.match(dashboard, /Published Courses \(3\)/);
    assert.match(dashboard, /wd-signin-btn/);
    assert.doesNotMatch(dashboard, /#\/Kanbas/);

    const navigation = slideText("kambaz-navigation");
    assert.match(navigation, /wd-kambaz-navigation/);
    assert.match(navigation, /wd-neu-link/);
    assert.match(navigation, /app\/not-found\.tsx/);
    assert.match(navigation, /wd-not-found-dashboard-link/);

    const courses = slideText("kambaz-courses");
    assert.match(courses, /\/courses\/\[cid\]\/home/);
    assert.match(courses, /wd-courses-navigation/);
    assert.match(courses, /await params/);
    assert.match(courses, /wd-course-people-link/);
    assert.match(courses, /people\/table/);

    const modules = slideText("kambaz-modules");
    assert.match(modules, /wd-modules/);
    assert.match(modules, /wd-module/);
    assert.match(modules, /LEARNING OBJECTIVES/);
    assert.match(modules, /import Module from "\.\/Module"/);
    assert.match(modules, /import Lesson from "\.\/Lesson"/);
    assert.match(modules, /app\/\(kambaz\)\/courses\/\[cid\]\/modules\/Lesson\.tsx/);
    assert.match(modules, /wd-course-status/);
    assert.match(modules, /import Modules from "\.\.\/modules\/page"/);
    const modulesCode = findSlide("kambaz-modules", "modules-page");
    assert.ok(
      lectureSlideCodeBlocks(modulesCode).some((block) =>
        block.code.includes("<Module title="),
      ),
    );
    const modulesDemo = findSlide("kambaz-modules", "modules-page-live");
    assert.equal(modulesDemo.embed, "kambaz-modules");
    assert.equal(lectureSlideCodeBlocks(modulesDemo).length, 0);

    const assignments = slideText("kambaz-assignments");
    assert.match(assignments, /wd-search-assignment/);
    assert.match(assignments, /wd-assignment-link/);
    assert.match(assignments, /AssignmentItem/);
    assert.match(assignments, /defaultValue/);
    assert.match(assignments, /wd-assignments-editor/);
    assert.match(assignments, /wd-cancel/);
    assert.doesNotMatch(assignments, /<a href="\/courses/);
  });

  it("labels Labs Home as wd-home-link in Chapter 1 teaching snippets", () => {
    const book = readFileSync(
      join(process.cwd(), "app/book/ch1/sections/KambazSections.tsx"),
      "utf8",
    );
    assert.match(book, /href="\/labs" id="wd-home-link"/);
    assert.doesNotMatch(book, HOME_LABS_AS_LAB1);

    const roots = [
      join(process.cwd(), "app/book/ch1"),
      join(process.cwd(), "lib/lectures/decks"),
    ];
    for (const root of roots) {
      for (const file of sourceFilesUnder(root)) {
        assert.doesNotMatch(
          readFileSync(file, "utf8"),
          HOME_LABS_AS_LAB1,
          `${file} must not put wd-lab1-link on the Home /labs link`,
        );
      }
    }

    for (const slug of [
      ...LECTURE_1_SLUGS,
      ...LECTURE_2_SLUGS,
      ...LECTURE_3_SLUGS,
    ]) {
      assert.doesNotMatch(slideText(slug), HOME_LABS_AS_LAB1, slug);
    }
  });

  it("shows book Canvas target screenshots before Ch1 Kambaz screen sequences", () => {
    const expected = {
      "kambaz-account": {
        "target-signin": "/images/book/kambaz/account-signin.png",
        "target-profile": "/images/book/kambaz/account-profile.png",
      },
      "kambaz-dashboard": {
        "target-dashboard": "/images/book/kambaz/dashboard.png",
      },
      "kambaz-navigation": {
        "target-navigation": "/images/book/kambaz/navigation.png",
      },
      "kambaz-courses": {
        "target-course-nav": "/images/book/kambaz/course-navigation.png",
      },
      "kambaz-modules": {
        "target-modules": "/images/book/kambaz/modules.png",
        "target-home": "/images/book/kambaz/home.png",
      },
      "kambaz-assignments": {
        "target-assignments": "/images/book/kambaz/assignments.png",
        "target-editor": "/images/book/kambaz/assignment-editor.png",
      },
    } as const;

    for (const [slug, slides] of Object.entries(expected)) {
      const deck = getLectureDeck(slug);
      assert.ok(deck);
      const ids = deck.slides.map((slide) => slide.id);
      for (const [id, src] of Object.entries(slides)) {
        const slide = findSlide(slug, id);
        assert.equal(slide.imageSrc, src);
        assert.ok(isBookKambazTargetSrc(slide.imageSrc));
        assert.equal(slide.embed, undefined);
        assert.ok(
          existsSync(join(process.cwd(), "public", src.replace(/^\//, ""))),
          `${src} should exist`,
        );
        const targetIndex = ids.indexOf(id);
        const liveId = {
          "target-signin": "signin-live",
          "target-profile": "profile-live",
          "target-dashboard": "dashboard-page-live",
          "target-navigation": "layout-live",
          "target-course-nav": "layout-live",
          "target-modules": "modules-page-live",
          "target-home": "home-live",
          "target-assignments": "finished-live",
          "target-editor": "editor-finished-live",
        }[id];
        assert.ok(liveId);
        assert.ok(
          targetIndex < ids.indexOf(liveId),
          `${slug} ${id} should appear before ${liveId}`,
        );
      }
    }
  });

  it("splits Ch1 Kambaz code and live demos onto adjacent slides", () => {
    const pairs = [
      ["kambaz-account", "signin", "signin-live"],
      ["kambaz-account", "signup", "signup-live"],
      ["kambaz-account", "profile", "profile-live"],
      ["kambaz-account", "account-layout", "account-layout-live"],
      ["kambaz-dashboard", "dashboard-page", "dashboard-page-live"],
      ["kambaz-navigation", "layout", "layout-live"],
      ["kambaz-courses", "layout", "layout-live"],
      ["kambaz-modules", "modules-page", "modules-page-live"],
      ["kambaz-modules", "home", "home-live"],
      ["kambaz-assignments", "await-params", "await-params-live"],
      ["kambaz-assignments", "finished", "finished-live"],
      ["kambaz-assignments", "editor-finished", "editor-finished-live"],
      ["kambaz-assignments-styling", "editor", "editor-live"],
    ] as const;

    for (const [slug, codeId, liveId] of pairs) {
      const deck = getLectureDeck(slug);
      assert.ok(deck);
      const ids = deck.slides.map((slide) => slide.id);
      const code = findSlide(slug, codeId);
      const live = findSlide(slug, liveId);
      assert.ok(lectureSlideCodeBlocks(code).length > 0, `${slug} ${codeId} needs code`);
      assert.equal(code.embed, undefined, `${slug} ${codeId} should not share an embed`);
      assert.ok(live.embed, `${slug} ${liveId} needs a live embed`);
      assert.equal(lectureSlideCodeBlocks(live).length, 0, `${slug} ${liveId} is demo-only`);
      assert.equal(ids.indexOf(liveId), ids.indexOf(codeId) + 1);
    }
  });

  it("teaches Chapter 2 CSS topics in the Lecture 4 decks", () => {
    const intro = slideText("css-intro");
    assert.match(intro, /backgroundColor/);
    assert.match(intro, /import "\.\/index\.css"/);
    assert.match(intro, /wd-id-selector-1/);
    assert.match(intro, /wd-class-selector/);
    assert.match(intro, /\.wd-selector-1 \.wd-selector-3/);
    assert.match(intro, /Specificity/);
    assert.doesNotMatch(intro, /Bootstrap/);

    const colors = slideText("css-colors");
    assert.match(colors, /wd-fg-color-blue/);
    assert.match(colors, /wd-bg-color-yellow/);
    assert.match(colors, /#7070ff/);
    assert.match(colors, /ForegroundColors\.tsx/);
    assert.match(colors, /BackgroundColors\.tsx/);

    const box = slideText("css-box-model");
    assert.match(box, /wd-border-fat/);
    assert.match(box, /wd-padded-top-left/);
    assert.match(box, /wd-margin-bottom/);
    assert.match(box, /border-box/);
    assert.match(box, /content-box/);
    assert.match(box, /wd-rounded-corners-top/);
    const layers = findSlide("css-box-model", "layers");
    assert.equal(layers.diagram, "box-model");

    const size = slideText("css-size-and-position");
    assert.match(size, /wd-dimension-portrait/);
    assert.match(size, /inline-block/);
    assert.match(size, /wd-pos-relative-nudge-down-right/);
    assert.match(size, /wd-pos-absolute-10-10/);
    assert.match(size, /wd-pos-fixed/);
    assert.match(size, /wd-zindex-bring-to-front/);

    const mq = slideText("css-media-queries");
    assert.equal(
      slideBullets("css-media-queries", "purpose")?.[2],
      "A **breakpoint** is a viewport width at which styles change, for example through a media query.",
    );
    assert.match(mq, /@media/);
    assert.match(mq, /750px/);
    assert.match(mq, /MediaQueriesDemo\.tsx/);
    assert.match(mq, /MediaQueriesDemo\.css/);
    assert.doesNotMatch(mq, /@screen-sm-min/);
    // Tailwind breakpoint prefixes are defined in tailwind-responsive, not Lecture 4.
    assert.doesNotMatch(mq, /`(?:sm|md|lg|xl|2xl):/);
    assert.doesNotMatch(mq, /min-width: 576px/);

    const float = slideText("css-float");
    assert.equal(
      slideBullets("css-float", "classes")?.[0],
      "A length in **rem** is relative to the root font size, usually 16px, so 2rem = 32px.",
    );
    assert.match(float, /wd-float-left/);
    assert.match(float, /wd-float-done/);
    assert.match(float, /wd-float-divs/);
    assert.match(float, /STARSHIP/);
    assert.match(float, /staradvertiser/i);
    assert.match(float, /wd-grid-col-half-page/);
    assert.match(float, /wd-grid-col-left-sidebar/);
    assert.doesNotMatch(float, /googleusercontent/i);

    const flex = slideText("css-flex");
    assert.match(flex, /wd-flex-row-container/);
    assert.match(flex, /wd-flex-grow-1/);
    assert.match(flex, /wd-width-110px/);
    assert.match(flex, /Flex\.tsx/);

    const rotation = slideText("css-rotation");
    assert.match(rotation, /transform: rotate/);
    assert.match(rotation, /linear-gradient/);
    assert.match(rotation, /radial-gradient/);
    assert.match(rotation, /Optional extras after flex and media queries/);
    assert.doesNotMatch(rotation, /Not required for Lab 2/);
    assert.doesNotMatch(rotation, /graded path/);
  });

  it("teaches Chapter 2 Tailwind and Kambaz styling after Lecture 4", () => {
    const icons = slideText("react-icons");
    assert.match(icons, /npm install react-icons/);
    assert.match(icons, /ReactIconsSampler/);
    assert.match(icons, /react-icons\/fa/);
    assert.match(icons, /text-3xl/);
    assert.doesNotMatch(icons, /kit\.fontawesome/);
    // The sampler imports utilities.css, so a slide must create it first (book §2.2).
    const iconIds = getLectureDeck("react-icons")!.slides.map((slide) => slide.id);
    assert.ok(iconIds.indexOf("utilities-css") > iconIds.indexOf("install"));
    assert.ok(iconIds.indexOf("utilities-css") < iconIds.indexOf("sampler"));
    const utilitiesCss = findSlide("react-icons", "utilities-css");
    assert.equal(utilitiesCss.codeFile, "app/labs/lab2/tailwind/utilities.css");
    assert.equal(
      utilitiesCss.code,
      bookCodeBlock(
        "app/book/ch2/sections/IconsAndTailwind.tsx",
        "Tailwind utilities",
        "app/labs/lab2/tailwind/utilities.css",
      ),
    );
    assert.match(findSlide("react-icons", "sampler").code ?? "", /^import "@\/app\/labs\/lab2\/tailwind\/utilities\.css";/);
    assert.match(slideBullets("react-icons", "utilities-css")?.join("\n") ?? "", /\*\*Preflight\*\*/);
    assert.match(slideBullets("react-icons", "utilities-css")?.join("\n") ?? "", /\*\*utilities\*\*/);
    // §2.3.7's finished Lab 2 page, split at its blank lines, closes Lecture 6.
    const finishedIds = [
      "lab2-final-imports",
      "lab2-final-intro",
      "lab2-final-selectors",
      "lab2-final-structure",
      "lab2-final-samples",
    ];
    const finished = finishedIds.map((id) => {
      const slide = findSlide("tailwind-filters-and-grid", id);
      assert.equal(slide.codeFile, "app/labs/lab2/page.tsx");
      assert.ok(slide.title.length <= 42);
      return slide.code ?? "";
    });
    assert.equal(
      finished.join("\n\n"),
      bookCodeBlock("app/book/ch2/sections/IconsAndTailwind.tsx", "Lab2 (finished)", "app/labs/lab2/page.tsx"),
    );
    const gridIds = getLectureDeck("tailwind-filters-and-grid")!.slides.map((slide) => slide.id);
    // Each part may be preceded by its explanation slide (`-intro`).
    assert.deepEqual(idsWithoutIntros("tailwind-filters-and-grid").slice(-6), [...finishedIds, "next-up"]);
    assert.match(findSlide("css-size-and-position", "absolute-tsx").code ?? "", /<br \/><br \/>/);

    const intro = slideText("tailwind-intro");
    assert.match(intro, /@import "tailwindcss"/);
    assert.match(intro, /app\/labs\/lab2\/tailwind\/index\.css/);
    assert.match(intro, /Preflight/);
    assert.match(intro, /create-next-app/);
    assert.match(intro, /\/labs\/lab2\/tailwind/);
    assert.doesNotMatch(intro, /npm install bootstrap/i);
    assert.doesNotMatch(intro, /from ["']react-bootstrap["']/);

    const spacing = slideText("tailwind-spacing");
    assert.match(spacing, /TailwindSpacing/);
    assert.match(spacing, /mb-4/);
    assert.match(spacing, /ms-4 me-8/);
    assert.match(spacing, /import TailwindSpacing from "\.\/TailwindSpacing"/);
    assert.match(spacing, /render the component under the heading/);

    const type = slideText("tailwind-typography");
    assert.match(type, /TailwindTypography/);
    assert.match(type, /text-sm/);
    assert.match(type, /font-black/);
    assert.match(type, /import TailwindTypography from "\.\/TailwindTypography"/);
    assert.match(type, /after `TailwindSpacing`/);

    const colors = slideText("tailwind-colors");
    assert.match(colors, /Shades: 50, 100, 200 … 900, 950 \(lightest to darkest\)/);
    assert.doesNotMatch(colors, /steps of 100/);
    assert.match(colors, /bg-red-500/);
    assert.match(colors, /yellow-500/);
    assert.match(colors, /import TailwindBackgroundColors from "\.\/TailwindBackgroundColors"/);
    assert.doesNotMatch(colors, /TailwindFilters/);

    const flexGrid = slideText("tailwind-filters-and-grid");
    assert.match(flexGrid, /shrink-0/);
    assert.match(flexGrid, /blur-lg/);
    assert.match(flexGrid, /TailwindFilters/);
    assert.match(flexGrid, /grid-cols-4/);
    assert.match(flexGrid, /col-span-4/);
    assert.match(flexGrid, /wd-tailwind-grid-system/);
    assert.match(flexGrid, /import TailwindFilters from "\.\/TailwindFilters"/);
    assert.match(flexGrid, /after `TailwindResponsiveDesign`/);
    assert.match(flexGrid, /import TailwindGrids from "\.\/TailwindGrids"/);
    assert.match(flexGrid, /after `TailwindFilters`/);
    assert.doesNotMatch(flexGrid, /wd-flex-row-container/);

    const responsive = slideText("tailwind-responsive");
    assert.match(responsive, /md:flex/);
    assert.match(responsive, /TailwindResponsiveDesign/);
    assert.match(responsive, /TailwindResponsiveBreakpoint/);
    assert.match(responsive, /TailwindResponsiveShowHide/);
    assert.match(responsive, /TailwindResponsiveFlex/);
    assert.match(responsive, /TailwindResponsiveGrid/);
    assert.match(responsive, /TailwindResponsiveSpacingText/);
    assert.match(responsive, /mobile-first/i);
    assert.match(responsive, /40rem \(640px\)/);
    assert.match(responsive, /96rem \(1536px\)/);
    assert.match(responsive, /md:max-w-2xl/);
    assert.match(responsive, /md:shrink-0/);
    assert.match(responsive, /flex-direction/);
    assert.match(responsive, /CSS Grid/);
    assert.match(responsive, /usually 16px, so 48rem is 768px/);
    assert.match(responsive, /As with media queries/);
    assert.match(responsive, /viewport width at which styles change/);
    assert.doesNotMatch(responsive, /for example through a media query/);
    assert.match(responsive, /minimum height of 14rem/);
    const responsiveIds = getLectureDeck("tailwind-responsive")!.slides.map((slide) => slide.id);
    assert.equal(responsiveIds[responsiveIds.indexOf("intro") + 1], "prefixes");
    assert.equal(responsiveIds[responsiveIds.indexOf("prefixes") + 1], "prefix-ruler");
    assert.ok(responsiveIds.indexOf("prefix-ruler") < responsiveIds.indexOf("breakpoint-tsx"));
    assert.equal(findSlide("tailwind-responsive", "prefix-ruler").diagram, "tailwind-breakpoints");
    assert.doesNotMatch(
      slideBullets("tailwind-responsive", "intro")?.join("\n") ?? "",
      /md:/,
    );
    assert.doesNotMatch(
      slideBullets("tailwind-responsive", "widths")?.join("\n") ?? "",
      /40rem \(640px\)/,
    );
    const cardIds = ["tsx", "card-frame", "card-image", "card-text", "demo"];
    const cardAt = responsiveIds.indexOf("tsx");
    assert.deepEqual(responsiveIds.slice(cardAt, cardAt + cardIds.length), cardIds);
    assert.equal(findSlide("tailwind-responsive", "tsx").code, undefined);
    const cardParts = ["card-frame", "card-image", "card-text"].map((id) => {
      const slide = findSlide("tailwind-responsive", id);
      assert.equal(slide.codeFile, "app/labs/lab2/tailwind/TailwindResponsiveDesign.tsx");
      assert.equal(slide.codeHighlightLines, undefined);
      assert.equal(slide.codeAddedLines, undefined);
      assert.ok(slide.title.length <= 42);
      return slide.code ?? "";
    });
    const cardSource = readFileSync(
      join(process.cwd(), "app/labs/lab2/tailwind/TailwindResponsiveDesign.tsx"),
      "utf8",
    );
    assert.equal(cardParts.join("\n").trim(), cardSource.trim());
    assert.deepEqual(findSlide("tailwind-responsive", "page").codeAddedLines, [
      [5, 10],
      22,
      24,
      26,
      28,
      30,
      32,
    ]);
    assert.deepEqual(findSlide("tailwind-spacing", "page").codeAddedLines, [1, 4]);
    assert.deepEqual(findSlide("tailwind-typography", "page").codeAddedLines, [1, [4, 5]]);
    assert.deepEqual(findSlide("tailwind-colors", "page").codeAddedLines, [1, 5]);
    assert.deepEqual(findSlide("tailwind-filters-and-grid", "filters-page").codeAddedLines, [1, 5]);
    assert.deepEqual(findSlide("tailwind-filters-and-grid", "grids-page").codeAddedLines, [1, 5]);
    assert.doesNotMatch(responsive, /TailwindFilters|TailwindGrids/);
    assert.doesNotMatch(responsive, /gutter/i);
    assert.doesNotMatch(responsive, /Bootstrap/);

    const shell = slideText("kambaz-styling");
    assert.match(shell, /tailwindcss\/theme/);
    assert.match(shell, /tailwindcss\/utilities/);
    assert.match(shell, /kambaz\.css/);
    assert.match(shell, /wd-main-content-offset/);
    assert.match(shell, /font-sans/);
    assert.doesNotMatch(shell, /labs\/lab2\/tailwind\/utilities\.css/);
    // Step 2 adds to Step 1's file; replacing it would drop the Tailwind imports.
    assert.match(slideBullets("kambaz-styling", "kambaz-css")?.[0] ?? "", /\*\*Append\*\*/);

    const nav = slideText("kambaz-nav-styling");
    assert.match(nav, /wd-kambaz-navigation/);
    assert.match(nav, /hidden md:block/);
    assert.match(nav, /FaRegCircleUser/);
    assert.match(nav, /margin-left: 120px/);

    const dash = slideText("kambaz-dashboard-styling");
    assert.match(dash, /CourseCard/);
    assert.match(dash, /wd-dashboard-courses/);
    assert.match(dash, /sm:grid-cols-2/);
    assert.match(dash, /Published Courses \(3\)/);
    assert.doesNotMatch(dash, /Bootstrap/);
    assert.doesNotMatch(dash, /react-bootstrap/i);
    assert.doesNotMatch(dash, /\bd-flex\b/);

    const courses = slideText("kambaz-courses-styling");
    assert.match(courses, /wd-courses-navigation/);
    assert.match(courses, /list-group-item/);
    assert.match(courses, /kambaz\.css/);
    assert.match(courses, /FaCheckCircle className="text-green-600"/);
    assert.doesNotMatch(courses, /GreenCheckmark/);
    assert.match(courses, /hidden lg:block/);
    assert.match(courses, /wd-course-status/);
    assert.doesNotMatch(courses, /react-bootstrap/i);
    assert.doesNotMatch(courses, /\bd-flex\b/);
    // Chapter 2 Kambaz slides copy the book listings exactly (split at natural boundaries).
    const KAMBAZ_BOOK = "app/book/ch2/sections/KambazStyling.tsx";
    const joinedCode = (deck: string, ids: string[], file: string) =>
      ids
        .map((id) => {
          const slide = findSlide(deck, id);
          assert.equal(slide.codeFile, file, `${deck} ${id}`);
          assert.ok(slide.title.length <= 42, `${deck} ${id}`);
          return slide.code ?? "";
        })
        .join("\n");
    // §2.4.4 shows the full Modules page right after the toolbar; it carries the list styles.
    const modulesFile = "app/(kambaz)/courses/[cid]/modules/page.tsx";
    assert.equal(
      joinedCode("kambaz-courses-styling", ["modules-page", "modules-list"], modulesFile),
      bookCodeBlock(KAMBAZ_BOOK, "Modules page", modulesFile),
    );
    assert.match(
      findSlide("kambaz-courses-styling", "modules-list").code ?? "",
      /^ {6}<ul id="wd-modules" className="m-0 list-none p-0">/,
    );
    assert.deepEqual(findSlide("kambaz-courses-styling", "modules-list").codeAddedLines, [1, 12, 14]);
    assert.equal(findSlide("kambaz-courses-styling", "toolbar").codeHighlightLines, undefined);
    assert.equal(findSlide("kambaz-courses-styling", "toolbar").codeAddedLines, undefined);
    const coursesIds = idsWithoutIntros("kambaz-courses-styling");
    const toolbarAt = coursesIds.indexOf("toolbar");
    assert.deepEqual(coursesIds.slice(toolbarAt, toolbarAt + 4), [
      "toolbar",
      "modules-page",
      "modules-list",
      "modules-demo",
    ]);
    // Course Navigation keeps the Chapter 1 order (Modules before Assignments).
    const courseNavFile = "app/(kambaz)/courses/[cid]/Navigation.tsx";
    const courseNav = joinedCode("kambaz-courses-styling", ["course-nav", "course-nav-rest"], courseNavFile);
    assert.equal(courseNav, bookCodeBlock(KAMBAZ_BOOK, "CourseNavigation", courseNavFile));
    assert.ok(courseNav.indexOf("wd-course-modules-link") < courseNav.indexOf("wd-course-assignments-link"));
    assert.match(slideBullets("kambaz-courses-styling", "course-nav")?.join("\n") ?? "", /use client/);
    const statusFile = "app/(kambaz)/courses/[cid]/home/Status.tsx";
    assert.equal(
      findSlide("kambaz-courses-styling", "status").code,
      bookCodeBlock(KAMBAZ_BOOK, "CourseStatus", statusFile),
    );
    const homeFile = "app/(kambaz)/courses/[cid]/home/page.tsx";
    assert.equal(
      findSlide("kambaz-courses-styling", "flex-layouts").codeBlocks?.find((block) => block.file === homeFile)?.code,
      bookCodeBlock(KAMBAZ_BOOK, "Home", homeFile),
    );
    // The full sidebar: NEU link, six tiles, white Account icon, no "use client".
    const navFile = "app/(kambaz)/Navigation.tsx";
    const sidebar = joinedCode(
      "kambaz-nav-styling",
      ["tsx", "neu-link", "account-dashboard", "courses-calendar", "inbox-labs"],
      navFile,
    );
    assert.equal(sidebar, bookCodeBlock(KAMBAZ_BOOK, "KambazNavigation", navFile));
    assert.doesNotMatch(sidebar, /use client/);
    assert.match(sidebar, /id="wd-neu-link"/);
    assert.match(sidebar, /<FaRegCircleUser className="inline-block text-3xl text-white" \/>/);
    assert.doesNotMatch(slideText("kambaz-nav-styling"), /Optional Northeastern/);

    const assignments = slideText("kambaz-assignments-styling");
    assert.match(assignments, /wd-people-table/);
    assert.match(assignments, /odd:bg-neutral-50/);
    assert.match(assignments, /wd-search-assignment/);
    assert.match(assignments, /AssignmentItem/);
    assert.match(assignments, /wd-assignments-editor/);
    assert.match(assignments, /wd-cancel/);

    const account = slideText("kambaz-account-styling");
    assert.match(account, /wd-signin-screen/);
    assert.match(account, /wd-signin-btn/);
    assert.match(account, /max-w-sm/);
    assert.match(account, /kambaz\.css/);
    assert.doesNotMatch(account, /HashRouter/);
    assert.doesNotMatch(account, /react-bootstrap/i);
    assert.doesNotMatch(account, /\bd-flex\b/);
  });

  it("teaches Chapter 3 JavaScript in the first Ch3 decks", () => {
    const intro = slideText("intro-to-javascript");
    assert.match(intro, /ECMAScript/);
    assert.match(intro, /TypeScript/);
    assert.match(intro, /wd-lab3/);
    assert.match(intro, /app\/labs\/lab3/);
    const lab3 = findSlide("intro-to-javascript", "lab3-stub");
    assert.equal(lab3.codeFile, "app/labs/lab3/page.tsx");
    assert.doesNotMatch(intro, /Zustand/);

    const vars = slideText("variables-and-constants");
    assert.match(vars, /functionScoped/);
    assert.match(vars, /VariablesAndConstants/);
    assert.match(vars, /wd-variables-and-constants/);

    const types = slideText("variable-types");
    assert.match(types, /typeof/);
    assert.match(types, /booleanVariable \+ ""/);
    assert.match(types, /wd-variable-types/);

    const cond = slideText("booleans-and-conditionals");
    assert.match(cond, /===/);
    assert.match(cond, /wd-boolean-variables/);
    assert.match(cond, /wd-if-else/);
    assert.match(cond, /loggedIn \? <p>Welcome<\/p>/);
    assert.match(cond, /Welcome If Else/);
    assert.match(cond, /Welcome Inline/);

    const empty = slideText("null-and-undefined");
    assert.match(empty, /typeof null/);
    assert.match(empty, /wd-null-undefined/);
    assert.match(empty, /String\(null\)/);

    const fns = slideText("javascript-functions");
    assert.match(fns, /function add/);
    assert.match(fns, /wd-legacy-functions/);
    assert.match(fns, /const subtract/);
    assert.match(fns, /=> a \* b/);
    assert.match(fns, /Welcome home/);
    assert.match(fns, /wd-template-literals/);

    const arrays = slideText("javascript-arrays");
    assert.match(arrays, /wd-simple-arrays/);
    assert.match(arrays, /indexOf/);
    assert.match(arrays, /numberArray1.push/);
    assert.match(arrays, /wd-adding-removing-from-arrays/);

    const iter = slideText("array-iteration");
    assert.match(iter, /toUpperCase/);
    assert.match(iter, /numberArray1.map/);
    assert.match(iter, /wd-map-function/);

    const search = slideText("array-search");
    assert.match(search, /wd-find-function/);
    assert.match(search, /findIndex/);
    assert.match(search, /wd-filter-function/);
    assert.match(search, /numbers.includes/);

    const json = slideText("reduce-and-json");
    assert.match(json, /numbers.reduce/);
    assert.match(json, /JSON.stringify\(squares\)/);

    const objects = slideText("javascript-objects");
    assert.match(objects, /wd-house/);
    assert.match(objects, /JSON.stringify\(house, null, 2\)/);
    assert.match(objects, /console.log/);

    const spread = slideText("spread-and-destructuring");
    assert.match(spread, /\[\.\.\.arr1, 4, 5, 6\]/);
    assert.match(spread, /const \{ name, age \} = person/);
    assert.match(spread, /export default Math/);

    const opt = slideText("optional-chaining");
    assert.match(opt, /house.address\?\.city/);
    assert.match(opt, /missing\?\.prop \?\? "n\/a"/);

    const styling = slideText("dynamic-styling");
    assert.match(styling, /wd-bg-\$\{color\}/);
    assert.match(styling, /backgroundColor/);
    assert.match(styling, /wd-classes/);

    const csr = slideText("client-and-server");
    assert.match(csr, /"use client"/);
    assert.match(csr, /usePathname/);
    assert.match(csr, /fs.readdirSync/);

    const props = slideText("parameterizing-components");
    assert.match(props, /<Add a=\{3\} b=\{4\} \/>/);
    assert.match(props, /wd-square/);
    assert.match(props, /wd-highlight/);

    const pathTodos = slideText("path-params-and-todos");
    assert.match(pathTodos, /useParams/);
    assert.match(pathTodos, /todos.json/);
    assert.match(pathTodos, /key=\{todo.title\}/);

    const db = slideText("kambaz-database");
    assert.match(db, /LINKS.map/);
    assert.match(db, /database\/index.ts/);
    assert.match(db, /import \* as db/);

    const dash = slideText("kambaz-dashboard-data");
    assert.match(dash, /db.courses/);
    assert.match(dash, /key=\{course._id\}/);
    assert.match(dash, /\/courses\/\$\{course._id\}\/home/);
    assert.match(dash, /course=\{course\}/);

    const courses = slideText("kambaz-courses-data");
    assert.match(courses, /courses.find/);
    assert.match(courses, /await params/);
    assert.match(courses, /course\?\.name/);

    const modules = slideText("kambaz-modules-data");
    assert.match(modules, /module.course === cid/);
    assert.match(modules, /lessons\?\.map/);

    const people = slideText("kambaz-assignments-data");
    assert.match(people, /assignment.course === cid/);
    assert.match(people, /assignment\?\.title \?\? ""/);
    assert.match(people, /enrollments.some/);
  });

  it("copies Chapter 3 book listings onto the matching slides", () => {
    const pairs = [
      ["variables-and-constants", "import-it", "app/book/ch3/sections/JsBasics.tsx", "Lab3 (after 3.2.1)"],
      ["kambaz-database", "redirect", "app/book/ch3/sections/KambazData.tsx", "Kambaz"],
      ["kambaz-database", "nav", "app/book/ch3/sections/KambazData.tsx", "KambazNavigation"],
      ["kambaz-courses-data", "layout", "app/book/ch3/sections/KambazData.tsx", "CoursesLayout"],
      ["kambaz-courses-data", "course-nav", "app/book/ch3/sections/KambazData.tsx", "CourseNavigation"],
      ["kambaz-courses-data", "breadcrumb", "app/book/ch3/sections/KambazData.tsx", "Breadcrumb"],
      ["kambaz-modules-data", "page", "app/book/ch3/sections/KambazData.tsx", "Modules"],
      ["kambaz-assignments-data", "list", "app/book/ch3/sections/KambazData.tsx", "Assignments"],
      ["kambaz-assignments-data", "editor", "app/book/ch3/sections/KambazData.tsx", "AssignmentEditor"],
      ["kambaz-assignments-data", "people", "app/book/ch3/sections/KambazData.tsx", "PeopleTable"],
      ["path-params-and-todos", "toc", "app/book/ch3/sections/StylingAndComponents.tsx", "TOC"],
      ["path-params-and-todos", "todos-json", "app/book/ch3/sections/StylingAndComponents.tsx", "todos"],
      ["path-params-and-todos", "lab3-complete", "app/book/ch3/sections/StylingAndComponents.tsx", "Lab3 (complete)"],
      ["spread-and-destructuring", "imports", "app/book/ch3/sections/DataStructures.tsx", "Math"],
      ["spread-and-destructuring", "destructing-imports", "app/book/ch3/sections/DataStructures.tsx", "DestructingImports"],
      ["optional-chaining", "sample", "app/book/ch3/sections/DataStructures.tsx", "OptionalChaining"],
    ] as const;

    for (const [slug, id, file, name] of pairs) {
      const slide = findSlide(slug, id);
      const book = bookCodeBlockByName(file, name);
      assert.equal(joinedListing(slug, id), book, `${slug}#${id} must match book ${name}`);
      const lineCount = (slide.code ?? "").split("\n").length;
      for (const line of expandLineMarks(slide.codeHighlightLines)) {
        assert.ok(
          line <= lineCount,
          `${slug}#${id} highlight line ${line} past ${lineCount}`,
        );
      }
    }

    const spreadIds = getLectureDeck("spread-and-destructuring")!.slides.map((slide) => slide.id);
    assert.ok(spreadIds.indexOf("imports") < spreadIds.indexOf("destructing-imports"));
    assert.equal(findSlide("spread-and-destructuring", "imports").embed, undefined);
    assert.equal(
      findSlide("spread-and-destructuring", "destructing-imports-live").embed,
      "js-destructing-imports",
    );

    const pathIds = getLectureDeck("path-params-and-todos")!.slides.map((slide) => slide.id);
    assert.ok(pathIds.indexOf("todo-item") < pathIds.indexOf("todos-json"));
    assert.ok(pathIds.indexOf("todos-json") < pathIds.indexOf("todo-list"));
    assert.ok(pathIds.indexOf("todo-list") < pathIds.indexOf("lab3-complete"));
    assert.ok(pathIds.indexOf("lab3-complete") < pathIds.indexOf("recap"));
    assert.equal(findSlide("path-params-and-todos", "lab3-complete").codeFile, "app/labs/lab3/page.tsx");

    // The one Lab 3 page import step comes right after the first demo (book order).
    for (const [slug, demo, page] of [
      ["variables-and-constants", "sample-live", "import-it"],
    ] as const) {
      const ids = getLectureDeck(slug)!.slides.map((slide) => slide.id);
      // Its explanation slide (`-intro`) sits between the demo and the code.
      assert.equal(ids.indexOf(`${page}-intro`), ids.indexOf(demo) + 1, `${slug}#${page}-intro follows ${demo}`);
      assert.equal(ids.indexOf(page), ids.indexOf(`${page}-intro`) + 1, `${slug}#${page} follows its intro`);
      assert.equal(findSlide(slug, page).codeFile, "app/labs/lab3/page.tsx");
    }

    const dbIds = getLectureDeck("kambaz-database")!.slides.map((slide) => slide.id);
    assert.ok(dbIds.indexOf("redirect") < dbIds.indexOf("nav"));
    assert.ok(dbIds.indexOf("client") < dbIds.indexOf("nav"));
    assert.ok(dbIds.indexOf("download-courses") < dbIds.indexOf("database"));

    // database/index.ts grows one import per section, like the book.
    const kambazData = readFileSync(
      join(process.cwd(), "app/book/ch3/sections/KambazData.tsx"),
      "utf8",
    );
    const indexSteps = [
      findSlide("kambaz-database", "database").code,
      findSlide("kambaz-modules-data", "modules-json").codeBlocks?.[1]?.code,
      findSlide("kambaz-assignments-data", "assignments-json").codeBlocks?.[1]?.code,
      findSlide("kambaz-assignments-data", "people-json").codeBlocks?.[1]?.code,
    ];
    assert.deepEqual(
      indexSteps.map((code) => code?.split("\n").length),
      [2, 3, 4, 6],
    );
    assert.equal(indexSteps[3], bookCodeBlockByName("app/book/ch3/sections/KambazData.tsx", "database"));
    for (const code of indexSteps) {
      assert.ok(kambazData.includes(`>{\`${code}\`}</CodeBlock>`), `book has index.ts step:\n${code}`);
    }
    for (const [slug, id, file] of [
      ["kambaz-database", "download-courses", "courses"],
      ["kambaz-modules-data", "modules-json", "modules"],
      ["kambaz-assignments-data", "assignments-json", "assignments"],
      ["kambaz-assignments-data", "people-json", "enrollments"],
    ] as const) {
      const slide = findSlide(slug, id);
      const curl = slide.code ?? slide.codeBlocks?.[0]?.code ?? "";
      const why = getLectureDeck(slug)!.slides.find((row) => row.id === `${id}-intro`) ?? slide;
      assert.ok(kambazData.includes(curl), `${slug}#${id} curl matches book`);
      assert.match(curl, new RegExp(`https://kambaz\\.dev/downloads/kambaz-database/${file}\\.json`));
      assert.match(
        (why.bullets ?? []).join("\n"),
        /\]\(https:\/\/kambaz\.dev\/downloads\/kambaz-database\//,
      );
    }
  });

  it("shows the Lab 3 page.tsx import once, plus the finished page", () => {
    // Jose (Oct 19): import-and-render is shown once at the start of the lab,
    // not after every component. Kept slides still match their book blocks.
    const kept = [
      ["variables-and-constants", "import-it", "app/book/ch3/sections/JsBasics.tsx", "Lab3 (after 3.2.1)"],
      ["javascript-objects", "console", "app/book/ch3/sections/DataStructures.tsx", "Lab3 (after 3.4.12)"],
      ["path-params-and-todos", "lab3-complete", "app/book/ch3/sections/StylingAndComponents.tsx", "Lab3 (complete)"],
    ] as const;
    const ch3Slides = CHAPTER_3_SLUGS.flatMap((slug) =>
      getLectureDeck(slug)!.slides.map((slide) => ({ slug, slide })),
    );
    for (const [slug, id, file, name] of kept) {
      const slide = findSlide(slug, id);
      assert.equal(slide.code, bookCodeBlockByName(file, name), `${slug}#${id} must match book ${name}`);
      assert.equal(slide.codeFile, "app/labs/lab3/page.tsx");
      assert.equal(slide.codeLanguage, "tsx");
      assert.ok(slide.title.length <= LECTURE_TITLE_MAX_CHARS);
      const lineCount = slide.code!.split("\n").length;
      for (const line of expandLineMarks(slide.codeAddedLines)) {
        assert.ok(line <= lineCount, `${slug}#${id} added line ${line} past ${lineCount}`);
      }
      // Define before use: each imported component has its own slide earlier.
      const at = ch3Slides.findIndex((row) => row.slug === slug && row.slide.id === id);
      for (const [, path] of slide.code!.matchAll(/^import \w+ from "\.\/([^"]+)";$/gm)) {
        const componentAt = ch3Slides.findIndex(
          (row) => row.slide.codeFile === `app/labs/lab3/${path}.tsx`,
        );
        assert.ok(componentAt >= 0 && componentAt < at, `${slug}#${id} imports ${path} before its slide`);
      }
    }
    // The first page.tsx slide in Lab 3 is import-it, and it states the pattern once.
    const firstPage = ch3Slides.find(
      (row) => row.slide.codeFile === "app/labs/lab3/page.tsx" && /^import \w+ from "\.\//m.test(row.slide.code ?? ""),
    );
    assert.equal(firstPage?.slide.id, "import-it");
    assert.match(
      (slideBullets("variables-and-constants", "import-it") ?? []).join("\n"),
      /rest of the lab, import and render each new component in `app\/labs\/lab3\/page\.tsx` the same way/,
    );
    // No per-component page steps remain, and nothing links to a removed one.
    const pageSlides = ch3Slides.filter((row) => row.slide.codeFile === "app/labs/lab3/page.tsx");
    assert.deepEqual(
      pageSlides.map((row) => row.slide.id).filter((id) => id !== "lab3-page"),
      ["lab3-stub", "import-it", "console", "lab3-complete"],
    );
    for (const { slug, slide } of ch3Slides) {
      assert.doesNotMatch(JSON.stringify(slide), /lab3-page-\d/, `${slug}#${slide.id} refers to a removed slide`);
    }
  });

  it("teaches Chapter 4 events, stores, and Kambaz state", () => {
    const clicks = slideText("click-events");
    assert.match(clicks, /"use client"/);
    assert.match(clicks, /wd-lab4/);
    assert.match(clicks, /onClick=\{hello\}/);
    assert.match(clicks, /wd-onclick-hello/);
    assert.doesNotMatch(clicks, /HashRouter/);

    const passing = slideText("passing-data-and-functions");
    assert.match(passing, /lifeIs\("Life is Good!"\)/);
    assert.match(passing, /theFunction/);
    assert.match(passing, /Hello from Lab 4/);
    const lab4Embeds = readFileSync(
      join(process.cwd(), "app/slides/_components/embeds/Lab4Embeds.tsx"),
      "utf8",
    );
    assert.match(lab4Embeds, /label="PassingFunctionsDemo\.tsx"/);

    const counter = slideText("usestate-counter");
    assert.match(counter, /useState\(7\)/);
    assert.match(counter, /let count = 7/);
    assert.match(counter, /setCount\(count \+ 1\)/);
    assert.match(counter, /wd-counter/);

    const forms = slideText("form-state-types");
    assert.match(forms, /wd-boolean-checkbox/);
    assert.match(forms, /setFirstName\(e.target.value\)/);
    assert.match(forms, /dateObjectToHtmlDateString/);
    assert.match(forms, /\.\.\.person/);
    assert.match(forms, /array.filter/);

    const sharing = slideText("sharing-parent-child");
    assert.match(sharing, /useState\(123\)/);
    assert.match(sharing, /setCounter=\{setCounter\}/);
    assert.match(sharing, /wd-child-state/);

    const drill = slideText("prop-drilling-and-url");
    assert.match(drill, /only forwards props/);
    assert.match(drill, /URLSearchParams/);
    assert.match(drill, /useSearchParams/);
    assert.match(drill, /encodeURIComponent/);

    const context = slideText("react-context");
    assert.match(context, /createContext/);
    assert.match(context, /useCounterContext/);
    assert.match(context, /CounterProvider/);
    assert.match(context, /do not put Kambaz courses/i);

    const zustand = slideText("zustand-counter");
    assert.match(zustand, /from "zustand"/);
    assert.match(zustand, /useCounterStore/);
    assert.match(zustand, /wd-zustand-up-click/);
    assert.match(zustand, /joke about bears/);
    assert.doesNotMatch(zustand, /Lecture \d+/);

    const todos = slideText("zustand-todos");
    assert.match(todos, /crypto.randomUUID/);
    assert.match(todos, /wd-zustand-todo-title/);
    assert.match(todos, /ZustandTodoItem/);

    const effect = slideText("use-effect");
    assert.match(effect, /useEffect/);
    assert.match(effect, /document.title/);
    assert.match(effect, /wd-use-effect/);

    const store = slideText("kambaz-courses-store");
    assert.match(store, /useCoursesStore/);
    assert.match(store, /coursesStore.ts/);
    assert.match(store, /emptyCourse/);

    const crud = slideText("kambaz-dashboard-crud");
    assert.match(crud, /wd-add-new-course-click/);
    assert.match(crud, /preventDefault/);
    assert.match(crud, /updateCourse\(course\)/);

    const modules = slideText("kambaz-modules-store");
    assert.match(modules, /ModuleEditor/);
    assert.match(modules, /wd-add-module-dialog/);
    assert.match(modules, /useModulesStore/);

    const account = slideText("kambaz-account-context");
    assert.match(account, /AccountProvider/);
    assert.match(account, /useAccountContext/);
    assert.match(account, /setCurrentUser/);
    assert.match(account, /users.json/);
  });

  it("teaches Chapter 5 HTTP, Lab 5, Next routes, and Kambaz APIs", () => {
    const http = slideText("http-server");
    assert.match(http, /webdev-server/);
    assert.match(http, /sibling/);
    assert.doesNotMatch(http, /Hello\.ts/);
    assert.match(http, /"type": "module"/);
    assert.match(http, /typescript@\^5\.9\.3/);
    assert.match(http, /app\.get\("\/hello"/);
    assert.match(http, /const helloWorld = \(req, res\) =>/);
    assert.match(http, /helloWorld\(req, res\)/);
    assert.equal(findSlide("http-server", "express").codeAddedLines, undefined);
    assert.equal(findSlide("http-server", "express").codeHighlightLines, undefined);
    assert.match(http, /localhost:4000\/hello/);
    assert.doesNotMatch(http, /Kanbas/);

    const nodemon = slideText("nodemon-es6-routes");
    assert.match(nodemon, /nodemon/);
    assert.match(nodemon, /courses\.json/);
    assert.match(nodemon, /Hello\(app\)/);
    assert.match(nodemon, /Life is good!/);
    assert.match(nodemon, /const helloWorld = \(req: Request, res: Response\)/);
    assert.match(nodemon, /res\.send\("Hello World!"\)/);
    assert.doesNotMatch(nodemon, /sayHello/);
    assert.equal(findSlide("nodemon-es6-routes", "hello-fn").codeAddedLines, undefined);
    assert.equal(findSlide("nodemon-es6-routes", "hello-fn").codeHighlightLines, undefined);
    assert.equal(findSlide("lab5-env", "title").cover?.headline, "ENVIRONMENT VARIABLES");
    assert.equal(findSlide("lab5-env", "title").cover?.stackWords, true);
    assert.equal(findSlide("lab5-env", "title").cover?.headlineScale, 2);

    const env = slideText("lab5-env");
    assert.match(env, /NEXT_PUBLIC_HTTP_SERVER/);
    assert.match(env, /const HTTP_SERVER = process\.env\.NEXT_PUBLIC_HTTP_SERVER/);
    assert.doesNotMatch(env, /httpServer/);
    assert.match(env, /\/lab5\/welcome/);
    assert.match(env, /wd-welcome-link/);

    const params = slideText("path-and-query");
    assert.match(params, /req\.params/);
    assert.match(params, /req\.query/);
    assert.match(params, /\.toString\(\)/);
    assert.match(params, /wd-path-parameter-add/);
    assert.match(params, /wd-query-parameter-add/);

    const objects = slideText("remote-objects");
    assert.equal(findSlide("remote-objects", "title").cover?.headline, "Remote Objects");
    assert.equal(findSlide("remote-objects", "title").cover?.stackWords, true);
    assert.equal(findSlide("remote-objects", "title").cover?.headlineScale, 2);
    assert.equal(findSlide("remote-arrays", "title").cover?.headline, "Remote Arrays");
    assert.equal(findSlide("remote-arrays", "title").cover?.stackWords, true);
    assert.equal(findSlide("remote-arrays", "title").cover?.headlineScale, 2);
    assert.match(objects, /res\.json/);
    assert.match(objects, /\/lab5\/assignment/);
    assert.match(objects, /assignment\.title/);

    const arrays = slideText("remote-arrays");
    assert.match(arrays, /\/lab5\/todos/);
    assert.match(arrays, /todos\.splice/);
    assert.match(arrays, /wd-retrieve-todos/);

    const asyncHttp = slideText("async-http");
    assert.match(asyncHttp, /axios/);
    assert.match(asyncHttp, /cors/);
    assert.match(asyncHttp, /express\.json/);
    assert.match(asyncHttp, /app\.post/);
    assert.match(asyncHttp, /app\.delete/);

    const next = slideText("next-routes");
    assert.match(next, /\/api\/lab5\/hello/);
    assert.match(next, /\/api\/lab5\/calculator/);
    assert.match(next, /searchParams/);
    assert.doesNotMatch(next, /Lecture \d+/);

    const migrate = slideText("kambaz-migrate-db");
    assert.match(migrate, /Kambaz\/Database/);
    assert.match(migrate, /export default/);
    assert.match(migrate, /courses\.json/);
    const migrateIds = getLectureDeck("kambaz-migrate-db")!.slides.map((slide) => slide.id);
    assert.equal(migrateIds[migrateIds.indexOf("barrel") - 1], "barrel-intro");
    assert.equal(findSlide("kambaz-migrate-db", "barrel").bullets, undefined);
    const barrelIntro = findSlide("kambaz-migrate-db", "barrel-intro").bullets ?? [];
    assert.match(barrelIntro[0] ?? "", /re-export one object/);
    assert.match(barrelIntro.join("\n"), /This file is a barrel/);
    assert.ok(barrelIntro.findIndex((line) => /re-export one object/.test(line)) < barrelIntro.findIndex((line) => /This file is a barrel/.test(line)));
    const dbFiles = ["courses", "modules", "assignments", "users", "enrollments"];
    const kambazData = readFileSync(join(process.cwd(), "app/book/ch3/sections/KambazData.tsx"), "utf8");
    assert.deepEqual(
      findSlide("kambaz-migrate-db", "courses-json").links,
      dbFiles.map((file) => `https://kambaz.dev/downloads/kambaz-database/${file}.json`),
    );
    for (const file of dbFiles) {
      assert.match(kambazData, new RegExp(`href="/downloads/kambaz-database/${file}\\.json" download`));
      assert.match(kambazData, new RegExp(`https://kambaz\\.dev/downloads/kambaz-database/${file}\\.json`));
    }

    const accountRest = slideText("kambaz-account-rest");
    const daoIntro = findSlide("kambaz-account-rest", "dao-intro").bullets ?? [];
    assert.match(daoIntro[0] ?? "", /Data Access Object \(DAO\) is a design pattern/);
    assert.equal(findSlide("kambaz-account-rest", "dao-intro").density, undefined);
    assert.equal(findSlide("kambaz-account-rest", "signup-dao").codeBlocks?.[0]?.code, "npm install uuid");
    assert.doesNotMatch(daoIntro.join("\n"), /npm install uuid/);
    assert.match(findSlide("kambaz-account-rest", "signup").code ?? "", /findUserByUsername/);
    assert.match(findSlide("kambaz-account-rest", "signup-dao").code ?? "", /findUserByUsername/);
    assert.match(findSlide("kambaz-account-rest", "dao").code ?? "", /findUserByCredentials/);
    assert.doesNotMatch(findSlide("kambaz-account-rest", "dao").code ?? "", /findUserByUsername/);
    assert.match(daoIntro.join("\n"), /findUserByUsername/);
    assert.match(daoIntro.join("\n"), /later chapter uses a database/);
    assert.doesNotMatch(daoIntro.join("\n"), /MongoDB|Mongoose/);
    const accountIds = getLectureDeck("kambaz-account-rest")!.slides.map((slide) => slide.id);
    assert.equal(accountIds[accountIds.indexOf("dao-intro") + 1], "dao-architecture");
    assert.equal(accountIds[accountIds.indexOf("dao-architecture") + 1], "dao");
    assert.match(accountRest, /\/api\/users\/signin/);
    assert.match(accountRest, /setCurrentUser/);
    assert.match(accountRest, /findUserByCredentials/);
    assert.match(accountRest, /axios\.post/);
    assert.doesNotMatch(accountRest, /withCredentials/);
    assert.equal(accountIds[accountIds.indexOf("routes") + 1], "wire-db");
    assert.deepEqual(accountIds.slice(accountIds.indexOf("dao"), accountIds.indexOf("signin-ui") + 1), [
      "dao",
      "signin",
      "signin-flow",
      "client",
      "signin-ui",
    ]);
    assert.equal(accountIds[accountIds.indexOf("signin-ui") + 1], "signin-live");
    assert.equal(findSlide("kambaz-account-rest", "signin-ui").embed, undefined);
    assert.equal(findSlide("kambaz-account-rest", "signin-live").embed, "kambaz-styled-signin");
    assert.equal(findSlide("kambaz-account-rest", "purpose").diagram, "account-dao");
    assert.equal(findSlide("kambaz-account-rest", "dao").diagramFocus, "dao");
    assert.equal(toBlockSlide(findSlide("kambaz-account-rest", "dao")).diagramFocus, "dao");
    assert.equal(findSlide("kambaz-account-rest", "signin").diagramFocus, "routes");
    assert.equal(findSlide("kambaz-account-rest", "signin-flow").diagramFocus, "client");
    assert.equal(findSlide("kambaz-account-rest", "signin-ui").diagramFocus, "ui");
    assert.equal(findSlide("kambaz-account-rest", "dao-architecture").diagramFocus, undefined);
    assert.deepEqual(accountIds.slice(accountIds.indexOf("signup-dao"), accountIds.indexOf("signup-ui") + 1), [
      "signup-dao",
      "signup",
      "signup-client",
      "signup-ui",
    ]);
    assert.deepEqual(accountIds.slice(accountIds.indexOf("profile-dao"), accountIds.indexOf("profile-ui") + 1), [
      "profile-dao",
      "update",
      "update-client",
      "profile-ui",
    ]);
    assert.match(findSlide("kambaz-account-rest", "wire-db").code ?? "", /from "\.\/Kambaz\/Database"/);
    assert.doesNotMatch(findSlide("kambaz-account-rest", "wire-db").code ?? "", /users\.json/);

    const sessions = slideText("kambaz-sessions");
    assert.equal(findSlide("kambaz-sessions", "title").cover?.headline, "Server Sessions");
    assert.equal(findSlide("kambaz-sessions", "title").cover?.stackWords, true);
    assert.equal(findSlide("kambaz-sessions", "title").cover?.headlineScale, 2);
    assert.equal(getLecture("kambaz-sessions")?.title, "Server Sessions");
    assert.doesNotMatch(findSlide("kambaz-sessions", "title").cover?.headline ?? "", /axios/i);
    assert.match(sessions, /express-session/);
    assert.match(sessions, /withCredentials/);
    assert.match(sessions, /req\.session/);
    assert.match(sessions, /CLIENT_URL/);

    const courses = slideText("kambaz-courses-api");
    assert.match(courses, /findCoursesForEnrolledUser/);
    assert.match(courses, /\/api\/users\/current\/courses/);
    assert.match(courses, /\/api\/courses\/:courseId\/modules/);

    const deploy = slideText("deploy-api");
    assert.match(deploy, /Render/);
    assert.match(deploy, /NEXT_PUBLIC_HTTP_SERVER/);
    assert.match(deploy, /webdev-server/);
    assert.doesNotMatch(deploy, /netlify\.com/i);
  });

  it("highlights only new lines mixed into chapter 6 context", () => {
    for (const slug of CHAPTER_6_SLUGS) {
      const history = new Map<string, string[]>();
      // Embedded Modules is an alternate path from Chapter 5 / earlier
      // Chapter 6 files, so seed those predecessors and compare with
      // addedLinesAgainstBaseline. Carryover slides and deletion-only
      // edits (find-ui drops the course filter) stay unmarked.
      if (slug === "kambaz-modules-embedded-db") {
        for (const [file, source] of Object.entries(EMBEDDED_MODULES_PREDECESSORS)) {
          history.set(file, [source]);
        }
      }
      for (const slide of getLectureDeck(slug)!.slides) {
        const chunks = [
          {
            file: slide.codeFile,
            code: slide.code,
            added: slide.codeAddedLines,
            highlight: slide.codeHighlightLines,
          },
          ...(slide.codeBlocks ?? []).map((block) => ({
            file: block.file,
            code: block.code,
            added: block.addedLines,
            highlight: block.highlightLines,
          })),
        ];
        for (const chunk of chunks) {
          if (!chunk.code || !chunk.file) continue;
          const previous = history.get(chunk.file) ?? [];
          const expected =
            slug === "kambaz-modules-embedded-db"
              ? slide.carryoverNote || slide.id === "find-ui"
                ? undefined
                : addedLinesAgainstBaseline(chunk.code, previous)
              : addedLinesForSnippet(chunk.code, previous);
          history.set(chunk.file, [...previous, chunk.code]);
          assert.equal(
            chunk.highlight,
            undefined,
            `${slug}#${slide.id} highlights a line in amber`,
          );
          assert.deepEqual(
            chunk.added,
            expected,
            `${slug}#${slide.id} green marks must be exactly the new lines`,
          );
          assert.equal(
            marksCoverEveryLine(chunk.code, chunk.added),
            false,
            `${slug}#${slide.id} highlights every line of the block`,
          );
        }
      }
    }
  });

  it("teaches Chapter 6 MongoDB, Mongoose, Atlas, and Kambaz DB", () => {
    const local = slideText("local-mongo");
    assert.match(local, /mongod/);
    assert.match(local, /27017/);
    assert.match(local, /mongodb:\/\/127\.0\.0\.1:27017/);
    assert.match(local, /kambaz/);
    assert.match(local, /users\.json|users/);
    assert.doesNotMatch(local, /Kanbas/);

    const mongoose = slideText("mongoose");
    assert.match(mongoose, /npm install mongoose/);
    assert.match(mongoose, /DATABASE_CONNECTION_STRING/);
    assert.match(mongoose, /UserModel/);
    assert.match(mongoose, /collection: "users"/);
    assert.match(mongoose, /findUserByCredentials/);
    assert.match(mongoose, /uuidv4/);

    const apis = slideText("mongo-apis");
    assert.match(apis, /async/);
    assert.match(apis, /findUserByCredentials/);
    assert.match(apis, /\/api\/users/);
    assert.match(apis, /findAllUsers/);
    assert.match(apis, /ADMIN/);
    assert.match(apis, /useAccountContext/);
    assert.match(apis, /nick_fury/);
    assert.doesNotMatch(apis, /Lecture \d+/);
    assert.doesNotMatch(apis, /redux/i);
    assert.doesNotMatch(apis, /\bseed\b/i);
    assert.match(apis, /nick_fury` with password `fury123/);
    const apiIds = getLectureDeck("mongo-apis")!.slides.map((slide) => slide.id);
    assert.deepEqual(apiIds.slice(-2), ["recap", "next-up"]);
    assert.equal(findSlide("mongo-apis", "recap").title, "Users API, recap");
    assert.equal(findSlide("mongo-apis", "next-up").title, "Next: Courses in Mongo");
    assert.match(slideText("mongo-apis"), /UserRoutes\(app\)/);
    assert.equal(apiIds[apiIds.indexOf("users-screen") - 1], "users-screen-intro");
    const usersIntro = findSlide("mongo-apis", "users-screen-intro").bullets ?? [];
    assert.match(usersIntro.join("\n"), /loads all users/);
    assert.match(usersIntro.join("\n"), /refresh/);
    assert.doesNotMatch(usersIntro.join("\n"), /useState|useEffect/);
    assert.equal(apiIds.includes("from-people-table"), false);
    assert.equal(apiIds.includes("users-screen"), true);
    assert.equal(apiIds.includes("people-details"), false);
    assert.ok(apiIds.indexOf("section-signin") < apiIds.indexOf("signin"));
    assert.ok(apiIds.indexOf("signin-live") < apiIds.indexOf("section-signup"));
    assert.ok(apiIds.indexOf("section-signup") < apiIds.indexOf("signup"));
    assert.ok(apiIds.indexOf("signup-live") < apiIds.indexOf("section-finding"));
    assert.ok(apiIds.indexOf("section-finding") < apiIds.indexOf("purpose"));
    assert.ok(apiIds.indexOf("purpose") < apiIds.indexOf("dao-open"));
    assert.ok(apiIds.indexOf("dao-open") < apiIds.indexOf("find-all-route"));
    assert.ok(apiIds.indexOf("find-all-client") < apiIds.indexOf("users-screen"));
    assert.ok(apiIds.indexOf("users-screen") < apiIds.indexOf("read-one-client"));
    assert.ok(apiIds.indexOf("read-one-client") < apiIds.indexOf("details-show"));
    assert.ok(apiIds.indexOf("details-show") < apiIds.indexOf("table-imports"));
    assert.ok(apiIds.indexOf("table-imports") < apiIds.indexOf("update-client"));
    assert.ok(apiIds.indexOf("update-client") < apiIds.indexOf("details-edit"));
    assert.ok(apiIds.indexOf("details-edit") < apiIds.indexOf("delete-client"));
    assert.ok(apiIds.indexOf("delete-client") < apiIds.indexOf("details-delete"));
    assert.ok(apiIds.indexOf("details-delete") < apiIds.indexOf("filter-role-dao"));
    assert.ok(apiIds.indexOf("name-client") < apiIds.indexOf("users-filters"));
    assert.ok(apiIds.indexOf("create-client") < apiIds.indexOf("users-create-ui"));
    assert.equal(apiIds.includes("course-people"), false);
    assert.equal(apiIds.includes("section-course"), false);
    const applyShownDelta = (buffer: string, delta: string, label: string) => {
      const lines = buffer.split("\n");
      const deltaLines = delta.split("\n");
      const first = deltaLines.find((line) => line.trim());
      const last = [...deltaLines].reverse().find((line) => line.trim());
      assert.ok(first && last, `${label} delta is empty`);
      const start = lines.indexOf(first!);
      const end = lines.indexOf(last!, Math.max(start, 0));
      if (start >= 0 && end >= 0) {
        return [...lines.slice(0, start), ...deltaLines, ...lines.slice(end + 1)].join("\n");
      }
      if (start >= 0) {
        const inserted = deltaLines[0] === first ? deltaLines.slice(1) : deltaLines;
        return [...lines.slice(0, start + 1), ...inserted, ...lines.slice(start + 1)].join("\n");
      }
      assert.ok(end >= 0, `${label} anchor not in the file yet:\n${first}`);
      const inserted = deltaLines.at(-1) === last ? deltaLines.slice(0, -1) : deltaLines;
      return [...lines.slice(0, end), ...inserted, ...lines.slice(end)].join("\n");
    };
    const reproduce = (file: string) => {
      const deck = getLectureDeck("mongo-apis")!.slides;
      const first = deck.findIndex((slide) => slide.codeFile === file && slide.code);
      assert.ok(first >= 0, file);
      const parts: string[] = [];
      let index = first;
      for (; index < deck.length; index++) {
        const slide = deck[index]!;
        if (slide.codeFile !== file || !slide.code) break;
        parts.push(slide.code);
      }
      let buffer = parts.join("\n");
      for (const slide of deck.slice(index)) {
        if (slide.codeFile !== file) continue;
        if (slide.code) buffer = applyShownDelta(buffer, slide.code, slide.id);
        for (const [blockIndex, block] of (slide.codeBlocks ?? []).entries()) {
          buffer = applyShownDelta(buffer, block.code, `${slide.id}#${blockIndex}`);
        }
      }
      return buffer;
    };
    for (const [file, blockName, bookFile] of [
      ["app/(kambaz)/courses/[cid]/people/Table.tsx", "PeopleTable", "app/book/ch6/sections/Apis.tsx"],
      ["app/(kambaz)/courses/[cid]/people/Details.tsx", "PeopleDetails", "app/book/ch6/sections/Apis.tsx"],
      ["app/(kambaz)/account/users/page.tsx", "Users", "app/book/ch6/sections/Apis.tsx"],
    ] as const) {
      const built = reproduce(file).trimEnd();
      const bookText = bookCodeBlockByName(bookFile, blockName).trimEnd();
      assert.equal(built, bookText, blockName);
    }
    assert.equal(
      joinedListing("kambaz-enrollments-db", "people-load").trimEnd(),
      bookCodeBlockByName("app/book/ch6/sections/KambazDb.tsx", "People page load").trimEnd(),
    );
    const daoFallback = /isMongoConfigured|\bdb\.(users|courses|modules|enrollments|assignments)\b/;
    const bookListings = [
      "app/book/ch6/sections/Apis.tsx",
      "app/book/ch6/sections/KambazDb.tsx",
      "app/book/ch6/sections/Programming.tsx",
      "app/book/ch6/sections/Intro.tsx",
    ]
      .map((file) => readFileSync(file, "utf8"))
      .join("\n")
      .match(/file="([^"]+)"[\s\S]*?>\{`([\s\S]*?)`\}<\/CodeBlock>/g);
    for (const listing of bookListings ?? []) {
      const file = /file="([^"]+)"/.exec(listing)?.[1] ?? "";
      const code = /\{`([\s\S]*?)`\}<\/CodeBlock>/.exec(listing)?.[1] ?? "";
      assert.doesNotMatch(code, /isMongoConfigured/, file);
      if (file.includes("/dao.ts")) {
        assert.doesNotMatch(code, daoFallback, file);
      }
    }
    for (const slug of CHAPTER_6_SLUGS) {
      for (const slide of getLectureDeck(slug)!.slides) {
        const chunks = [
          ...(slide.code ? [{ file: slide.codeFile, code: slide.code }] : []),
          ...(slide.codeBlocks ?? []).map((block) => ({ file: block.file, code: block.code })),
        ];
        for (const chunk of chunks) {
          assert.doesNotMatch(chunk.code, /isMongoConfigured/, `${slug}#${slide.id}`);
          if (chunk.file?.includes("/dao.ts")) {
            assert.doesNotMatch(chunk.code, daoFallback, `${slug}#${slide.id}`);
          }
        }
      }
    }
    for (const slug of CHAPTER_6_SLUGS) {
      assert.doesNotMatch(slideText(slug), /redux/i, `${slug} mentions Redux`);
    }

    const atlas = slideText("atlas");
    assert.match(atlas, /mongodb\+srv/);
    assert.match(atlas, /127\.0\.0\.1/);
    assert.match(atlas, /Free/);
    assert.match(atlas, /Kambaz/);
    assert.doesNotMatch(atlas, /netlify\.com/i);
    assert.doesNotMatch(atlas, /OMDb|omdb/i);
    assert.doesNotMatch(atlas, /napster/i);
    assert.match(
      atlas,
      /mongodb\+srv:\/\/giuseppi:supersecretpassword@kambaz\.jxui0bc\.mongodb\.net\//,
    );

    const compass = slideText("atlas-compass");
    assert.match(compass, /mongodb\+srv/);
    assert.match(compass, /New Window|new window/i);
    assert.match(compass, /users|courses|modules/);
    assert.doesNotMatch(compass, /netlify\.com/i);
    assert.match(
      compass,
      /mongodb\+srv:\/\/giuseppi:supersecretpassword@kambaz\.jxui0bc\.mongodb\.net\//,
    );

    const node = slideText("atlas-node");
    assert.match(node, /0\.0\.0\.0\/0/);
    assert.match(node, /\/kambaz\?/);
    assert.match(node, /DATABASE_CONNECTION_STRING/);
    assert.match(node, /NEXT_PUBLIC_HTTP_SERVER/);
    assert.doesNotMatch(node, /netlify\.com/i);

    const sessions = slideText("atlas-sessions");
    assert.match(sessions, /SERVER_ENV=production/);
    assert.match(sessions, /CLIENT_URL/);
    assert.match(sessions, /SESSION_SECRET/);
    assert.match(sessions, /NEXT_PUBLIC_/);
    assert.doesNotMatch(sessions, /12\/7/);
    assert.doesNotMatch(sessions, /Graders/);
    assert.doesNotMatch(sessions, /netlify\.com/i);

    const courses = slideText("kambaz-courses-db");
    assert.match(courses, /CourseModel/);
    assert.match(courses, /model\.find/);
    assert.match(courses, /uuidv4/);
    assert.match(courses, /deleteOne/);
    assert.match(courses, /updateOne/);
    assert.doesNotMatch(courses, /db\.enrollments|courses\.filter/);
    assert.doesNotMatch(courses, /enrollUserInCourse/);

    const modules = slideText("kambaz-modules-db");
    assert.match(modules, /one-to-many|1:N|foreign key/i);
    assert.match(modules, /course: String/);
    assert.match(modules, /find\(\{ course: courseId \}\)/);
    assert.match(modules, /\/api\/courses\/:courseId\/modules/);

    const enrollments = slideText("kambaz-enrollments-db");
    assert.match(enrollments, /populate\("course"\)/);
    assert.match(enrollments, /ref: "CourseModel"/);
    assert.match(enrollments, /deleteMany/);
    assert.match(enrollments, /enrollUserInCourse/);
    assert.match(enrollments, /findUsersForCourse/);
  });

  it("teaches YouTube, ChatGPT, and Grok from the Drive decks — no Napster or OMDb", () => {
    assert.deepEqual(
      BOOK_CHAPTERS.map((chapter) => chapter.weeks),
      ["9/14, 9/21", "9/28, 10/5", "10/12, 10/19", "10/26, 11/2", "11/9, 11/16", "11/23, 11/30", "12/7"],
    );

    const youtube = slideText("youtube-api");
    assert.match(youtube, /googleapis/);
    assert.match(youtube, /NEXT_PUBLIC_YOUTUBE_API/);
    assert.match(youtube, /YOUR_YOUTUBE_API_KEY/);
    assert.match(youtube, /YouTube Data API v3/);
    assert.match(youtube, /youtu\.be\/KSfs9fJW1rY/);

    const search = slideText("youtube-search");
    assert.match(search, /\/search\?part=snippet/);
    assert.match(search, /id\.videoId/);

    const details = slideText("youtube-details");
    assert.match(details, /videos\?part=snippet/);
    assert.match(details, /youTubeId/);
    assert.doesNotMatch(details, /napster/i);

    const chatgpt = slideText("chatgpt-api");
    assert.match(chatgpt, /npm install openai/);
    assert.match(chatgpt, /OPENAI_API_KEY/);
    assert.match(chatgpt, /responses\.create/);
    assert.match(chatgpt, /never NEXT_PUBLIC_/);

    const text = slideText("chatgpt-text");
    assert.match(text, /zodTextFormat/);
    assert.match(text, /moderations\.create/);
    assert.match(text, /CalendarEvent/);

    const ui = slideText("chatgpt-ui");
    assert.match(ui, /\/api\/openai\/conversation/);
    assert.match(ui, /\/api\/courses\/ai/);
    assert.match(ui, /\/api\/modules\/ai/);
    assert.match(ui, /images\.generate/);

    const grok = slideText("grok-api");
    assert.match(grok, /api\.x\.ai/);
    assert.match(grok, /XAI_API_KEY/);
    assert.match(grok, /YOUR_XAI_API_KEY/);
    assert.match(grok, /generateText/);
    assert.match(grok, /xai\("grok-4\.7"\)/);
    assert.match(grok, /grok-4-latest/);
    assert.match(grok, /youtu\.be\/rwE57Cdk1fA/);

    const chat = slideText("grok-chat");
    assert.match(chat, /chat\.completions\.create/);
    assert.match(chat, /\/api\/xai\/course/);
    assert.match(chat, /PiStarFourFill/);

    const images = slideText("grok-images");
    assert.match(images, /grok-imagine-image/);
    assert.match(images, /image_url/);
    assert.match(images, /upsertCourse/);
    assert.match(images, /\/api\/xai\/course\/:cid\/modules/);

    assert.match(slideText("grok-api"), /npx tsx xai\/meaning\.ts/);
    assert.doesNotMatch(slideText("grok-api"), /node xai\/meaning\.js/);

    const grokServerDecks = [
      "grok-api",
      "grok-chat",
      "grok-images",
      "grok-module-suggestions",
      "grok-lesson-suggestions",
    ];
    for (const slug of grokServerDecks) {
      assert.doesNotMatch(
        slideText(slug),
        /node\s+[\w./-]+\.js/,
        `${slug} still has a node *.js run command`,
      );
      for (const slide of getLectureDeck(slug)!.slides) {
        const chunks = [
          ...(slide.code
            ? [{ file: slide.codeFile, language: slide.codeLanguage, code: slide.code }]
            : []),
          ...(slide.codeBlocks ?? []).map((block) => ({
            file: block.file,
            language: block.language,
            code: block.code,
          })),
        ];
        for (const chunk of chunks) {
          if (chunk.file?.startsWith("webdev-server/") && chunk.file.endsWith(".js")) {
            assert.fail(`${slug}#${slide.id} server file should be TypeScript: ${chunk.file}`);
          }
          if (chunk.file?.startsWith("webdev-server/") && chunk.file.endsWith(".ts")) {
            assert.equal(chunk.language, "ts", `${slug}#${slide.id} ${chunk.file} language`);
          }
          if (chunk.code) {
            assert.doesNotMatch(
              chunk.code,
              /from\s+["']\.\/[^"']+\.js["']/,
              `${slug}#${slide.id} should use extensionless server imports`,
            );
          }
        }
      }
    }

    for (const slug of PROJECT_SLUGS) {
      const copy = slideText(slug);
      assert.doesNotMatch(copy, /OMDb|omdb/i);
      assert.doesNotMatch(copy, /napster/i);
      assert.doesNotMatch(copy, /sk-proj-/);
      assert.doesNotMatch(copy, /AIzaSy/);
      assert.doesNotMatch(copy, /xai-W2eC/);
      assert.doesNotMatch(copy, /Kanbas/);
      assert.doesNotMatch(copy, /\/book\/ch7/);
      assert.doesNotMatch(copy, /sec-7-/);
    }
  });

  it("does not surface Lecture N as the product name in slide copy", () => {
    for (const deck of listLectureDecks()) {
      const text = slideText(deck.slug);
      assert.doesNotMatch(text, /Lecture \d+ · Deck/);
      assert.doesNotMatch(text, /Lecture \d+ recap/);
    }
    const intro = getLecture("intro-to-javascript");
    assert.ok(intro);
    assert.equal(intro.chapter, 3);
    assert.equal(intro.bookHref, "/2026/fall/webdev/book/ch3#sec-3-2");
    assert.equal(intro.topicId, "js-intro");
  });

  it("scrolls the slide pane with Up\/Down only when content overflows", () => {
    assert.equal(slidePaneOverflows(null), false);
    assert.equal(slidePaneOverflows({ scrollHeight: 400, clientHeight: 400 }), false);
    assert.equal(slidePaneOverflows({ scrollHeight: 401, clientHeight: 400 }), false);
    assert.equal(slidePaneOverflows({ scrollHeight: 480, clientHeight: 400 }), true);
    assert.equal(slidePaneScrollStep(400), 280);
  });

  it("never changes slides on ArrowUp/ArrowDown; Left/Right navigate", () => {
    const shell = readFileSync(join(process.cwd(), "app/slides/_components/LectureDeckShell.tsx"), "utf8");
    for (const key of ["ArrowDown", "ArrowUp"]) {
      const start = shell.indexOf(`if (event.key === "${key}") {`);
      assert.ok(start > 0, key);
      const end = shell.indexOf("\n      }\n", start);
      assert.doesNotMatch(shell.slice(start, end), /goTo\(/, `${key} must not change slides`);
    }
    const next = shell.match(/NEXT_SLIDE_KEYS = new Set\(\[([^\]]*)\]/)?.[1] ?? "";
    const prev = shell.match(/PREV_SLIDE_KEYS = new Set\(\[([^\]]*)\]/)?.[1] ?? "";
    assert.match(next, /"ArrowRight"/);
    assert.match(prev, /"ArrowLeft"/);
    assert.doesNotMatch(next + prev, /ArrowUp|ArrowDown/);
  });

  it("treats missing Fullscreen API as unsupported so phones can use CSS present", () => {
    assert.equal(nativeFullscreenEnabled({}), false);
    assert.equal(nativeFullscreenEnabled({ fullscreenEnabled: false }), false);
    assert.equal(nativeFullscreenEnabled({ fullscreenEnabled: true }), true);
    assert.equal(nativeFullscreenEnabled({ webkitFullscreenEnabled: true }), true);
    assert.equal(nativeFullscreenElement({}), null);
    assert.equal(
      nativeFullscreenElement({ webkitFullscreenElement: null, fullscreenElement: null }),
      null,
    );
    assert.equal(
      preferNativeFullscreen({
        fullscreenEnabled: true,
        coarsePointer: false,
        viewportWidth: 1280,
        userAgent: "Mozilla/5.0 Macintosh",
      }),
      true,
    );
    assert.equal(
      preferNativeFullscreen({
        fullscreenEnabled: true,
        coarsePointer: true,
        viewportWidth: 1280,
        userAgent: "Mozilla/5.0 Macintosh",
      }),
      false,
    );
    assert.equal(
      preferNativeFullscreen({
        fullscreenEnabled: true,
        coarsePointer: false,
        viewportWidth: 390,
        userAgent: "Mozilla/5.0 Macintosh",
      }),
      false,
    );
    assert.equal(
      preferNativeFullscreen({
        fullscreenEnabled: true,
        coarsePointer: false,
        viewportWidth: 1024,
        userAgent: "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X)",
      }),
      false,
    );
  });

  it("maps present-mode URLs and history state for Back-to-exit", () => {
    assert.equal(lectureSearchIsPresent(""), false);
    assert.equal(lectureSearchIsPresent("slide=2"), false);
    assert.equal(lectureSearchIsPresent("fullscreen=1"), true);
    assert.equal(lectureSearchIsPresent("?fullscreen=1"), true);
    assert.equal(
      lecturePresentHref({
        href: "https://kambaz.dev/slides/html-and-dom#slide-2",
        slideNumber: 3,
        present: true,
      }),
      "/2026/fall/webdev/slides/html-and-dom?fullscreen=1#slide-3",
    );
    assert.equal(
      lecturePresentHref({
        href: "https://kambaz.dev/slides/html-and-dom?fullscreen=1#slide-3",
        slideNumber: 3,
        present: false,
      }),
      "/2026/fall/webdev/slides/html-and-dom#slide-3",
    );
    assert.equal(isLecturePresentHistoryState(null), false);
    assert.equal(isLecturePresentHistoryState(LECTURE_PRESENT_STATE), true);
  });

  it("builds a Continue href that keeps presenter mode across decks", () => {
    assert.equal(
      lectureDeckHref({ slug: "creating-a-nextjs-react-application" }),
      "/2026/fall/webdev/slides/creating-a-nextjs-react-application#slide-1",
    );
    assert.equal(
      lectureDeckHref({
        slug: "creating-a-nextjs-react-application",
        slideNumber: 1,
        present: true,
      }),
      "/2026/fall/webdev/slides/creating-a-nextjs-react-application?fullscreen=1#slide-1",
    );
    assert.equal(isLectureNextUpSlide({ id: "next-up", title: "Example DOM" }), true);
    assert.equal(isLectureNextUpSlide({ id: "next-up", title: "Next: colors" }), true);
    assert.equal(isLectureNextUpSlide({ id: "cascade", title: "Next: colors" }), true);
    assert.equal(
      isLectureNextUpSlide({ id: "recap", title: "Next.js routes recap" }),
      false,
    );
    assert.equal(
      lectureShouldShowContinue({
        slide: { id: "next-up", title: "Next: colors" },
        index: 8,
        last: 8,
        hasNextDeck: true,
      }),
      true,
    );
    assert.equal(
      lectureShouldShowContinue({
        slide: { id: "next-up", title: "Next: A6 deliverables" },
        index: 10,
        last: 10,
        hasNextDeck: false,
      }),
      false,
    );
    assert.equal(
      lectureShouldShowContinue({
        slide: { id: "patterns", title: "Design Patterns" },
        index: 12,
        last: 12,
        hasNextDeck: true,
      }),
      true,
    );
    assert.equal(
      lectureShouldShowContinue({
        slide: { id: "title", title: "GENERATING IMAGES" },
        index: 0,
        last: 8,
        hasNextDeck: true,
      }),
      false,
    );
    const shell = readFileSync(
      join(process.cwd(), "app/slides/_components/LectureDeckShell.tsx"),
      "utf8",
    );
    assert.match(shell, /lectureShouldShowContinue/);
    assert.match(shell, /lectureDeckHref/);
    assert.match(shell, />\s*Continue\s*</);
    assert.match(shell, /present: isPresenting/);
    const css = readFileSync(join(process.cwd(), "app/book/book.css"), "utf8");
    assert.match(css, /\.lecture-slide-continue-link/);
    assert.match(css, /\.lecture-slide-continue-link-hero/);
    const presentMode = readFileSync(
      join(process.cwd(), "lib/lectures/present-mode.ts"),
      "utf8",
    );
    assert.doesNotMatch(presentMode, /webdev\.local/);
  });

  it("turns horizontal swipes into slide steps and ignores vertical pans", () => {
    assert.equal(swipeSlideDelta(200, 100, 80, 110), 1);
    assert.equal(swipeSlideDelta(80, 100, 200, 110), -1);
    assert.equal(swipeSlideDelta(200, 100, 180, 110), 0);
    assert.equal(swipeSlideDelta(200, 100, 80, 220), 0);
    assert.equal(swipeTargetIsInteractive(null), false);
  });

  it("uses authored diagrams instead of Google Slides rasters", () => {
    const expected = {
      "intro-to-web-development": {
        internet: "network-of-networks",
        "network-of-networks": "network-of-networks",
        "client-server": "client-server",
        ssr: "ssr",
        csr: "csr",
      },
      "installing-nodejs": {
        "course-stack": "course-stack",
      },
      "creating-a-nextjs-react-application": {
        "react-transform": "react-data-ui",
        "npm-run-dev": "npm-run-dev-mock",
        "browser-parses-dom": "dom-tree",
      },
      "commit-to-github": {
        "install-git": "commit-github-goal",
        "create-repo": "github-create-repo-mock",
      },
      "deploying-to-vercel": {
        account: "vercel-login-mock",
        "new-project": "vercel-add-project-mock",
        permissions: "vercel-git-provider-mock",
        "select-repo": "vercel-import-mock",
        deploy: "vercel-deploy-mock",
        congratulations: "vercel-success-mock",
        "share-url": "vercel-dashboard-mock",
        protections: "vercel-protect-mock",
        "disable-auth": "vercel-auth-mock",
      },
      "html-and-dom": {
        "html-means": "dom-tree",
        "the-dom": "dom-tree",
      },
      "css-box-model": {
        layers: "box-model",
      },
      "tailwind-responsive": {
        intro: "tailwind-breakpoints",
        "prefix-ruler": "tailwind-breakpoints",
      },
      "usestate-counter": { purpose: "usestate-goal", "hooks-table": "hooks-table" },
      "youtube-api": {
        api: "youtube-api-goal",
        credentials: "google-cloud-key-mock",
        enable: "youtube-enable-api-mock",
      },
      "youtube-search": { endpoint: "youtube-search-flow", client: "youtube-search-flow" },
      "youtube-details": { dao: "youtube-save-flow" },
      "chatgpt-api": { gpt: "chatgpt-api-goal", project: "openai-project-key-mock" },
      "chatgpt-text": { prompting: "openai-roles-flow", "roles-code": "openai-roles-flow" },
      "grok-api": { intro: "grok-api-goal", tokens: "grok-token-flow", key: "xai-key-mock" },
      "http-server": { sibling: "two-ports" },
      "lab5-env": { purpose: "env-same-code" },
      "remote-arrays": { purpose: "arrays-stack" },
      "remote-objects": { purpose: "remote-objects-goal" },
      "async-http": { purpose: "async-http-goal" },
      "next-routes": { purpose: "next-routes-goal" },
      "nodemon-es6-routes": { purpose: "nodemon-goal" },
      "kambaz-migrate-db": { purpose: "migrate-db" },
      "deploy-api": { purpose: "deploy-api-goal" },
      mongoose: { purpose: "mongoose-goal" },
      atlas: { purpose: "atlas-goal" },
      "atlas-compass": { purpose: "atlas-compass-goal" },
      "atlas-node": { purpose: "atlas-node-goal" },
      "atlas-sessions": { purpose: "atlas-sessions-goal" },
      "kambaz-account-rest": {
        purpose: "account-dao",
        "dao-architecture": "account-dao",
        dao: "account-dao",
        signin: "account-dao",
        "signin-flow": "account-dao",
        "signin-ui": "account-dao",
      },
      "kambaz-courses-api": {
        "courses-architecture": "courses-dao",
        "modules-architecture": "modules-dao",
        "assignments-architecture": "assignments-dao",
      },
      "local-mongo": {
        purpose: "mongo-roadmap",
        nosql: "sql-vs-document",
      },
      "mongo-apis": {
        "users-picture": "users-stack",
        purpose: "users-read-all",
        "dao-create": "users-dao-account",
        "routes-dao": "users-routes-wire",
        signup: "users-signup",
        signin: "users-signin",
        "read-one-dao": "users-read-one",
        "update-dao": "users-update",
        "delete-dao": "users-delete",
        "filter-role-dao": "users-filter-role",
        "filter-name-dao": "users-filter-name",
        "role-result": "users-role-result",
        "name-result": "users-name-result",
        "details-result": "users-details-result",
        "delete-result": "users-delete-result",
        "update-result": "users-update-result",
        "create-route": "users-create",
      },
      "kambaz-courses-db": {
        "courses-picture": "courses-stack",
        "read-all-path": "courses-read-all",
        "read-one-path": "courses-read-one",
        "read-one-result": "courses-one-result",
        "delete-path": "courses-delete",
        "delete-result": "courses-delete-result",
        "update-path": "courses-update",
        "update-result": "courses-update-result",
        "create-path": "courses-create",
        "create-result": "courses-create-result",
      },
      "kambaz-modules-db": {
        purpose: "modules-1n",
        shapes: "modules-shapes",
        "modules-picture": "modules-stack",
        "read-path": "modules-read",
        "create-path": "modules-create",
        "create-result": "modules-create-result",
        "delete-path": "modules-delete",
        "delete-result": "modules-delete-result",
        "update-path": "modules-update",
        "update-result": "modules-update-result",
      },
      "kambaz-modules-embedded-db": {
        purpose: "modules-shapes",
        "modules-picture": "emb-modules-stack",
        "lean-why": "courses-read-all",
        "read-path": "emb-modules-read",
        "create-path": "emb-modules-create",
        "create-result": "modules-create-result",
        "delete-path": "emb-modules-delete",
        "delete-result": "modules-delete-result",
        "update-path": "emb-modules-update",
        "update-result": "modules-update-result",
        "delete-course": "courses-delete",
      },
      "kambaz-enrollments-db": {
        purpose: "enrollments-mn",
        "enroll-picture": "enroll-stack",
        "read-path": "enroll-read",
        "read-result": "enroll-read-result",
        "joins-path": "enroll-joins",
        "joins-result": "enroll-joins-result",
        "enroll-create-path": "enroll-create",
        "enroll-result": "enroll-create-result",
        "enroll-unenroll-path": "enroll-unenroll",
        "unenroll-result": "enroll-unenroll-result",
        "people-path": "enroll-people",
      },
      "kambaz-sessions": {
        "one-user": "session-one-user",
        "many-sessions": "session-many",
        "session-create": "session-create",
        "session-update": "session-update",
        "session-read": "session-read",
      },
      "kambaz-overview": { what: "kambaz-overview-goal" },
      "kambaz-database": { purpose: "kambaz-db-goal" },
      "client-and-server": { purpose: "client-components-goal" },
      "kambaz-dashboard-data": { purpose: "dashboard-data-goal" },
      "kambaz-courses-data": { purpose: "courses-data-goal" },
      "kambaz-modules-data": { purpose: "modules-data-goal" },
      "kambaz-assignments-data": { purpose: "assignments-data-goal" },
      "react-context": { purpose: "react-context-goal" },
      "zustand-counter": { purpose: "zustand-counter-goal" },
      "zustand-todos": { purpose: "zustand-todos-goal" },
      "use-effect": { purpose: "use-effect-goal" },
      "sharing-parent-child": { purpose: "sharing-parent-goal" },
      "prop-drilling-and-url": { purpose: "prop-drill-goal" },
      "kambaz-courses-store": { purpose: "courses-store-goal" },
      "kambaz-modules-store": { purpose: "modules-store-goal" },
      "kambaz-dashboard-crud": { purpose: "dashboard-crud-goal" },
      "kambaz-account-context": { purpose: "account-context-goal" },
      "kambaz-account-pages": { purpose: "account-pages-goal" },
      "kambaz-course-enrollments": { purpose: "enrollments-goal" },
      "kambaz-people-table": { purpose: "people-table-goal" },
      "grok-chat": { "chat-intro": "grok-chat-goal" },
      "grok-images": { endpoint: "grok-images-goal" },
    } as const;

    const used = new Set<string>();
    for (const [slug, slides] of Object.entries(expected)) {
      for (const [id, diagram] of Object.entries(slides)) {
        const slide = findSlide(slug, id);
        assert.equal(slide.diagram, diagram);
        assert.equal(
          slide.imageSrc,
          undefined,
          `${slug} ${id} should not attach a PNG figure`,
        );
        assert.ok((LECTURE_DIAGRAM_IDS as readonly string[]).includes(diagram));
        used.add(diagram);
      }
    }

    assert.deepEqual(
      [...LECTURE_DIAGRAM_IDS].sort(),
      [...used].sort(),
      "every diagram id should be wired to a slide",
    );

    for (const deck of listLectureDecks()) {
      for (const slide of deck.slides) {
        if (slide.imageSrc) {
          const flowPng =
            /^\/lectures\/(?:path-and-query|remote-objects|remote-arrays|http-server)\/[\w.-]+-diagram\.png$/.test(
              slide.imageSrc,
            );
          assert.ok(
            isBookKambazTargetSrc(slide.imageSrc) || flowPng,
            `${deck.slug} ${slide.id} may only use a book Kambaz target PNG or a Lab 5 request diagram, got ${slide.imageSrc}`,
          );
          if (flowPng) {
            assert.ok(
              (slide.imageAlt ?? "").length > 40,
              `${deck.slug} ${slide.id} needs alt text describing the flow`,
            );
          }
          assert.ok(
            existsSync(join(process.cwd(), "public", slide.imageSrc.replace(/^\//, ""))),
            `${deck.slug} ${slide.id} missing ${slide.imageSrc}`,
          );
        }
        if (slide.diagram) {
          assert.ok(
            (LECTURE_DIAGRAM_IDS as readonly string[]).includes(slide.diagram),
          );
        }
      }
    }
  });

  it("places Jose-approved request/response diagrams on the Lab 5 slides", () => {
    const placed = [
      ["path-and-query", "purpose", "/lectures/path-and-query/path-query-diagram.png"],
      ["path-and-query", "path-server-intro", "/lectures/path-and-query/path-query-slide4-diagram.png"],
      ["path-and-query", "path-click", "/lectures/path-and-query/path-query-slide7-diagram.png"],
      ["path-and-query", "query-server-intro", "/lectures/path-and-query/path-query-slide11-diagram.png"],
      ["path-and-query", "query-click", "/lectures/path-and-query/path-query-slide13-diagram.png"],
      ["remote-objects", "assignment-intro", "/lectures/remote-objects/remote-objects-slide4-diagram.png"],
      ["remote-objects", "title-get", "/lectures/remote-objects/remote-objects-slide7-diagram.png"],
      ["remote-objects", "title-put", "/lectures/remote-objects/remote-objects-slide9-diagram.png"],
      ["remote-arrays", "client", "/lectures/remote-arrays/remote-arrays-slide2-diagram.png"],
      ["remote-arrays", "id-how", "/lectures/remote-arrays/remote-arrays-slide5-diagram.png"],
      ["remote-arrays", "client-filter", "/lectures/remote-arrays/remote-arrays-slide9-diagram.png"],
      ["remote-arrays", "create-intro", "/lectures/remote-arrays/remote-arrays-slide10-diagram.png"],
      ["remote-arrays", "remove-intro", "/lectures/remote-arrays/remote-arrays-slide13-diagram.png"],
      ["http-server", "request-trip", "/lectures/http-server/request-trip-diagram.png"],
    ] as const;
    for (const [slug, id, src] of placed) {
      const slide = findSlide(slug, id);
      assert.equal(slide.imageSrc, src, `${slug}#${id}`);
      assert.match(slide.imageAlt ?? "", /\S/);
    }
    // #slide-2 is purpose and #slide-3 is the get-all code. The GET /lab5/todos figure is on the next slide.
    assert.equal(findSlide("remote-arrays", "purpose").imageSrc, undefined);
    assert.equal(findSlide("remote-arrays", "get-all").imageSrc, undefined);
    const routes = getLectureDeck("next-routes")!.slides.map((slide) => slide.id);
    const hello = routes.indexOf("hello-ui");
    assert.equal(routes[hello - 1], "fetch-styles");
    assert.equal(routes[hello - 2], "fetch");
    assert.equal(routes[hello - 3], "hello-ui-intro");
    assert.deepEqual(routes.slice(hello, hello + 6), [
      "hello-ui",
      "hello-named",
      "hello-async",
      "hello-client",
      "hello-best",
      "hello-ui-part-2",
    ]);
    const calc = findSlide("next-routes", "calculator");
    const calc2 = findSlide("next-routes", "calculator-part-2");
    assert.equal(calc.code?.split("\n").length, 9);
    assert.equal(calc.codeHighlightLines, undefined);
    assert.equal(calc.codeAddedLines, undefined);
    assert.deepEqual(calc.links, [
      "http://localhost:3000/api/lab5/calculator?a=34&b=23&operation=add",
      "http://localhost:3000/api/lab5/calculator?a=34&b=23&operation=subtract",
      "http://localhost:3000/api/lab5/calculator?a=34&b=23&operation=multiply",
      "http://localhost:3000/api/lab5/calculator?a=34&b=23&operation=divide",
    ]);
    const shell = readFileSync(
      join(process.cwd(), "app/slides/_components/LectureDeckShell.tsx"),
      "utf8",
    );
    assert.match(shell, /lecture-slide-links-stack/);
    assert.match(shell, /slide\.links\.length > 2/);
    assert.match(shell, /target="_blank" rel="noopener noreferrer"/);
    assert.match(shell, /databaseDownloads\(slide\.links\) \? "Download: " : "Try it: "/);
    assert.match(shell, /download=\{databaseDownloads\(\[href\]\) \? "" : undefined\}/);
    const css = readFileSync(join(process.cwd(), "app/book/book.css"), "utf8");
    assert.match(css, /\.lecture-slide-links-stack\s*\{[^}]*flex-direction:\s*column/);
    assert.match(calc.code ?? "", /const \{ searchParams \} = request\.nextUrl;/);
    assert.match(calc.code ?? "", /searchParams\.get\("operation"\)/);
    assert.doesNotMatch(calc.code ?? "", /request\.nextUrl\.searchParams\.get/);
    assert.equal(calc2.codeStartLine, 10);
    assert.match(calc.code ?? "", /let result: number;$/);
    assert.match(calc2.code ?? "", /^ {2}switch \(operation\)/);
    assert.match(calc2.code ?? "", /return Response\.json\(\{ a, b, operation, result \}\);\n\}$/);
    assert.equal(calc2.code?.split("\n").length, 21);
  });

  it("keeps commands and source in code blocks, not bullets", () => {
    const hello = findSlide("installing-nodejs", "hello-js");
    const express = findSlide("installing-nodejs", "express");
    const createApp = findSlide(
      "creating-a-nextjs-react-application",
      "create-next-app",
    );
    const welcome = findSlide(
      "creating-a-nextjs-react-application",
      "welcome-page",
    );
    const git = findSlide("commit-to-github", "from-project");
    const ignore = findSlide("commit-to-github", "gitignore");
    const lab1 = findSlide("html-and-dom", "jsx-lab1");

    assert.match(
      lectureSlideCodeBlocks(hello).map((block) => block.code).join("\n"),
      /console\.log/,
    );
    assert.ok(!authoredSlideBullets(hello).some((row) => row.includes("console.log")));

    const expressCode = lectureSlideCodeBlocks(express)
      .map((block) => block.code)
      .join("\n");
    assert.match(expressCode, /npm install express/);
    assert.match(expressCode, /app\.listen\(4000\)/);
    assert.ok(!authoredSlideBullets(express).some((row) => row.includes("app.listen")));

    assert.equal(createApp.code, "npx create-next-app@16.3 webdev-client");
    assert.equal(createApp.codeLanguage, "bash");
    assert.match(welcome.code ?? "", /Welcome to Web Dev/);
    assert.equal(welcome.codeFile, "app/page.tsx");
    assert.match(git.code ?? "", /git push -u origin main/);
    assert.ok(!(git.bullets ?? []).some((row) => row.startsWith("`git ")));
    assert.match(ignore.code ?? "", /node_modules\//);
    assert.equal(ignore.codeFile, ".gitignore");
    assert.match(lab1.code ?? "", /wd-lab1/);
    assert.equal(lab1.codeFile, "app/labs/lab1/page.tsx");
  });

  it("marks incremental lecture snippets with added or highlight lines", () => {
    const link = findSlide("creating-a-nextjs-react-application", "link-to-lab1");
    const pancakes = findSlide("lists-and-tables", "pancakes-after");
    const signup = findSlide("kambaz-account", "signup");
    const cssImport = findSlide("css-intro", "import-css");
    const express = findSlide("installing-nodejs", "express");

    assert.deepEqual(link.codeAddedLines, [1, [6, 7]]);
    assert.deepEqual(pancakes.codeAddedLines, [[7, 16]]);
    assert.equal(signup.codeAddedLines, undefined);
    assert.deepEqual(cssImport.codeAddedLines, [1, 8]);
    const twPage = findSlide("tailwind-intro", "page");
    const navOffset = findSlide("kambaz-nav-styling", "offset");
    assert.equal(twPage.codeAddedLines, undefined);
    assert.equal(navOffset.codeAddedLines, undefined);
    const server = lectureSlideCodeBlocks(express).find((block) =>
      block.file === "server.js",
    );
    assert.ok(server);
    assert.equal(server.addedLines, undefined);
  });

  it("marks assignments toolbar lines that differ from the previous listing", () => {
    const slide = findSlide("kambaz-assignments-styling", "toolbar");
    const file = slide.codeFile;
    assert.equal(file, "app/(kambaz)/courses/[cid]/assignments/page.tsx");
    let previous: string | null = null;
    for (const slug of listLectureSlugs()) {
      const deck = getLectureDeck(slug);
      assert.ok(deck);
      for (const row of deck.slides) {
        if (slug === "kambaz-assignments-styling" && row.id === "toolbar") {
          assert.ok(previous, "a prior slide lists assignments/page.tsx");
          assert.deepEqual(slide.codeAddedLines, addedLineMarks(previous, slide.code ?? ""));
          return;
        }
        for (const block of lectureSlideCodeBlocks(row)) {
          if (block.file === file && block.code) previous = block.code;
        }
      }
    }
    assert.fail("toolbar slide not found in lecture order");
  });
});

/** Lines in `next` that are new or changed versus `prev` (exact line equality). */
function addedLineMarks(prev: string, next: string): Array<number | [number, number]> {
  const before = prev.replace(/\n$/, "").split("\n");
  const after = next.replace(/\n$/, "").split("\n");
  const n = before.length;
  const m = after.length;
  const dp = Array.from({ length: n + 1 }, () => new Uint16Array(m + 1));
  for (let i = n - 1; i >= 0; i--) {
    for (let j = m - 1; j >= 0; j--) {
      dp[i][j] =
        before[i] === after[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
    }
  }
  const kept = new Set<number>();
  let i = 0;
  let j = 0;
  while (i < n && j < m) {
    if (before[i] === after[j]) {
      kept.add(j + 1);
      i += 1;
      j += 1;
    } else if (dp[i + 1][j] >= dp[i][j + 1]) {
      i += 1;
    } else {
      j += 1;
    }
  }
  const changed: number[] = [];
  for (let line = 1; line <= m; line++) {
    if (!kept.has(line)) changed.push(line);
  }
  const marks: Array<number | [number, number]> = [];
  let start: number | null = null;
  let end: number | null = null;
  const flush = () => {
    if (start == null || end == null) return;
    marks.push(start === end ? start : [start, end]);
    start = null;
    end = null;
  };
  for (const line of changed) {
    if (start == null || end == null) {
      start = end = line;
      continue;
    }
    if (line === end + 1) {
      end = line;
      continue;
    }
    flush();
    start = end = line;
  }
  flush();
  return marks;
}

describe("Chapter 3 decks: code, then the live demo", () => {
  /** Every book `<CodeBlock file=…>` body for `file` in the Chapter 3 sections. */
  function ch3BookListings(file: string): string[] {
    const dirs = ["app/book/ch1/sections", "app/book/ch2/sections", "app/book/ch3/sections", "app/book/ch4/sections"].map((d) => join(process.cwd(), d));
    const escape = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const pattern = new RegExp(
      `file="${escape(file)}"\\s*>\\{\`([\\s\\S]*?)\`\\}</CodeBlock>`,
      "g",
    );
    return dirs
      .flatMap((dir) => readdirSync(dir).filter((name) => name.endsWith(".tsx")).map((name) => join(dir, name)))
      .flatMap((path) =>
        [...readFileSync(path, "utf8").matchAll(pattern)].map(
          (match) => Function(`"use strict"; return \`${match[1]}\`;`)() as string,
        ),
      );
  }

  it("never puts code and a live demo on the same slide", () => {
    for (const slug of SPLIT_DEMO_DECKS) {
      for (const slide of getLectureDeck(slug)!.slides) {
        const hasCode = Boolean(slide.code || slide.codeBlocks?.length);
        assert.ok(!(hasCode && slide.embed), `${slug}#${slide.id} has code and a live demo`);
      }
    }
  });

  it("follows each demo's code with a demo-only slide that keeps the talking points", () => {
    let demos = 0;
    for (const slug of SPLIT_DEMO_DECKS) {
      const slides = getLectureDeck(slug)!.slides;
      slides.forEach((slide, index) => {
        if (!slide.embed) return;
        // Ch4 Kambaz demos of a whole screen with no single listing of their own.
        if (["kambaz-dashboard-crud#edit", "kambaz-account-context#signin"].includes(`${slug}#${slide.id}`)) return;
        // Foreshadowing demos of the real form and card, before their code (Jose asked for them).
        if (
          [
            "kambaz-courses-store#why-not-local",
            "kambaz-dashboard-crud#purpose",
            "kambaz-dashboard-crud#delete",
            "kambaz-modules-store#editor-intro",
            "kambaz-modules-store#controls-intro",
            "kambaz-modules-store#buttons-intro",
            "kambaz-course-enrollments#enroll-card-intro",
          ].includes(`${slug}#${slide.id}`)
        )
          return;
        demos += 1;
        assert.equal(slide.kind, "demo", `${slug}#${slide.id}`);
        assert.match(slide.id, /-live$/, `${slug}#${slide.id}`);
        assert.ok(slide.title.length <= LECTURE_TITLE_MAX_CHARS, `${slug}#${slide.id} title`);
        const base = slide.id.replace(/-live$/, "");
        const prev = slides[index - 1]!;
        assert.ok(prev.code, `${slug}#${slide.id} comes right after its code`);
        assert.ok(
          prev.id === base || prev.id.startsWith(`${base}-`),
          `${slug}#${slide.id} follows ${base}, not ${prev.id}`,
        );
        // Talking points sit on the demo, on the first code slide when the demo is too tall,
        // or on the explanation slide (`-intro`) right before a code slide the text would bury.
        const first = findSlide(slug, base);
        const intro = slides.find((row) => row.id === `${base}-intro`);
        assert.ok(
          (slide.bullets?.length ?? 0) > 0 || (first.bullets?.length ?? 0) > 0 || (intro?.bullets?.length ?? 0) > 0,
          `${slug}#${slide.id} lost its talking points`,
        );
        // Joined back together, the split listing is the book listing.
        // Ch2 step snapshots the book never lists on their own (unchanged by the split).
        const snapshots = ["labs-index-toc", "lab2-page", "lab3-page"].map((id) => `single-page-navigation#${id}`);
        if (!first.codeFile || snapshots.includes(`${slug}#${base}`)) return;
        // Graded A4 answers are slides-only: they join back into the embed the demo runs.
        // assignment solution, intentionally not in book.
        const slidesOnly: Record<string, string> = {
          "kambaz-account-pages#profile": "app/book/ch4/embeds/_styled/account/profile/page.tsx",
          "kambaz-modules-store#page": "app/book/ch4/embeds/_styled/courses/cid/modules/page.tsx",
          // assignment solution, intentionally not in book (§4.10.5.6 Sign up via createUser, §4.10.7).
          "kambaz-account-pages#signup": "app/slides/_components/embeds/enrollments/account/signup/page.tsx",
          "kambaz-course-enrollments#enroll-dash": "app/slides/_components/embeds/enrollments/dashboard/Dashboard.tsx",
          "kambaz-people-table#people-table":
            "app/slides/_components/embeds/enrollments/courses/cid/people/table/PeopleTable.tsx",
        };
        const embedFile = slidesOnly[`${slug}#${base}`];
        const book = embedFile ? [readFileSync(embedFile, "utf8")] : ch3BookListings(first.codeFile);
        // Slides may lay code out more compactly than the book; compare ignoring whitespace.
        const flat = (text: string) => text.replace(/\s+/g, " ");
        const joined = flat(joinedListing(slug, base));
        assert.ok(
          book.some((listing: string) => flat(listing).includes(joined)),
          `${slug}#${base} parts must join back into the book ${first.codeFile}`,
        );
      });
    }
    assert.equal(demos, 112);
  });

  it("keeps one code slide unless a listing is long, and never leaves a tiny tail", () => {
    const split: string[] = [];
    for (const slug of SPLIT_DEMO_DECKS) {
      for (const slide of getLectureDeck(slug)!.slides) {
        assert.ok(slide.title.length <= LECTURE_TITLE_MAX_CHARS, `${slug}#${slide.id} title`);
        if (!slide.code || slide.embed) continue;
        const base = slide.id.replace(/-part-\d+$/, "");
        const ids = getLectureDeck(slug)!.slides.map((row) => row.id);
        if (!ids.includes(`${base}-live`)) continue;
        const lines = slide.code.split("\n");
        // Lone <br /> lines move up onto the line before.
        // §3.5.10 UtilityTypes keeps the book listing's own `{" "}` / `<br />` lines byte for byte.
        assert.ok(
          `${slug}#${slide.id}` === "typescript-types#utility" ||
            !lines.some((line) => /^\s*<br\s*\/>\s*$/.test(line)),
          `${slug}#${slide.id} has a lone <br /> line`,
        );
        for (const line of [
          ...expandLineMarks(slide.codeHighlightLines),
          ...expandLineMarks(slide.codeAddedLines),
        ]) {
          assert.ok(line <= lines.length, `${slug}#${slide.id} mark ${line} past ${lines.length}`);
        }
        if (/-part-\d+$/.test(slide.id)) {
          split.push(`${slug}#${slide.id}`);
          assert.ok(slide.codeStartLine && slide.codeStartLine > 1, `${slug}#${slide.id}`);
          assert.doesNotMatch(slide.title, /\(\d+\/\d+\)/, `${slug}#${slide.id} needs a descriptive title`);
          assert.ok(lines.length >= 10, `${slug}#${slide.id} is a tiny tail`);
        }
      }
    }
    // Split only at a natural boundary: before return, or table header vs body.
    assert.deepEqual(split, [
      "booleans-and-conditionals#boolean-sample-part-2",
      "javascript-arrays#simple-part-2",
      "javascript-objects#house-part-2",
      "spread-and-destructuring#destructing-imports-part-2",
      "kambaz-database#nav-part-2",
      "kambaz-database#nav-part-3",
      "kambaz-courses-data#course-nav-part-2",
      "kambaz-modules-data#page-part-2",
      "kambaz-assignments-data#list-part-2",
      "kambaz-assignments-data#people-part-2",
      "form-state-types#array-part-2",
      "prop-drilling-and-url#url-form-part-2",
      "kambaz-courses-store#store-part-2",
      "kambaz-dashboard-crud#add-part-2",
      "kambaz-dashboard-crud#add-part-3",
      "kambaz-dashboard-crud#add-part-4",
      "kambaz-modules-store#store-part-2",
      "kambaz-modules-store#store-part-3",
      "kambaz-modules-store#page-part-2",
      "kambaz-account-context#signin-part-2",
      "kambaz-account-pages#profile-part-2",
      "kambaz-account-pages#profile-part-3",
      "kambaz-account-pages#signup-part-2",
      "kambaz-course-enrollments#enroll-dash-part-2",
      "kambaz-course-enrollments#enroll-dash-part-3",
      "kambaz-course-enrollments#enroll-dash-part-4",
      "kambaz-people-table#people-table-part-2",
      "kambaz-people-table#people-table-part-3",
      "kambaz-people-table#people-table-part-4",
      "kambaz-people-table#people-table-part-5",
    ]);
    assert.match(findSlide("javascript-arrays", "simple-part-2").code!, /^ {2}return \($/m);
    assert.match(findSlide("spread-and-destructuring", "destructing-imports-part-2").code!, /^ {8}<tbody>/);
    const spread = getLectureDeck("spread-and-destructuring")!.slides.map((slide) => slide.id);
    assert.deepEqual(spread.slice(2, 4), ["spread", "spread-live"]);
    assert.equal(slideBullets("spread-and-destructuring", "spread"), undefined);
    assert.equal(slideBullets("spread-and-destructuring", "spread-live")?.length, 3);
    assert.match(findSlide("spread-and-destructuring", "spread").code!, /arr1 = \{JSON\.stringify\(arr1\)\} <br \/>/);
    assert.equal(getLectureDeck("optional-chaining")!.slides.filter((slide) => slide.code).length, 1);
  });
});

describe("explanation text never buries the code", () => {
  // Rendered at 1280x800, a slide whose bullets wrap past ~8 lines (about 48
  // characters per line at slide size) or that has 4+ bullets pushes its code
  // below the fold, so that text gets its own `<id>-intro` slide first.
  const wrappedLines = (bullets: string[]) =>
    bullets.reduce((sum, text) => sum + Math.ceil(text.replace(/[`*]/g, "").length / 48), 0);

  it("keeps code slides to 3 short bullets or fewer", () => {
    for (const deck of listLectureDecks()) {
      for (const slide of deck.slides) {
        if (!(slide.code || slide.codeBlocks?.length) || !slide.bullets?.length) continue;
        // A few short lines of code still fit under 4 bullets (usestate-counter#hook-pair).
        const shortCode = (slide.code ?? "").split("\n").length <= 3;
        assert.ok(slide.bullets.length <= 3 || shortCode, `${deck.slug}#${slide.id} has ${slide.bullets.length} bullets above its code`);
        assert.ok(wrappedLines(slide.bullets) <= 8, `${deck.slug}#${slide.id} text pushes its code down`);
      }
    }
  });

  it("puts each explanation slide right before its code, with no code of its own", () => {
    let intros = 0;
    for (const deck of listLectureDecks()) {
      const ids = deck.slides.map((row) => row.id);
      deck.slides.forEach((slide, index) => {
        // `-why` where the deck already used `<id>-intro` (lists-and-tables#images-intro).
        const base = slide.id.replace(/-(intro|why)$/, "");
        if (base === slide.id || !ids.includes(base) || slide.code) return;
        intros += 1;
        let code = deck.slides[index + 1]!;
        // fetch is introduced on its own slide immediately before the first call.
        if (deck.slug === "next-routes" && slide.id === "hello-ui-intro" && code.id === "fetch") {
          assert.equal(deck.slides[index + 2]?.id, "fetch-styles");
          code = deck.slides[index + 3]!;
        }
        if (deck.slug === "kambaz-account-rest" && slide.id === "dao-intro" && code.id === "dao-architecture") {
          code = deck.slides[index + 2]!;
        }
        assert.equal(code.id, base, `${deck.slug}#${slide.id} comes right before ${base}`);
        assert.ok(code.code || code.codeBlocks?.length, `${deck.slug}#${base} has the code`);
        const bulletsOnCode = deck.slug === "async-http" && code.id === "cors";
        if (bulletsOnCode) {
          assert.ok((code.bullets?.length ?? 0) > 0, "async-http#cors states what app.use(cors()) allows");
        } else {
          assert.ok(!code.bullets?.length, `${deck.slug}#${base} keeps its text on the intro`);
        }
        assert.ok(slide.bullets?.length, `${deck.slug}#${slide.id} has the explanation`);
        // Foreshadowing demo: the row the next code slide builds (Jose asked for it).
        const foreshadow = ["kambaz-modules-store#editor-intro", "kambaz-modules-store#controls-intro", "kambaz-modules-store#buttons-intro", "kambaz-course-enrollments#enroll-card-intro"].includes(`${deck.slug}#${slide.id}`);
        assert.ok(!slide.code && !slide.codeBlocks && (!slide.embed || foreshadow), `${deck.slug}#${slide.id} is text only`);
        assert.ok(code.title.length <= LECTURE_TITLE_MAX_CHARS, `${deck.slug}#${base} title`);
      });
    }
    assert.equal(intros, 251);
  });

  it("splits path-params-and-todos TOC into explanation, then code", () => {
    const ids = getLectureDeck("path-params-and-todos")!.slides.map((row) => row.id);
    assert.equal(ids[2], "toc-intro");
    assert.equal(ids[3], "toc");
    assert.equal(findSlide("path-params-and-todos", "toc").title, "TOC maps links and highlights (code)");
  });
});

describe("kambaz-assignments-data AssignmentItem", () => {
  it("shows the §2.4.7 AssignmentItem byte-identical right before the page that imports it", () => {
    const book = readFileSync(join(process.cwd(), "app/book/ch2/sections/KambazStyling.tsx"), "utf8");
    const m = book.match(/<CodeBlock[^>]*?name="AssignmentItem"[^>]*>\{`([\s\S]*?)`\}<\/CodeBlock>/);
    assert.ok(m);
    const listing = m[1].replace(/\\`/g, "`").replace(/\\\$/g, "$");
    const deck = getLectureDeck("kambaz-assignments-data");
    assert.ok(deck);
    const ids = deck.slides.map((s) => s.id);
    const slide = findSlide("kambaz-assignments-data", "assignment-item");
    assert.equal(slide.code, listing);
    assert.equal(slide.embed, undefined);
    assert.equal(ids.indexOf("assignment-item") + 1, ids.indexOf("list"));
  });
});

describe("form-state-types demo titles", () => {
  it("gives each demo slide a title distinct from its intro slide", () => {
    const expected = {
      date: "Date: live demo",
      object: "Object: spread, then overwrite: live demo",
      array: "Array: copy, then add or filter: live demo",
    } as const;
    for (const [base, title] of Object.entries(expected)) {
      const intro = findSlide("form-state-types", `${base}-intro`);
      const live = findSlide("form-state-types", `${base}-live`);
      assert.equal(live.title, title);
      assert.notEqual(live.title, intro.title);
      assert.ok(live.title.length <= LECTURE_TITLE_MAX_CHARS);
    }
  });
});

describe("parameterizing-components §3.8.1.1 children slides", () => {
  it("copies each listing from the book byte for byte, in the book's order", () => {
    const book = readFileSync(join(process.cwd(), "app/book/ch3/sections/StylingAndComponents.tsx"), "utf8");
    const listing = (name: string) => {
      const m = book.match(new RegExp(`<CodeBlock[^>]*?name="${name}"[^>]*>\\{\`([\\s\\S]*?)\`\\}</CodeBlock>`));
      assert.ok(m, name);
      return m[1].replace(/\\`/g, "`").replace(/\\\$/g, "$");
    };
    const order = ["Box", "BoxDemo", "Margin", "Border", "Padding", "Content", "BoxModelDemo", "NestingOrderDemo", "Card", "CardHeader", "CardBody", "CardDemo"];
    const deck = getLectureDeck("parameterizing-components")!;
    const shown: string[] = [];
    for (const slide of deck.slides) {
      for (const block of lectureSlideCodeBlocks(slide)) {
        const name = block.file?.match(/children\/(\w+)\.tsx$/)?.[1];
        if (!name) continue;
        assert.equal(block.code, listing(name), name);
        shown.push(name);
      }
    }
    assert.deepEqual(shown, order);
    assert.equal(findSlide("parameterizing-components", "layers").codeBlocks?.length, 4);
  });
});

describe("client-and-server §3.7.4–3.7.5 API slides", () => {
  const listings: Record<string, string> = {
    pathname: "PathnameDemo",
    "client-page": "ClientApis (after step 1)",
    "search-params": "SearchParamsDemo",
    suspense: "ClientApis (after step 2)",
    window: "WindowDemo",
    geolocation: "GeolocationDemo",
    map: "MapEmbed",
    "client-ip": "ClientIpDemo",
    "client-time": "ClientTime",
    "server-time": "ServerTimeDemo",
    "server-page": "ServerApis (after step 1)",
    os: "OsDemo",
    "env-client-check": "EnvClientCheck",
    env: "EnvDemo",
    "request-headers": "RequestHeadersDemo",
    weather: "WeatherDemo",
    "visit-counter": "VisitCounterDemo",
    "child-process": "ChildProcessDemo",
  };
  it("copies each listing from the book byte for byte, in the book's order", () => {
    const book = readFileSync(join(process.cwd(), "app/book/ch3/sections/StylingAndComponents.tsx"), "utf8");
    const ids = getLectureDeck("client-and-server")!.slides.map((s) => s.id);
    let last = -1;
    for (const [id, name] of Object.entries(listings)) {
      const re = new RegExp(`<CodeBlock[^>]*?name="${name.replace(/[()]/g, "\\$&")}"[^>]*>\\{\`([\\s\\S]*?)\`\\}</CodeBlock>`);
      const m = book.match(re);
      assert.ok(m, name);
      const listing = m[1].replace(/\\`/g, "`").replace(/\\\$/g, "$");
      assert.equal(findSlide("client-and-server", id).code, listing, id);
      assert.ok(ids.indexOf(id) > last, `${id} in book order`);
      last = ids.indexOf(id);
    }
  });
  it("shows each lab page listing only at its first step or when Suspense is added", () => {
    const pages = getLectureDeck("client-and-server")!.slides.filter((s) => /\/(client|server)-apis\/page\.tsx$/.test(s.codeFile ?? ""));
    assert.deepEqual(pages.map((s) => s.id), ["client-page", "suspense", "server-page"]);
  });
});

describe("Present mode survives Continue to the next deck", () => {
  const shell = readFileSync(join(process.cwd(), "app/slides/_components/LectureDeckShell.tsx"), "utf8");

  it("fullscreens the page, not the per-deck stage that unmounts", () => {
    const calls = [...shell.matchAll(/requestNativeFullscreen\(([^)]*)\)/g)].map((m) => m[1]);
    assert.ok(calls.length >= 2);
    for (const target of calls) assert.equal(target, "document.documentElement");
    assert.doesNotMatch(shell, /nativeFullscreenElement\(document\) === stageRef/);
  });

  it("continues with client-side navigation and never exits fullscreen on unmount", () => {
    assert.match(shell, /<Link\s+href=\{continueHref\}/);
    assert.doesNotMatch(shell, /window\.location(\.href)?\s*=|window\.location\.assign/);
    assert.doesNotMatch(shell, /return \(\) => \{?\s*void exitNativeFullscreen/);
  });
});

describe("demo-stage form controls", () => {
  it("never gives checkboxes or radios the text-field box", () => {
    const css = readFileSync(join(process.cwd(), "app/book/book.css"), "utf8");
    const rules = [...css.matchAll(/([^{}]+)\{([^}]*)\}/g)].map(([, sel, body]) => ({ sel, body }));
    const textRule = rules.find((r) => /\.lecture-demo-frame-body input/.test(r.sel) && /min-width/.test(r.body));
    assert.ok(textRule, "text-input rule exists");
    for (const sel of textRule.sel.split(",").map((s) => s.trim()).filter((s) => / input/.test(s))) {
      assert.match(sel, /input:not\(\[type="checkbox"\]\):not\(\[type="radio"\]\)$/, sel);
    }
    const box = rules.find((r) => /input\[type="checkbox"\]/.test(r.sel) && /input\[type="radio"\]/.test(r.sel));
    assert.ok(box, "checkbox/radio rule exists");
    assert.match(box.body, /width: 1em;/);
    assert.match(box.body, /min-width: 0;/);
    assert.match(box.body, /padding: 0;/);
  });
});

describe("Chapter 4 account §4.10.7 assignment slides", () => {
  // assignment solution, intentionally not in book: the slides must join back into the
  // working embed files instead (app/slides/_components/embeds/enrollments).
  const embeds: Record<string, string> = {
    "kambaz-course-enrollments#enroll-store": "store/enrollmentsStore.ts",
    "kambaz-course-enrollments#enroll-card": "dashboard/CourseCard.tsx",
    "kambaz-course-enrollments#enroll-dash": "dashboard/Dashboard.tsx",
    "kambaz-account-pages#people-context": "account/AccountContext.tsx",
    "kambaz-account-pages#signup": "account/signup/page.tsx",
    "kambaz-account-pages#signup-signin": "account/signin/page.tsx",
    "kambaz-people-table#people-page": "courses/cid/people/table/page.tsx",
    "kambaz-people-table#people-table": "courses/cid/people/table/PeopleTable.tsx",
  };
  it("joins each split listing back into its working embed file", () => {
    for (const [key, file] of Object.entries(embeds)) {
      const [slug, id] = key.split("#");
      const source = readFileSync(join(process.cwd(), "app/slides/_components/embeds/enrollments", file), "utf8");
      assert.equal(`${joinedListing(slug, id)}\n`, source, key);
    }
  });
  it("uses the Chapter 5 client names for enrollments and users", () => {
    const text = ["kambaz-account-pages", "kambaz-course-enrollments", "kambaz-people-table"].map(slideText).join("\n");
    for (const name of ["enrollIntoCourse", "unenrollFromCourse", "createUser", "updateUser", "deleteUser"]) {
      assert.match(text, new RegExp(name), name);
    }
  });
});

describe("inline code in slide text", () => {
  const allow = new Set(["macOS", "iOS", "iPhone", "iPad", "camelCase", "eXtensible", "xAI"]);
  const camel = /\b[a-z][a-z0-9]*[A-Z][A-Za-z0-9]*\b/g;
  const call = /\b[A-Za-z_$][\w$]*\(\)/g;

  it("backticks camelCase names and calls in bullets and titles", () => {
    const bare: string[] = [];
    for (const deck of listLectureDecks()) {
      for (const slide of deck.slides) {
        const fields = [slide.title, ...(slide.bullets ?? []), slide.imageCaption, slide.interactiveHint];
        for (const raw of fields) {
          if (!raw) continue;
          const plain = raw
            .replace(/\[[^\]]+\]\([^)]+\)/g, " ")
            .replace(/\*\*[^*]+\*\*/g, " ")
            .split("`")
            .filter((_, index) => index % 2 === 0)
            .join(" ");
          const found = [...(plain.match(camel) ?? []), ...(plain.match(call) ?? [])].filter(
            (word) => !allow.has(word),
          );
          if (found.length) bare.push(`${deck.slug}#${slide.id}: ${found.join(", ")}`);
        }
      }
    }
    assert.deepEqual(bare, []);
  });
});

describe("diagram fit", () => {
  it("scales uniformly to the leftover slot and does not overflow either axis", () => {
    const wide = diagramFitScale(800, 600, 1600, 400);
    assert.equal(wide, 0.5);
    assert.ok(1600 * wide <= 800);
    assert.ok(400 * wide <= 600);

    const fillHeight = diagramFitScale(1100, 480, 1480, 660);
    assert.ok(Math.abs(660 * fillHeight - 480) < 0.02);
    assert.ok(1480 * fillHeight <= 1100 + 0.02);

    assert.equal(diagramFitScale(0, 400, 100, 50), 1);
    assert.equal(diagramFitScale(400, 400, 0, 50), 1);
  });

  it("keeps diagram labels at the slide 9 size, not the bullet size", () => {
    assert.equal(DIAGRAM_LABEL_TARGET_PX, 24);
    assert.equal(diagramMinFontPx(1680, 50.4), 24);
    assert.equal(diagramMinFontPx(800, 36), 24);
    assert.ok(fontPxThatFits("enroll", 420, 32) > 40);
    const shared = 440;
    const widths = balanceBoxWidths(
      [
        { name: "People", lines: ["PeopleTable"] },
        { name: "courses client", lines: ["axios"] },
        {
          name: "CourseRoutes",
          lines: [
            "GET /api/users/:userId/courses",
            "DELETE /api/users/:uid/courses/:cid",
          ],
        },
        { name: "EnrollmentsDao", lines: ["populate"] },
        { name: "enrollments", lines: ["MongoDB"] },
      ],
      shared,
      46,
      38,
    );
    assert.ok(widths[0]! < shared, "People is narrower");
    assert.ok(widths[1]! > widths[0]!, "courses client fits its title");
    assert.ok(widths[2]! > shared, "CourseRoutes is wider");
    assert.ok(widths[3]! > widths[0]!, "EnrollmentsDao fits its title");
    assert.ok(widths[4]! < widths[2]!, "enrollments is narrower than the route list");
  });

  it("stops a tall drawing at the CRUD Users slide 2 height", () => {
    const slideHeight = 800;
    const cap = slideHeight * DIAGRAM_MAX_HEIGHT_OF_SLIDE;
    const stretched = diagramFitScale(1240, 598, 1852, 852, cap);
    assert.ok(852 * stretched <= cap + 0.02);
    const slide2 = diagramFitScale(1240, 440, 876, 188, cap);
    assert.ok(Math.abs(slide2 - 1240 / 876) < 0.001);
    assert.ok(188 * slide2 <= cap + 0.02);
  });

  it("caps open-space stacks by line gap and ignores pills above the label", () => {
    assert.equal(stackedLabelGap(100, 40, [{ x: 100, y: 40 }]), 0);
    assert.equal(
      stackedLabelGap(100, 80, [
        { x: 100, y: 40 },
        { x: 100, y: 80 },
        { x: 400, y: 50 },
      ]),
      40,
    );
    assert.equal(stackedLabelGap(100, 80, [{ x: 130, y: 40 }]), 0);

    const enrollments = [
      { x: 8, y: 16, width: 196, height: 170 },
      { x: 296, y: 16, width: 196, height: 170 },
    ];
    assert.equal(openGapWidth(250, 222, enrollments), 92);

    const modules = [
      { x: 12, y: 32, width: 220, height: 138 },
      { x: 364, y: 16, width: 220, height: 170 },
    ];
    assert.equal(openGapWidth(298, 222, modules), 132);
    assert.ok(222 <= 170 + DIAGRAM_OPEN_GAP_Y_PAD);

    const actors = [
      { x: 28, y: 18, width: 400, height: 64 },
      { x: 520, y: 18, width: 400, height: 64 },
    ];
    assert.equal(openGapWidth(474, 150, actors), 0);
    assert.equal(fontPxThatFits("Session Store", 400, 16) >= DIAGRAM_LABEL_TARGET_PX, true);
  });

  it("draws session sequences as boxes that fill the leftover slot", () => {
    for (const draw of [
      OneCurrentUserDiagram,
      SessionCreateDiagram,
      SessionUpdateDiagram,
      SessionReadDiagram,
    ]) {
      const html = renderToStaticMarkup(draw());
      assert.match(html, /data-diagram-natural/, draw.name);
      assert.match(html, /<rect[^>]*width="400"/, draw.name);
      const labels = [...html.matchAll(/<text[^>]*y="([\d.]+)"[^>]*>([^<]*)<\/text>/g)].map((match) => ({
        y: Number(match[1]),
        text: match[2] ?? "",
      }));
      const actorBottom = 18 + 64;
      const message = labels.filter((label) => label.y > actorBottom + DIAGRAM_OPEN_GAP_Y_PAD);
      assert.ok(message.length >= 2, draw.name);
      const ys = [...new Set(message.map((label) => label.y))].sort((a, b) => a - b);
      const gaps = ys.slice(1).map((y, index) => y - ys[index]!);
      const stacked = gaps.filter((gap) => gap < 70);
      assert.ok(stacked.length > 0, `${draw.name} ${gaps.join(",")}`);
      for (const gap of stacked) assert.ok(gap >= 40, `${draw.name} line gap ${gap}`);
      assert.ok(Math.min(...message.map((label) => label.y)) >= actorBottom + 64, draw.name);
    }
  });

  it("measures a SQL cell by its column, not the whole table", () => {
    const rect = { x: 36, y: 96, width: 580, height: 134 };
    const lines = [
      { x1: 186, y1: 96, x2: 186, y2: 230 },
      { x1: 466, y1: 96, x2: 466, y2: 230 },
    ];
    assert.equal(tableColumnWidth(111, rect, lines), 150);
    assert.equal(tableColumnWidth(326, rect, lines), 280);
    assert.equal(tableColumnWidth(523, rect, lines), 150);
    assert.equal(tableColumnWidth(326, rect, []), null);
    const name = fontPxThatFits("Rocket Propulsion", 280, 12);
    const id = fontPxThatFits("RS101", 150, 12);
    assert.ok(name * 17 * 0.61 <= 280);
    assert.ok(id > name);
  });

  it("does not treat a react-icon viewBox as the diagram canvas", () => {
    assert.equal(isLectureIconSvg("1em", "1em"), true);
    assert.equal(isLectureIconSvg(null, null), false);
    assert.equal(isLectureIconSvg("1316", null), false);
  });

  it("fits every diagram in the leftover slide height", () => {
    const css = readFileSync(join(process.cwd(), "app/book/book.css"), "utf8");
    const shell = readFileSync(
      join(process.cwd(), "app/slides/_components/LectureDeckShell.tsx"),
      "utf8",
    );
    assert.match(css, /data-diagram-fit="stack"/);
    assert.match(css, /\.lecture-diagram-fit \{/);
    assert.match(css, /\[data-diagram-map="true"\] > \.lecture-diagram-fit/);
    assert.match(css, /align-items:\s*flex-end/);
    assert.match(css, /margin-top:\s*1\.35rem/);
    assert.match(shell, /data-diagram-map=\{mapDiagram \? "true"/);
    assert.doesNotMatch(css, /max-height:\s*125%/);
    assert.doesNotMatch(css, /max-width:\s*125%/);
    assert.match(shell, /data-diagram-fit=\{hasFittedDiagram \? "stack"/);
    assert.match(shell, /<DiagramFit /);
    const stacks = readFileSync(
      join(process.cwd(), "app/slides/_components/diagrams/StackDiagrams.tsx"),
      "utf8",
    );
    assert.match(stacks, /data-diagram-natural/);
    const fit = readFileSync(
      join(process.cwd(), "app/slides/_components/diagrams/DiagramFit.tsx"),
      "utf8",
    );
    assert.match(fit, /data-diagram-natural/);
    assert.match(fit, /tableColumnWidth/);
    assert.doesNotMatch(shell, /data-flow-diagram/);

    const env = readFileSync(
      join(process.cwd(), "app/slides/_components/diagrams/EnvSameCodeDiagram.tsx"),
      "utf8",
    );
    assert.match(env, /#ffe59a/);
    assert.match(env, /#a4c2f4/);
    assert.match(env, /#dc2626/);
    assert.match(env, /data-diagram-stretch/);
    assert.match(css, /\.book-shell \.env-same-code code \{[^}]*white-space:\s*nowrap/);
    assert.match(css, /\.book-shell \.env-same-code code \{[^}]*background:\s*transparent/);
    assert.doesNotMatch(env, /DiagramFrame/);
    assert.doesNotMatch(env, /useLayoutEffect/);
    assert.doesNotMatch(env, /border-neutral-800/);
  });

  it("opens hub deck links in a new tab", () => {
    const hub = readFileSync(
      join(process.cwd(), "app/slides/_components/SlidesHub.tsx"),
      "utf8",
    );
    assert.equal(hub.match(/target="_blank"/g)?.length, 2);
    assert.equal(hub.match(/rel="noopener noreferrer"/g)?.length, 2);
    assert.match(hub, /href=\{`\/2026\/fall\/webdev\/slides\/\$\{deck\.slug\}`\} target="_blank"/);
  });

  it("names Axios as the AJAX library on the async-http purpose slide", () => {
    const purpose = findSlide("async-http", "purpose");
    assert.equal(
      purpose.bullets?.[2],
      "Axios implements AJAX (Asynchronous JavaScript and XML) to send HTTP requests and receive responses asynchronously from the browser to a remote server.",
    );
    assert.equal(findSlide("async-http", "what-is-rest").title, "RESTful Web APIs");
    const slides = getLectureDeck("async-http")!.slides;
    const purposeAt = slides.findIndex((slide) => slide.id === "purpose");
    const definedAt = slides.findIndex((slide) => slide.id === "axios-lib");
    assert.ok(purposeAt >= 0 && definedAt > purposeAt);
    assert.match(
      (slides[definedAt]?.bullets ?? []).join("\n"),
      /Axios is a small, popular library for HTTP requests in the browser/,
    );
    assert.deepEqual(
      slides.slice(definedAt + 1, definedAt + 5).map((slide) => slide.id),
      ["http-methods-crud", "what-is-rest", "rest-conventions", "crud-courses"],
    );
    assert.equal(slides.length, 48);
    const assignmentClient = findSlide("async-http", "assignment-client");
    const objectsAsync = findSlide("async-http", "objects-async");
    assert.ok(
      slides.findIndex((slide) => slide.id === "assignment-client") ===
        slides.findIndex((slide) => slide.id === "objects-async") - 1,
    );
    assert.equal(assignmentClient.codeFile, "app/labs/lab5/client.ts");
    assert.deepEqual(assignmentClient.codeAddedLines, [[1, 3], [6, 7]]);
    assert.equal(
      assignmentClient.code,
      `const ASSIGNMENT_API = \`\${HTTP_SERVER}/lab5/assignment\`;
export const fetchAssignment = async () => {
  const response = await axios.get(ASSIGNMENT_API);
  return response.data;
};
export const updateTitle = async (title: string) => {
  const response = await axios.get(\`\${ASSIGNMENT_API}/title/\${title}\`);
  return response.data;
};`,
    );
    assert.match(objectsAsync.code ?? "", /client\.fetchAssignment\(\)/);
    assert.match(objectsAsync.code ?? "", /client\.updateTitle\(/);
  });
});

describe("Chapter 5 and 6 title covers", () => {
  const ICONS = ["server", "code", "link", "check", "database", "user", "cloud"];

  it("gives every chapter 5 and 6 opener a cover", () => {
    for (const lecture of listLectures()) {
      if (lecture.chapter !== 5 && lecture.chapter !== 6) continue;
      const title = getLectureDeck(lecture.slug)!.slides[0]!;
      assert.equal(title.id, "title", lecture.slug);
      assert.equal(title.kind, "title", lecture.slug);
      assert.ok(title.cover, `${lecture.slug} title slide needs a cover`);
      assert.match(title.cover.color, /^#[0-9A-Fa-f]{6}$/, lecture.slug);
      assert.ok(ICONS.includes(title.cover.icon), lecture.slug);
      assert.ok(title.cover.headline.length > 0 && title.cover.headline.length <= 42, lecture.slug);
    }
    const youtube = findSlide("youtube-api", "title");
    assert.equal(youtube.cover?.color, "#7C1D1D");
    assert.equal(youtube.cover?.headline, "YouTube API");
    assert.equal(findSlide("youtube-api", "api").kind, "content");
    assert.equal(findSlide("youtube-api", "api-key").kind, "content");
  });
});

describe("Chapter 5 next-up slides", () => {
  it("name the next deck by its cover title", () => {
    for (const l of listLectures().filter((l) => l.chapter === 5)) {
      const next = adjacentLectureSlugs(l.slug).next?.slug;
      const nextDeck = next ? getLectureDeck(next) : undefined;
      if (!nextDeck || nextDeck.slides[0]?.cover === undefined || getLecture(next!)?.chapter !== 5) continue;
      const nextUp = getLectureDeck(l.slug)!.slides.filter((s) => s.title.startsWith("Next:")).pop();
      if (!nextUp) continue;
      assert.equal(nextUp.title, `Next: ${nextDeck.slides[0].cover!.headline}`, l.slug);
    }
  });
});

describe("restored chapter 6 closing slides", () => {
  const restored = [
    "mongo-apis",
    "atlas-node",
    "atlas-sessions",
    "kambaz-courses-db",
    "kambaz-modules-db",
    "kambaz-modules-embedded-db",
    "kambaz-enrollments-db",
  ] as const;

  it("ends each deck with its recap, then a Next slide named for the next cover", () => {
    for (const slug of restored) {
      const slides = getLectureDeck(slug)!.slides;
      const recap = slides.at(-2)!;
      const last = slides.at(-1)!;
      assert.equal(recap.id, "recap", slug);
      assert.match(recap.title, /recap/i, slug);
      if (slug === "kambaz-courses-db") {
        // The closing slide is the A/B modules path choice, not a single Next cover.
        assert.equal(last.id, "choose-modules", slug);
        assert.deepEqual(
          last.paths?.map((path) => path.slug),
          ["kambaz-modules-db", "kambaz-modules-embedded-db"],
        );
      } else {
        assert.equal(last.id, "next-up", slug);
        const nextSlug = adjacentLectureSlugs(slug).next?.slug;
        const headline = getLectureDeck(nextSlug!)!.slides[0]!.cover!.headline;
        assert.equal(last.title, `Next: ${headline}`, slug);
      }
      assert.doesNotMatch(slideText(slug), /redux/i, slug);
      assert.doesNotMatch(slideText(slug), /\bseed\b/i, slug);
      if (slug !== "mongo-apis") assert.doesNotMatch(slideText(slug), /fury123/, slug);
    }
  });
});

describe("chapter 6 courses and enrollments follow the book", () => {
  it("defines each enrollment operation before a route calls it", () => {
    const ids = getLectureDeck("kambaz-enrollments-db")!.slides.map((slide) => slide.id);
    const at = (id: string) => ids.indexOf(id);
    assert.ok(at("dao-skeleton") < at("routes-wire"));
    assert.ok(at("routes-wire") < at("populate"));
    assert.ok(at("populate") < at("read-route"));
    assert.ok(at("enroll-dao") < at("create-enroll"));
    assert.ok(at("enroll-client") < at("enroll-refresh"));
    assert.ok(at("enroll-refresh") < at("enroll-enrolled"));
    assert.ok(at("enroll-enrolled") < at("enroll-ui"));
    assert.ok(at("unenroll-client") < at("unenroll-ui"));
    assert.equal(
      findSlide("kambaz-enrollments-db", "enroll-ui").codeFile,
      "app/(kambaz)/dashboard/CourseCard.tsx",
    );
    assert.equal(
      findSlide("kambaz-enrollments-db", "unenroll-ui").codeFile,
      "app/(kambaz)/dashboard/CourseCard.tsx",
    );
    assert.match(
      findSlide("kambaz-enrollments-db", "read-route").code ?? "",
      /app\.get\("\/api\/users\/:userId\/courses"/,
    );
    assert.match(
      findSlide("kambaz-enrollments-db", "dao-skeleton").code ?? "",
      /import model from "\.\/model"/,
    );
    assert.match(
      findSlide("kambaz-enrollments-db", "routes-wire").code ?? "",
      /const enrollmentsDao = EnrollmentsDao\(\)/,
    );
    assert.match(
      findSlide("kambaz-enrollments-db", "create-enroll").code ?? "",
      /enrollmentsDao\.enrollUserInCourse\(\s*currentUser\._id, newCourse\._id\)/,
    );
    assert.match(findSlide("kambaz-enrollments-db", "enroll-enrolled").code ?? "", /enrolledIds\.includes/);
    assert.match(findSlide("kambaz-enrollments-db", "enroll-ui").code ?? "", /enrollIntoCourse/);
    assert.match(findSlide("kambaz-enrollments-db", "unenroll-ui").code ?? "", /unenrollFromCourse/);
    assert.match(findSlide("kambaz-enrollments-db", "enroll-refresh").code ?? "", /findMyCourses/);
    assert.match(findSlide("kambaz-enrollments-db", "dash-state").code ?? "", /const \[enrolledIds, setEnrolledIds\]/);
    assert.ok(at("dash-state") < at("enroll-refresh"));
    assert.ok(at("fetch-all") < at("enroll-refresh"));
    assert.ok(at("dash-imports") < at("dash-state"));
    assert.ok(at("unenroll-ui") < at("card-enroll"));
    const book = "app/book/ch6/sections/KambazDb.tsx";
    const dashboardIds = [
      "dash-imports",
      "dash-state",
      "enroll-refresh",
      "dash-handlers",
      "dash-add",
      "dash-update",
      "dash-fields",
      "dash-list",
      "dash-cards",
    ];
    const cardIds = [
      "card-imports",
      "card-props",
      "enroll-enrolled",
      "enroll-ui",
      "unenroll-ui",
      "card-frame",
      "card-text",
      "card-go",
      "card-edit",
      "card-delete",
      "card-enroll",
      "card-click",
      "card-close",
    ];
    assert.equal(
      dashboardIds.map((id) => findSlide("kambaz-enrollments-db", id).code ?? "").join("\n"),
      bookCodeBlock(book, "Dashboard enrollments", "app/(kambaz)/dashboard/page.tsx"),
    );
    assert.equal(
      cardIds.map((id) => findSlide("kambaz-enrollments-db", id).code ?? "").join("\n"),
      bookCodeBlock(book, "CourseCard enrollments", "app/(kambaz)/dashboard/CourseCard.tsx"),
    );
    assert.equal(
      findSlide("kambaz-enrollments-db", "fetch-all").code,
      bookCodeBlock(book, "courses mongo client", "app/(kambaz)/courses/client.ts").split(
        "export const findCourseById",
      )[0].replace(/\n$/, ""),
    );
    const coursesIds = getLectureDeck("kambaz-courses-db")!.slides.map((slide) => slide.id);
    assert.equal(coursesIds.includes("enrolled-dao"), false);
    assert.ok(coursesIds.indexOf("routes-wire") < coursesIds.indexOf("async-routes"));
    assert.match(findSlide("kambaz-courses-db", "routes-wire").code ?? "", /CoursesDao\(\)/);
    assert.doesNotMatch(findSlide("kambaz-courses-db", "routes-wire").code ?? "", /\bdb\b/);
    assert.match(findSlide("kambaz-courses-db", "async-routes").code ?? "", /app\.get\("\/api\/courses"/);
  });
});
