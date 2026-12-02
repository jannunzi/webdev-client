"use client";

import { openSlideLinksInNewTab } from "./slideLinks";
import Link from "next/link";
import { toPublicCourseHref } from "@/lib/courses/routes";
import { Oswald } from "next/font/google";
import { type CSSProperties, useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import {
  authoredSlideDensity,
  isDemoStageSlide,
  isTargetFigureSlide,
  type BlockSlide,
} from "@/lib/lectures/blocks";
import {
  isBookKambazTargetSrc,
  lectureChapterLabel,
  type LectureCoverIcon,
  type LectureHubItem,
} from "@/lib/lectures/types";
import {
  LECTURE_PRESENT_STATE,
  exitNativeFullscreen,
  isLecturePresentHistoryState,
  lectureDeckHref,
  lecturePresentHref,
  lectureSearchIsPresent,
  lectureShouldShowContinue,
  nativeFullscreenElement,
  preferNativeFullscreen,
  readPresentEnvironment,
  requestNativeFullscreen,
  swipeSlideDelta,
  swipeTargetIsInteractive,
} from "@/lib/lectures/present-mode";
import {
  slidePaneOverflows,
  slidePaneScrollStep,
} from "@/lib/lectures/slide-pane";
import {
  DEMO_FIT_CAPS,
  DEMO_FIT_FLOORS,
  DEMO_FIT_MAX,
  DEMO_FIT_MIN,
  demoStageOverflows,
  fitDemoScale,
  setDemoScale,
} from "@/lib/lectures/demo-fit";
import { fitBulletScale } from "@/lib/lectures/bullet-fit";
import DiagramFit from "./diagrams/DiagramFit";
import LectureDiagram from "./diagrams/LectureDiagram";
import LectureFilmstrip from "./LectureFilmstrip";
import LectureSlideImage from "./LectureSlideImage";
import { SlideBlockEditor, SlideBlockView } from "./SlideBlocks";
import { inlineEditDataProps } from "@/lib/inline-edit/mark";
import SlideText from "./SlideText";

const coverFont = Oswald({ subsets: ["latin"], weight: ["700"] });

const COVER_ICON_PATHS: Record<LectureCoverIcon, string> = {
  server: "M3 4h18v6H3zM3 14h18v6H3zM7 7h.01M7 17h.01",
  code: "M8 6l-6 6 6 6M16 6l6 6-6 6",
  link: "M10 14a5 5 0 0 0 7 0l3-3a5 5 0 0 0-7-7l-1 1M14 10a5 5 0 0 0-7 0l-3 3a5 5 0 0 0 7 7l1-1",
  check: "M4 12l5 5L20 6",
  database: "M4 6c0-1.7 3.6-3 8-3s8 1.3 8 3-3.6 3-8 3-8-1.3-8-3zM4 6v12c0 1.7 3.6 3 8 3s8-1.3 8-3V6M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3",
  user: "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21c0-4 3.6-7 8-7s8 3 8 7",
  cloud: "M7 18h10a4 4 0 0 0 .5-8A6 6 0 0 0 6 9a4.5 4.5 0 0 0 1 9z",
};

/**
 * One line, sized to the slide width. Uppercase sans is about 0.62em wide,
 * and 88% of the width leaves a margin on both sides.
 */
function coverHeadlineSize(headline: string, scale = 1): string {
  const chars = Math.max(headline.trim().length, 1);
  const cqw = ((88 / (chars * 0.62)) * scale).toFixed(2);
  const rem = (11 * scale).toFixed(2);
  const height = (22 * scale).toFixed(2);
  return `min(${rem}rem, ${cqw}cqw, ${height}cqh)`;
}

/** Scaled cover title. Default covers keep `coverHeadlineSize` unchanged. */
function scaledCoverHeadlineSize(headline: string, scale: number): string {
  const words = headline.split(/\s+/).filter(Boolean);
  const longestWord = Math.max(...words.map((word) => word.length), 1);
  const perLine = Math.max(longestWord, Math.ceil(headline.length * 0.55), 6);
  const width = ((150 / perLine) * scale).toFixed(2);
  const rem = (11 * scale).toFixed(2);
  const height = (24 * scale).toFixed(2);
  return `min(${rem}rem, ${width}cqw, ${height}cqh)`;
}

function CoverHeadline({
  headline,
  scale = 1,
  stackWords = false,
  balance = false,
}: {
  headline: string;
  scale?: number;
  stackWords?: boolean;
  balance?: boolean;
}) {
  const ref = useRef<HTMLHeadingElement>(null);
  const words = headline.split(/\s+/).filter(Boolean);
  const fontSize = balance
    ? "clamp(3.6rem, 18cqi, 28cqh)"
    : stackWords
      ? scaledCoverHeadlineSize(headline, scale)
      : coverHeadlineSize(headline, scale);

  useLayoutEffect(() => {
    const node = ref.current;
    const slide = node?.closest(".lecture-slide");
    if (!node || !(slide instanceof HTMLElement)) return;

    const fit = () => {
      node.style.fontSize = fontSize;
      const slideRect = slide.getBoundingClientRect();
      if (slideRect.width < 8 || slideRect.height < 8) return;
      const maxW = slideRect.width * (balance ? 0.84 : stackWords ? 0.86 : 0.92);
      const maxH = slideRect.height * (balance ? 0.62 : stackWords ? 0.58 : 0.7);
      let size = Number.parseFloat(getComputedStyle(node).fontSize);
      if (!Number.isFinite(size)) return;
      const floor = balance ? Math.min(size, 56) : stackWords ? Math.min(size, 28) : 14;
      for (let step = 0; step < 40 && size > floor; step += 1) {
        const lines = [...node.querySelectorAll(".lecture-cover-headline-line")];
        const widest = lines.length
          ? Math.max(...lines.map((line) => (line as HTMLElement).scrollWidth))
          : node.scrollWidth;
        const height = node.getBoundingClientRect().height;
        if (widest <= maxW && height <= maxH) break;
        size *= 0.94;
        node.style.fontSize = `${size}px`;
      }
    };

    fit();
    const observer = new ResizeObserver(fit);
    observer.observe(slide);
    const fonts = document.fonts;
    if (fonts?.ready) void fonts.ready.then(fit);
    return () => observer.disconnect();
  }, [fontSize, stackWords, balance]);

  return (
    <h2
      ref={ref}
      className={`lecture-cover-headline ${balance ? "lecture-cover-headline-fill " : ""}${stackWords ? "lecture-cover-headline-stacked " : ""}${coverFont.className}`}
      style={{ fontSize }}
    >
      {stackWords
        ? words.map((word, index) => (
            <span key={`${word}-${index}`} className="lecture-cover-headline-line">
              {word}
            </span>
          ))
        : headline}
    </h2>
  );
}

function LectureCoverIconMark({ icon }: { icon: LectureCoverIcon }) {
  return (
    <svg
      className="lecture-cover-icon"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2.4}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={COVER_ICON_PATHS[icon]} />
    </svg>
  );
}

