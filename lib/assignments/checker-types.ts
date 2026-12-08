import type { A1RubricAutoSpec } from "./a1-rubric-types";
import type { AttemptedPage, StructureContext, StructureFallback } from "./a1-structure";
import type { RemoteMethod } from "./check-types";
import type { IdElement } from "./html";
import type { AssignmentId, RubricGroupId } from "./types";

export type { RemoteMethod };

export type CheckerManualRow = {
  id: string;
  label: string;
  groupId: RubricGroupId;
};

export type CheckerLabsNav = {
  criterionId: string;
  groupId: RubricGroupId;
  label: string;
  /** Every id must be present. */
  allIds?: readonly string[];
  /** At least one id must be present. */
  anyIds?: readonly string[];
  /** Anchor href pathnames that must all be present. */
  allHrefs?: readonly string[];
  /** Passes on page structure when the ids are missing. */
  structurePassed?: (labsHtml: string, siteHost?: string) => boolean;
  /**
   * When set, this alone decides the row (ids, `allHrefs` and
   * `structurePassed` are ignored). A2 uses it so the row never reads ids.
   */
  test?: (labsHtml: string, siteHost?: string) => boolean;
  passMessage: string;
  failMessage: string;
};

/** One auto row's outcome before review gates are applied. */
export type AutoVerdict =
  | { kind: "pass"; message: string }
  | { kind: "fail"; message: string }
  /** No reliable signal: TA review (points kept) if its gate allows, else a fail. */
  | { kind: "review"; message: string; missMessage: string }
  /** The page (or its stylesheet) couldn't be fetched: re-check, points kept. */
  | { kind: "unreachable"; message: string };

export type FetchTextResult =
  | { ok: true; text: string; status?: number }
  /** `missing`: a definite not-found (404/410). Otherwise it couldn't be opened. */
  | { ok: false; status?: number; missing: boolean; text?: string };

/** One request to the student's Node server, including writes. Not cached. */
export type RemoteReply = {
  ok: boolean;
  status?: number;
  text: string;
  missing: boolean;
};

export type AutoJudgeContext = {
  /** Successfully fetched pages and the joined Lab / site HTML. */
  structure: StructureContext;
  /** Every page the crawl tried, ok or not. */
  attempted: readonly AttemptedPage[];
  /**
   * Fetch a same-origin resource (a stylesheet linked from a page) through
   * the checker's own probes. Cached per run.
   */
  fetchText: (pathOrUrl: string) => Promise<FetchTextResult>;
  /**
   * Fetch an https URL on another origin (A5 reads the student's own Node
   * server, linked from their Lab pages) through the same probes, so the
   * deploy fetcher's blocked-host rules still apply. Cached and capped per run.
   */
  fetchRemote?: (url: string) => Promise<FetchTextResult>;
  /**
   * Uncached https request (GET, POST, PUT, DELETE) to the student's
   * server. A6 writes only after /lab6/status reports Mongo, and deletes
   * what it created. Cached GET stays on fetchRemote.
   */
  requestRemote?: (
    url: string,
    init?: { method?: RemoteMethod; json?: unknown; timeoutMs?: number },
  ) => Promise<RemoteReply>;
};

/**
 * Per-assignment crawl + grade configuration. A1 and A2 share one runner.
 */
export type AssignmentChecker = {
  assignmentId: AssignmentId;
  /**
   * Version of the grading rules. Bump it whenever a check changes what it
   * passes or fails, so stored results and exports show which rules ran.
   */
  rulesVersion: string;
  /**
   * When true, a missing wd-* id never fails a row by itself: the row falls
   * back to `structureFallbacks` on the page that should hold it, and a row
   * with no fallback becomes "Needs TA review" (points kept) when its
   * `reviewGates` entry allows it.
   */
  idsOptional?: boolean;
  /** Whole-word name check on visible text, with TA review for partial matches (A3 onward). */
  strictNames?: boolean;
  /** Never crawl /Courses/... spellings (A3 onward). */
  lowercaseRoutesOnly?: boolean;
  /** Before submit: warn (no credit) when a lowercase route 404s but its capitalized form loads. */
  routeCaseHints?: readonly { path: string; capitalized: string }[];
  structureFallbacks?: Readonly<Record<string, StructureFallback>>;
  /**
   * Ids-optional checkers: an element found by its wd-* id counts only when
   * this returns true (it holds real content, not an empty div).
   */
  idHasContent?: (id: string, element: IdElement) => boolean;
  /**
   * A "Needs TA review" candidate keeps its points only when at least
   * `minPassed` of `requires` (criterion ids) passed; otherwise it fails.
   * Missing entry: review is always allowed.
   */
  /**
   * Async-judged items that stay unreachable this many saved runs in a row go
   * to TA review with no points (instead of re-check, points kept).
   */
  recheckLimit?: number;
  reviewGates?: Readonly<Record<string, { requires: readonly string[]; minPassed: number }>>;
  /**
   * Ids-optional checkers that need more than page HTML (A2 reads the
   * compiled CSS): returns a verdict per auto criterion id. Specs it leaves
   * out are judged the usual way.
   */
  judgeAutoSpecs?: (ctx: AutoJudgeContext) => Promise<Readonly<Record<string, AutoVerdict>>>;
  seedPaths: readonly string[];
  followupCap: number;
  /**
   * Extra screens under /courses/:id/ fetched for course ids discovered
   * on the deploy. A1 omits this so its crawl stays unchanged.
   */
  extraCourseScreens?: readonly string[];
  verifyPaths: Record<string, string>;
  /** Element id fragment, without a leading #. Omitted means path only. */
  verifyHashes: Record<string, string>;
  autoSpecs: readonly A1RubricAutoSpec[];
  autoIds: ReadonlySet<string>;
  manualIds: ReadonlySet<string>;
  manualRows: readonly CheckerManualRow[];
  delivery: {
    vercelCriterionId: string;
    /**
     * When set, the first DNS label must match `-git-<branch>` (Vercel
     * truncates labels at 63 characters) and the host must end in `.vercel.app`.
     */
    previewBranch?: string;
    previewHostMessage?: string;
    /**
     * When true, a branch preview URL is only an example: any working
     * Vercel deployment URL (production, per-deployment, or preview) keeps
     * the Vercel points (Jose, Dec 7, 2026, A2).
     */
    previewOptional?: boolean;
    /**
     * When set, the Vercel row also needs the deploy to show the student's
     * own Labs pages (not only the create-next-app starter or 404s). Lab
     * pages that couldn't be opened keep the points and are flagged.
     */
    labsContent?: {
      label: string;
      passMessage: string;
      failMessage: string;
    };
    labsNav: CheckerLabsNav;
    github: {
      criterionId: string;
      groupId: RubricGroupId;
      linkLabel: string;
      linkPassMessage: string;
      linkFailMessage: string;
      /** Passes on page structure when the wd-github id is missing. */
      linkStructurePassed?: (labsHtml: string) => boolean;
    };
    name?: {
      criterionId: string;
      groupId: RubricGroupId;
      label: string;
    };
    /**
     * The submitted GitHub URL must load. Any URL of the student's repository
     * passes (root, this branch, or another branch; Jose, Oct 19, 2026).
     */
    branch?: {
      criterionId: string;
      groupId: RubricGroupId;
      label: string;
      branch: string;
      missingMessage: string;
      /** Shown when the submitted GitHub URL responds 404. */
      notFoundMessage: string;
      /** Pass text when the URL is this branch's tree page. */
      passMessage: string;
      /** Pass text for the repository root or another branch. */
      repoPassMessage: string;
    };
  };
};
