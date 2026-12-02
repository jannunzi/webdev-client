import type { CodeLineMarks } from "@/lib/code-block/lines";
import { expandLineMarks } from "@/lib/code-block/lines";

export type HighlightMark = number | [number, number];

function ranges(lines: number[]): HighlightMark[] {
  const marks: HighlightMark[] = [];
  let start: number | null = null;
  let end: number | null = null;
  const flush = () => {
    if (start == null || end == null) return;
    marks.push(start === end ? start : [start, end]);
    start = end = null;
  };
  for (const line of lines) {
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

/**
 * Green marks for one snippet, given earlier snippets of the same file in this deck.
 * A block that is entirely new — including a whole function — gets no marks.
 * Marks are the new lines sitting among lines already shown.
 */
function isAnchor(line: string): boolean {
  const text = line.trim();
  if (!text || text.length < 4) return false;
  return !/^[}\]);,]+$/.test(text);
}

export function addedLinesForSnippet(
  code: string,
  previousSnippets: readonly string[],
): HighlightMark[] | undefined {
  const lines = code.split("\n");
  const nonempty = lines.flatMap((line, index) => (line.trim() ? [index + 1] : []));
  if (nonempty.length === 0) return undefined;
  const trim = (line: string) => line.trim();
  const shown = new Set(previousSnippets.flatMap((previous) => previous.split("\n").map(trim)));
  const first = trim(lines[nonempty[0]! - 1] ?? "");
  const last = trim(lines[nonempty[nonempty.length - 1]! - 1] ?? "");
  const edgeIsContext = (isAnchor(first) && shown.has(first)) || (isAnchor(last) && shown.has(last));
  if (!edgeIsContext) return undefined;

  const fresh = lines.flatMap((line, index) => {
    if (!line.trim() || shown.has(trim(line))) return [];
    return [index + 1];
  });
  if (fresh.length === 0 || fresh.length >= nonempty.length) return undefined;
  const marks = ranges(fresh);
  return marks.length ? marks : undefined;
}


/** Lines that are slide ellipses, not source. */
function isEllipsis(line: string): boolean {
  return /^\.{3}|^…$/.test(line.trim());
}

/**
 * Green marks for a snippet compared with a predecessor baseline (and any
 * earlier snippets of the same file already shown in this deck).
 *
 * Unlike `addedLinesForSnippet`, context lines may sit anywhere in the
 * snippet, not only at the first or last line. That lets a Chapter 6
 * alternate path mark the lines that changed from Chapter 5 (or from an
 * earlier Chapter 6 file) even when the function signature also changed.
 *
 * Returns undefined when every real line is new (a brand-new file or
 * function, which stays plain) or when no line is new (identical code, or
 * a deletion-only edit). Ellipsis lines (`...`) are ignored.
 */
export function addedLinesAgainstBaseline(
  code: string,
  previousSnippets: readonly string[],
): HighlightMark[] | undefined {
  const lines = code.split("\n");
  const real = lines.flatMap((line, index) =>
    !line.trim() || isEllipsis(line) ? [] : [index + 1],
  );
  if (real.length === 0) return undefined;
  const trim = (line: string) => line.trim();
  const shown = new Set(
    previousSnippets.flatMap((previous) => previous.split("\n").map(trim)),
  );
  const fresh = real.filter((n) => !shown.has(trim(lines[n - 1] ?? "")));
  if (fresh.length === 0 || fresh.length >= real.length) return undefined;
  const marks = ranges(fresh);
  return marks.length ? marks : undefined;
}

export function marksCoverEveryLine(code: string, marks: CodeLineMarks | undefined): boolean {
  const highlighted = expandLineMarks(marks);
  if (highlighted.size === 0) return false;
  const nonempty = code.split("\n").flatMap((line, index) => (line.trim() ? [index + 1] : []));
  return nonempty.length > 0 && nonempty.every((line) => highlighted.has(line));
}