const NEXT_SLIDE_KEYS = new Set(["ArrowRight", "PageDown", " ", "n", "N"]);
const PREV_SLIDE_KEYS = new Set(["ArrowLeft", "PageUp", "Backspace", "p", "P"]);

function databaseDownloads(hrefs: string[]): boolean {
  return hrefs.every((href) => /\/downloads\/kambaz-database\/[^/?#]+\.json$/.test(href));
}

function kindLabel(kind: BlockSlide["kind"]): string {
  if (kind === "demo") return "Demo";
  if (kind === "break") return "Break";
  if (kind === "title") return "Title";
  return "Slide";
}

function kindFrame(kind: BlockSlide["kind"]): string {
  if (kind === "demo") {
    return "border-amber-400 bg-amber-50";
  }
  if (kind === "break") {
    return "border-sky-300 bg-sky-50";
  }
  if (kind === "title") {
    return "border-neutral-800 bg-neutral-900 text-white";
  }
  return "border-neutral-300 bg-white";
}

function currentPath(): string {
  return `${window.location.pathname}${window.location.search}${window.location.hash}`;
}

function replaceLocation({
  present,
  slideNumber,
}: {
  present?: boolean;
  slideNumber: number;
}) {
  const next = lecturePresentHref({
    href: window.location.href,
    slideNumber,
    present,
  });
  if (next !== currentPath()) {
    history.replaceState(history.state, "", next);
  }
}

/** Lab 5 request/response PNG. Book screenshots are not diagrams. */
function isRequestDiagramImage(slide: BlockSlide): boolean {
  if (!slide.imageSrc || isBookKambazTargetSrc(slide.imageSrc)) return false;
  return slide.imageSrc.includes("-diagram.png");
}

function titleClasses({
  kind,
}: {
  kind: BlockSlide["kind"];
}): string {
  const hero = kind === "title" ? " lecture-slide-title-hero text-white" : "";
  return `lecture-slide-title${hero}`;
}

export default function LectureDeckShell({
  deckTitle,
  slides,
  prevDeck,
  nextDeck,
  chapter,
  editMode = false,
  onSlideChange,
  onRemoveSlide,
}: {
  deckTitle: string;
  slides: BlockSlide[];
  prevDeck?: LectureHubItem;
  nextDeck?: LectureHubItem;
  chapter?: number;
  editMode?: boolean;
  onSlideChange?: (index: number, slide: BlockSlide) => void;
  onRemoveSlide?: (index: number) => void;
}) {
  const labelId = useId();
  const stageRef = useRef<HTMLElement>(null);
  const pendingNativeUpgrade = useRef(false);
  const fallbackPresentRef = useRef(false);
  const indexRef = useRef(0);
  const swipeStart = useRef<{ x: number; y: number } | null>(null);
  const [index, setIndex] = useState(0);
  const [isNativeFullscreen, setIsNativeFullscreen] = useState(false);
  const [fallbackPresent, setFallbackPresent] = useState(false);
  const last = slides.length - 1;
  const slide = slides[index] ?? slides[0];
  const kind = slide?.kind ?? "content";
  const density = slide ? authoredSlideDensity(slide) : "spacious";
  const demoStage = slide ? isDemoStageSlide(slide) : false;
  const targetFigure = slide ? isTargetFigureSlide(slide) : false;
  const flowDiagram = slide ? isRequestDiagramImage(slide) : false;
  const chapterNumber = chapter ?? prevDeck?.chapter ?? nextDeck?.chapter;
  const isPresenting = isNativeFullscreen || fallbackPresent;
  fallbackPresentRef.current = fallbackPresent;
  indexRef.current = index;

  useLayoutEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;
    let fitting = false;
    const fitBullets = () => {
      if (fitting) return;
      fitting = true;
      try {
        const bullets = stage.querySelector(".lecture-slide-bullets");
        const code = stage.querySelector(".book-code-block");
        const diagram = stage.querySelector(
          ".lecture-diagram-fit, .lecture-target-figure",
        );
        const embed = stage.querySelector(".lecture-demo-frame");
        const pressure = Boolean(code || diagram || embed);
        const reason = [
          code ? "code" : "",
          diagram ? "diagram" : "",
          embed ? "embed" : "",
        ]
          .filter(Boolean)
          .join("+");
        const overflows = (scale: number) => {
          stage.style.setProperty("--lecture-bullet-fit", String(scale));
          if (stage.scrollHeight > stage.clientHeight + 2) return true;
          // Stack slides clip the article and scroll the copy instead. Shrink
          // only when that copy actually overflows — a short bullet with room
          // under a screen mock stays at the regular size.
          const copy = stage.querySelector(".lecture-diagram-copy");
          return (
            copy instanceof HTMLElement && copy.scrollHeight > copy.clientHeight + 2
          );
        };
        const scale = !bullets || !pressure ? 1 : fitBulletScale(overflows);
        stage.style.setProperty("--lecture-bullet-fit", String(scale));
        stage.dataset.bulletFit = String(scale);
        stage.dataset.bulletFitReason = scale < 1 ? reason : "standard";
      } finally {
        fitting = false;
      }
    };
    const observer = new ResizeObserver(fitBullets);
    const watch = () => {
      observer.observe(stage);
      for (const node of stage.querySelectorAll(
        ".book-code-block, .lecture-diagram-fit, .lecture-demo-frame, img",
      )) {
        observer.observe(node);
      }
    };
    fitBullets();
    watch();
    stage.addEventListener("load", fitBullets, true);
    return () => {
      observer.disconnect();
      stage.removeEventListener("load", fitBullets, true);
    };
  }, [index, isPresenting, slide?.id]);

  useLayoutEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;
    if (!demoStage) {
      stage.style.removeProperty("--demo-fit-scale");
      stage.style.removeProperty("--demo-zoom");
      return;
    }
    const fit = () => {
      const body = stage.querySelector<HTMLElement>(".lecture-demo-frame-body");
      if (!body) return;
      const deckSlug = window.location.pathname.split("/").filter(Boolean).pop() ?? "";
      const key = `${deckSlug}#${slide?.id ?? ""}`;
      const cap = DEMO_FIT_CAPS[key] ?? DEMO_FIT_MAX;
      const floor = DEMO_FIT_FLOORS[key] ?? DEMO_FIT_MIN;
      const scale = fitDemoScale(
        (next) => {
          setDemoScale(stage, next);
          return demoStageOverflows(stage, body);
        },
        floor,
        cap,
      );
      setDemoScale(stage, scale);
    };
    fit();
    const timer = window.setTimeout(fit, 250);
    window.addEventListener("resize", fit);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("resize", fit);
    };
  }, [demoStage, index, isPresenting, slide?.id]);

  const goTo = useCallback(
    (next: number) => {
      setIndex(Math.min(last, Math.max(0, next)));
    },
    [last],
  );

  const pushPresentHistory = useCallback((slideNumber: number) => {
    if (lectureSearchIsPresent(window.location.search)) return;
    const next = lecturePresentHref({
      href: window.location.href,
      slideNumber,
      present: true,
    });
    history.pushState(LECTURE_PRESENT_STATE, "", next);
  }, []);

  const enterPresent = useCallback(async () => {
    pushPresentHistory(indexRef.current + 1);
    // Fullscreen the page, not this deck's stage: the stage unmounts when
    // Continue opens the next deck, and the browser would leave fullscreen.
    if (preferNativeFullscreen(readPresentEnvironment())) {
      const entered = await requestNativeFullscreen(document.documentElement);
      if (entered) {
        pendingNativeUpgrade.current = false;
        return;
      }
    }
    setFallbackPresent(true);
  }, [pushPresentHistory]);

  const exitPresent = useCallback(async () => {
    pendingNativeUpgrade.current = false;
    if (nativeFullscreenElement(document)) {
      try {
        await exitNativeFullscreen();
      } catch {
        /* browser may already have left fullscreen */
      }
    }
    if (isLecturePresentHistoryState(history.state)) {
      history.back();
      return;
    }
    setFallbackPresent(false);
    replaceLocation({ present: false, slideNumber: indexRef.current + 1 });
  }, []);

  const togglePresent = useCallback(() => {
    if (isPresenting) {
      void exitPresent();
      return;
    }
    void enterPresent();
  }, [enterPresent, exitPresent, isPresenting]);

  useEffect(() => {
    const raw = window.location.hash.replace(/^#slide-/, "");
    const parsed = Number.parseInt(raw, 10);
    if (Number.isFinite(parsed) && parsed >= 1 && parsed <= slides.length) {
      setIndex(parsed - 1);
    }
    if (lectureSearchIsPresent(window.location.search)) {
      // Arrived from the previous deck's Continue while still fullscreen.
      if (nativeFullscreenElement(document) === document.documentElement) {
        setIsNativeFullscreen(true);
        return;
      }
      pendingNativeUpgrade.current = preferNativeFullscreen(readPresentEnvironment());
      setFallbackPresent(true);
    }
  }, [slides.length]);

  useEffect(() => {
    replaceLocation({
      slideNumber: index + 1,
      present: isPresenting ? true : undefined,
    });
    const pane = stageRef.current;
    if (pane) pane.scrollTop = 0;
  }, [index, isPresenting]);

  useEffect(() => {
    function sync() {
      const active = nativeFullscreenElement(document) === document.documentElement;
      setIsNativeFullscreen(active);
      if (active) {
        pendingNativeUpgrade.current = false;
        setFallbackPresent(false);
      }
      if (!active && !pendingNativeUpgrade.current && !fallbackPresentRef.current) {
        replaceLocation({ present: false, slideNumber: index + 1 });
      }
    }
    document.addEventListener("fullscreenchange", sync);
    document.addEventListener("webkitfullscreenchange", sync);
    return () => {
      document.removeEventListener("fullscreenchange", sync);
      document.removeEventListener("webkitfullscreenchange", sync);
    };
  }, [index]);

  useEffect(() => {
    const pane = stageRef.current;
    if (!pane) return;
    function tryNativeUpgrade(event: PointerEvent) {
      if (swipeTargetIsInteractive(event.target)) return;
      if (!pendingNativeUpgrade.current || nativeFullscreenElement(document)) {
        return;
      }
      pendingNativeUpgrade.current = false;
      void requestNativeFullscreen(document.documentElement);
    }
    pane.addEventListener("pointerdown", tryNativeUpgrade);
    return () => pane.removeEventListener("pointerdown", tryNativeUpgrade);
  }, []);

  useEffect(() => {
    function onPopState() {
      if (lectureSearchIsPresent(window.location.search)) {
        setFallbackPresent(true);
        return;
      }
      setFallbackPresent(false);
      if (nativeFullscreenElement(document)) {
        void exitNativeFullscreen();
      }
    }
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, []);

  useEffect(() => {
    if (!fallbackPresent) return;
    const html = document.documentElement;
    html.classList.add("lecture-presenting");
    const chrome = document.querySelectorAll("[data-lecture-deck-chrome]");
    chrome.forEach((node) => {
      node.setAttribute("inert", "");
    });
    return () => {
      html.classList.remove("lecture-presenting");
      chrome.forEach((node) => {
        node.removeAttribute("inert");
      });
    };
  }, [fallbackPresent]);

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      const target = event.target;
      if (
        target instanceof HTMLElement &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.tagName === "BUTTON" ||
          target.isContentEditable ||
          Boolean(target.closest("button")))
      ) {
        return;
      }
      if (!isPresenting && (event.key === "f" || event.key === "F")) {
        event.preventDefault();
        togglePresent();
        return;
      }
      if (event.key === "Escape") {
        if (isPresenting) {
          event.preventDefault();
          void exitPresent();
        }
        return;
      }
      if (event.key === "ArrowDown") {
        // Up/Down only scroll the slide; they never change slides.
        const pane = stageRef.current;
        if (slidePaneOverflows(pane) && pane) {
          event.preventDefault();
          pane.scrollBy({ top: slidePaneScrollStep(pane.clientHeight) });
        }
        return;
      }
      if (event.key === "ArrowUp") {
        // Up/Down only scroll the slide; they never change slides.
        const pane = stageRef.current;
        if (slidePaneOverflows(pane) && pane) {
          event.preventDefault();
          pane.scrollBy({ top: -slidePaneScrollStep(pane.clientHeight) });
        }
        return;
      }
      if (NEXT_SLIDE_KEYS.has(event.key)) {
        event.preventDefault();
        goTo(index + 1);
        return;
      }
      if (PREV_SLIDE_KEYS.has(event.key)) {
        event.preventDefault();
        goTo(index - 1);
        return;
      }
      if (event.key === "Home") {
        event.preventDefault();
        goTo(0);
        return;
      }
      if (event.key === "End") {
        event.preventDefault();
        goTo(last);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [exitPresent, goTo, index, isPresenting, last, togglePresent]);

  useEffect(() => {
    if (!isPresenting) return;
    const pane = stageRef.current;
    if (!pane) return;

    function onTouchStart(event: TouchEvent) {
      if (swipeTargetIsInteractive(event.target)) {
        swipeStart.current = null;
        return;
      }
      const touch = event.changedTouches[0];
      if (!touch) return;
      swipeStart.current = { x: touch.clientX, y: touch.clientY };
    }

    function onTouchEnd(event: TouchEvent) {
      const start = swipeStart.current;
      swipeStart.current = null;
      if (!start || swipeTargetIsInteractive(event.target)) return;
      const touch = event.changedTouches[0];
      if (!touch) return;
      const delta = swipeSlideDelta(start.x, start.y, touch.clientX, touch.clientY);
      if (delta !== 0) goTo(index + delta);
    }

    pane.addEventListener("touchstart", onTouchStart, { passive: true });
    pane.addEventListener("touchend", onTouchEnd);
    return () => {
      pane.removeEventListener("touchstart", onTouchStart);
      pane.removeEventListener("touchend", onTouchEnd);
    };
  }, [goTo, index, isPresenting]);

  if (!slide) return null;

  const percent = slides.length === 0 ? 0 : ((index + 1) / slides.length) * 100;
  const titleClass = titleClasses({ kind });
  const cover = kind === "title" ? slide.cover : undefined;
  const hintSize = "lecture-slide-hint";
  const showContinue = lectureShouldShowContinue({
    slide,
    index,
    last,
    hasNextDeck: Boolean(nextDeck),
  });
  const continueHref = nextDeck
    ? lectureDeckHref({
        slug: nextDeck.slug,
        slideNumber: 1,
        present: isPresenting,
      })
    : undefined;
  const hasFittedDiagram = Boolean(slide.diagram) || flowDiagram;
  // Code slides that reuse a stack diagram with a you-are-here arrow.
  const mapDiagram = Boolean(
    slide.diagramFocus && slide.blocks.some((block) => block.type === "code"),
  );
  const fittedDiagram = hasFittedDiagram ? (
    <>
      {slide.diagram ? (
        <DiagramFit key={`${slide.id}-diagram`}>
          <LectureDiagram id={slide.diagram} focus={slide.diagramFocus} />
        </DiagramFit>
      ) : null}
      {flowDiagram && slide.imageSrc ? (
        <DiagramFit key={`${slide.id}-flow`}>
          <LectureSlideImage
            src={slide.imageSrc}
            alt={slide.imageAlt ?? slide.title}
            caption={slide.imageCaption}
            captionLoc={slide.captionLoc}
            stage={targetFigure}
            flow
          />
        </DiagramFit>
      ) : null}
    </>
  ) : null;
  const slideCopy = (
    <>
      <p
        className={`lecture-slide-kicker m-0 text-sm font-semibold uppercase tracking-wide sm:text-base ${
          kind === "title" ? "text-neutral-300" : "text-neutral-500"
        }`}
      >
        {kindLabel(kind)}
      </p>
      {editMode && onSlideChange ? (
        <input
          className={`${titleClass} w-full border-0 bg-transparent outline-none`}
          value={slide.title}
          onChange={(event) =>
            onSlideChange(index, { ...slide, title: event.target.value })
          }
          aria-label="Slide title"
        />
      ) : (
        <h2 className={titleClass} {...inlineEditDataProps(slide.titleLoc)}>
          <SlideText text={slide.title} bare />
        </h2>
      )}
      {slide.carryoverNote ? (
        <p className="lecture-slide-carryover">
          <SlideText text={slide.carryoverNote} density={density} />
        </p>
      ) : null}
      {editMode && onSlideChange ? (
        <SlideBlockEditor
          slide={slide}
          density={density}
          onChange={(next) => onSlideChange(index, next)}
        />
      ) : (
        <SlideBlockView slide={slide} density={density} />
      )}
      {slide.links?.length ? (
        <p
          className={`lecture-slide-links${
            slide.links.length > 2 ? " lecture-slide-links-stack" : ""
          }`}
        >
          <span className="font-semibold">{databaseDownloads(slide.links) ? "Download: " : "Try it: "}</span>
          {slide.links.map((href) => (
            <a
              key={href}
              href={href}
              target="_blank" rel="noopener noreferrer"
              download={databaseDownloads([href]) ? "" : undefined}
            >
              {databaseDownloads([href]) ? href.slice(href.lastIndexOf("/") + 1) : href}
            </a>
          ))}
        </p>
      ) : null}
      {slide.paths?.length ? (
        <p className="lecture-slide-paths">
          {slide.paths.map((path) => (
            <Link
              key={path.slug}
              href={toPublicCourseHref(`/2026/fall/webdev/slides/${path.slug}`)}
              className="lecture-slide-path"
            >
              {path.label} →
            </Link>
          ))}
        </p>
      ) : null}
      {slide.imageSrc && !flowDiagram ? (
        <LectureSlideImage
          src={slide.imageSrc}
          alt={slide.imageAlt ?? slide.title}
          caption={slide.imageCaption}
          captionLoc={slide.captionLoc}
          stage={targetFigure}
        />
      ) : null}
      {slide.interactiveHint ? (
        <p
          className={`${hintSize} ${
            kind === "title"
              ? "border-neutral-600 bg-neutral-800 text-neutral-100"
              : "border-neutral-300 bg-white text-neutral-800"
          }`}
        >
          <span className="font-semibold">Try this: </span>
          <SlideText
            text={slide.interactiveHint}
            density={density}
            loc={slide.hintLoc}
          />
        </p>
      ) : null}
    </>
  );
  const stageClass = isPresenting
    ? `lecture-slide lecture-slide-${density} box-border h-full w-full min-w-0 overflow-x-hidden overflow-y-auto px-5 py-6 sm:px-8 sm:py-7 ${kindFrame(kind)}${
        fallbackPresent ? " lecture-slide-present-fallback" : isNativeFullscreen ? " lecture-slide-present-native" : ""
      }`
    : `lecture-slide lecture-slide-${density} box-border min-h-0 min-w-0 w-full flex-1 overflow-x-hidden overflow-y-auto rounded-lg border-2 px-4 py-4 sm:px-6 sm:py-5 ${kindFrame(kind)}`;

  return (
    <section
      aria-labelledby={labelId}
      className="flex min-h-0 min-w-0 flex-1 gap-2 overflow-hidden"
    >
      {isPresenting ? null : (
        <LectureFilmstrip
          slides={slides}
          currentIndex={index}
          onSelect={goTo}
        />
      )}

      <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
        <p className="sr-only" id={labelId}>
          {deckTitle}
        </p>
        {isPresenting ? null : (
          <div className="mb-2 flex shrink-0 flex-wrap items-center justify-between gap-2 font-sans text-sm text-neutral-600">
            <nav
              aria-label={
                chapterNumber
                  ? `Other ${lectureChapterLabel(chapterNumber)} decks`
                  : "Other slide decks"
              }
              className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1"
            >
              {prevDeck ? (
                <Link href={toPublicCourseHref(`/2026/fall/webdev/slides/${prevDeck.slug}`)} title={prevDeck.title}>
                  ← Previous deck
                </Link>
              ) : (
                <span className="text-neutral-400">First deck</span>
              )}
              {nextDeck ? (
                <Link href={toPublicCourseHref(`/2026/fall/webdev/slides/${nextDeck.slug}`)} title={nextDeck.title}>
                  Next deck →
                </Link>
              ) : (
                <span className="text-neutral-400">Last deck</span>
              )}
            </nav>
            <div
              role="toolbar"
              aria-label="Slide controls"
              className="flex flex-wrap items-center gap-2"
            >
              <button
                type="button"
                className="rounded border border-neutral-800 bg-white px-3 py-1.5 text-sm disabled:cursor-not-allowed disabled:opacity-40"
                onClick={() => goTo(index - 1)}
                disabled={index === 0}
                title="Previous slide (←)"
              >
                ← Previous
              </button>
              <p className="m-0 tabular-nums" aria-live="polite">
                {index + 1} / {slides.length}
              </p>
              <button
                type="button"
                className="book-practice-cta rounded border border-neutral-800 bg-neutral-800 px-3 py-1.5 text-sm text-white disabled:cursor-not-allowed disabled:opacity-40"
                onClick={() => goTo(index + 1)}
                disabled={index === last}
                title="Next slide (→)"
              >
                Next →
              </button>
              {editMode && onRemoveSlide ? (
                <button
                  type="button"
                  className="rounded border border-neutral-400 bg-white px-3 py-1.5 text-sm disabled:opacity-40"
                  onClick={() => onRemoveSlide(index)}
                  disabled={slides.length <= 1}
                >
                  Remove slide
                </button>
              ) : null}
              <button
                type="button"
                className="rounded border border-neutral-800 bg-white px-3 py-1.5 text-sm"
                onClick={() => togglePresent()}
                title="← → change slides · ↑ ↓ scroll · f present · Esc exits"
              >
                Present
              </button>
            </div>
          </div>
        )}

        {isPresenting ? null : (
          <div
            className="mb-2 h-1.5 shrink-0 overflow-hidden rounded-full bg-neutral-200"
            role="progressbar"
            aria-valuemin={1}
            aria-valuemax={slides.length}
            aria-valuenow={index + 1}
            aria-label="Deck progress"
          >
            <div
              className="h-full bg-neutral-800 transition-[width] duration-200"
              style={{ width: `${percent}%` }}
            />
          </div>
        )}

        <article
          ref={stageRef}
          onClickCapture={editMode ? undefined : openSlideLinksInNewTab}
          data-slide-density={density}
          data-slide-kind={kind}
          data-demo-stage={demoStage ? "true" : undefined}
          data-target-figure={targetFigure ? "true" : undefined}
          data-diagram-fit={hasFittedDiagram ? "stack" : undefined}
          data-diagram-map={mapDiagram ? "true" : undefined}
          data-code-columns={slide.layout === "code-columns" ? "true" : undefined}
          data-lecture-present={
            fallbackPresent ? "fallback" : isNativeFullscreen ? "native" : undefined
          }
          data-slide-cover={cover ? "true" : undefined}
          className={`${stageClass}${cover ? " lecture-slide-cover" : ""}${cover?.balanceHeadline ? " lecture-slide-cover-section" : ""}`}
          style={
            cover
              ? ({ "--lecture-cover-color": cover.color } as CSSProperties)
              : undefined
          }
        >
          {cover ? (
            <>
              <LectureCoverIconMark icon={cover.icon} />
              <CoverHeadline
                headline={cover.headline}
                scale={cover.headlineScale ?? 1}
                stackWords={Boolean(cover.stackWords)}
                balance={Boolean(cover.balanceHeadline)}
              />
              <p className="lecture-cover-brand">WebDevTV</p>
            </>
          ) : hasFittedDiagram ? (
            <>
              <div className="lecture-diagram-copy">{slideCopy}</div>
              {fittedDiagram}
            </>
          ) : (
            slideCopy
          )}
          {showContinue && continueHref && nextDeck ? (
            <p className="lecture-slide-continue">
              <Link
                href={continueHref}
                className={`lecture-slide-continue-link${
                  kind === "title" ? " lecture-slide-continue-link-hero" : ""
                }`}
                aria-label={`Continue to ${nextDeck.title}`}
              >
                Continue
              </Link>
            </p>
          ) : null}
        </article>

        {fallbackPresent ? (
          <button
            type="button"
            className="lecture-present-exit"
            onClick={() => void exitPresent()}
          >
            Exit
          </button>
        ) : null}

      </div>
    </section>
  );
}
