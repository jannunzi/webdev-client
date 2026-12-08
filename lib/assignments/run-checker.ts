import { evaluateRubricSpec, specUsesIds } from "./a1-rubric";
import type { A1RubricAutoSpec } from "./a1-rubric-types";
import {
  isDefiniteNotFound,
  isUnreachable,
  runFallback,
  targetPages,
  type StructureContext,
  type StructureTarget,
  type AttemptedPage,
  type TargetPages,
} from "./a1-structure";
import { isTemplatePage } from "./a2-structure";
import type { AssignmentChecker, AutoVerdict, FetchTextResult, RemoteReply } from "./checker-types";
import type {
  AssignmentCheckProbes,
  AssignmentCheckResult,
  HtmlFetchResult,
} from "./check-types";
import { crawlDeploy, submittedUrlOpens } from "./crawl";
import {
  classifyDeployFetch,
  deployOpenFailureMessage,
} from "./fetch-classify";
import {
  elementsWithId,
  htmlHasAllIds,
  htmlHasAnchorPath,
  htmlHasAnyId,
  htmlHasId,
  isLabsPath,
} from "./html";
import { hasUsableNameQuery, htmlHasStudentName, studentNameVerdict, type NameQuery } from "./names";
import {
  GITHUB_RECHECK_MESSAGE,
  NEEDS_RECHECK_ROW_MESSAGE,
  needsReviewMessage,
} from "./check-status";
import { ASSIGNMENT_STUDENT_COPY, routeCaseWarning } from "./student-copy";
import {
  a2GithubSchemeMessage,
  githubUrlBranch,
  isAnyVercelBranchPreviewHost,
  looksLikeDeployUrl,
  parseGithubRepoUrl,
  urlOnDeployOrigin,
} from "./urls";

function check(
  id: string,
  label: string,
  passed: boolean,
  message: string,
  extra: Partial<AssignmentCheckResult> = {},
): AssignmentCheckResult {
  return { id, label, passed, message, ...extra };
}

function labsNavPassed(
  html: string,
  rule: AssignmentChecker["delivery"]["labsNav"],
  siteHost?: string,
  hasId: (html: string, id: string) => boolean = htmlHasId,
): boolean {
  const allOk =
    !rule.allIds?.length ||
    (hasId === htmlHasId ? htmlHasAllIds(html, rule.allIds).ok : rule.allIds.every((id) => hasId(html, id)));
  const anyOk =
    !rule.anyIds?.length ||
    (hasId === htmlHasId ? htmlHasAnyId(html, rule.anyIds) : rule.anyIds.some((id) => hasId(html, id)));
  const hrefsOk =
    !rule.allHrefs?.length ||
    rule.allHrefs.every((path) => htmlHasAnchorPath(html, path, siteHost));
  return allOk && anyOk && hrefsOk;
}

/**
 * The deploy could not be opened, so nothing on it was checked. Every
 * deploy-dependent row is skipped and flagged so no score is implied.
 */
function pushNeedsRecheckRows(
  results: AssignmentCheckResult[],
  config: AssignmentChecker,
): void {
  const { delivery } = config;
  const rows: { id: string; label: string; criterionId: string; groupId: string }[] = [
    {
      id: delivery.labsNav.criterionId,
      label: delivery.labsNav.label,
      criterionId: delivery.labsNav.criterionId,
      groupId: delivery.labsNav.groupId,
    },
    {
      id: `${delivery.github.criterionId}-link`,
      label: delivery.github.linkLabel,
      criterionId: delivery.github.criterionId,
      groupId: delivery.github.groupId,
    },
  ];
  if (delivery.name) {
    rows.push({
      id: delivery.name.criterionId,
      label: delivery.name.label,
      criterionId: delivery.name.criterionId,
      groupId: delivery.name.groupId,
    });
  }
  for (const spec of config.autoSpecs) {
    rows.push({
      id: spec.criterionId,
      label: spec.label,
      criterionId: spec.criterionId,
      groupId: spec.groupId,
    });
  }
  for (const row of rows) {
    results.push(
      check(row.id, row.label, false, NEEDS_RECHECK_ROW_MESSAGE, {
        criterionId: row.criterionId,
        groupId: row.groupId,
        skipped: true,
        needsRecheck: true,
      }),
    );
  }
  for (const row of config.manualRows) {
    results.push(
      check(row.id, row.label, false, ASSIGNMENT_STUDENT_COPY.manualCheckHint, {
        criterionId: row.id,
        groupId: row.groupId,
        skipped: true,
      }),
    );
  }
}

/** Legacy rule (A2 and any checker without idsOptional): ids as written. */
function judgeLegacySpec(
  spec: A1RubricAutoSpec,
  html: string,
  siteHost: string,
): AssignmentCheckResult {
  const extra = { criterionId: spec.criterionId, groupId: spec.groupId };
  const primary = evaluateRubricSpec(spec, html, { siteHost });
  return check(spec.criterionId, spec.label, primary.passed, primary.message, extra);
}

type Verdict = AutoVerdict;

const DEFAULT_LAB_TARGET: StructureTarget = { kind: "labs" };
const SITE_TARGET: StructureTarget = { kind: "site" };

function capitalize(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/**
 * One sentence for a target page that doesn't exist. When several Lab pages
 * returned the same 404, it names them together (e.g. "/labs and
 * /labs/lab1 returned HTTP 404"), so withLab1NotFoundNote doesn't repeat it.
 */
function missingPageMessage(target: TargetPages): string {
  const paths = target.missingPaths?.length ? target.missingPaths : [target.example];
  const where = pathList(paths.map((path) => ({ path })));
  const plural = paths.length > 1;
  const status = target.status
    ? `returned HTTP ${target.status}`
    : plural
      ? "were not found"
      : "was not found";
  const verb = /\bpages$/i.test(target.name) ? "weren't" : "wasn't";
  return `${capitalize(target.name)} ${verb} found on your deploy (${where} ${status}), so this item couldn't pass.`;
}

function unreachablePageMessage(target: TargetPages): string {
  const where = target.unreachable.length > 0 ? pathList(target.unreachable) : target.example;
  return `Needs re-check: ${where} on your deploy couldn't be opened (timeout, server error, or login), so this wasn't checked. Not marked wrong; no points taken off.`;
}

/** Paths for messages, e.g. "/labs/lab1" or "/labs/lab1 and /labs/lab2". */
function pathList(pages: readonly { path: string }[]): string {
  const paths = [...new Set(pages.map((page) => page.path))];
  if (paths.length <= 2) return paths.join(" and ");
  return `${paths.slice(0, 2).join(", ")} and ${paths.length - 2} more`;
}

/** Some pages opened, but the one that may hold this item didn't. */
function partlyUnreachableMessage(pages: readonly { path: string }[]): string {
  const list = pathList(pages);
  return `Needs re-check: ${list} on your deploy couldn't be opened (timeout, server error, or login), so this item couldn't be fully checked. Not marked wrong; no points taken off.`;
}

/**
 * A miss is a re-check (points kept) when any page the item may live on
 * couldn't be opened; it is never failed against the pages that did open.
 */
function missVerdict(target: TargetPages, miss: Verdict): Verdict {
  if (miss.kind !== "fail" && miss.kind !== "review") return miss;
  if (target.unreachable.length > 0) {
    return { kind: "unreachable", message: partlyUnreachableMessage(target.unreachable) };
  }
  // A Lab 1 404 is named on every lost Lab item by withLab1NotFoundNote.
  return miss;
}

/**
 * When /labs/lab1 itself returned a definite not-found, every Lab item that
 * lost points says so up front (so the export's shortened feedback keeps it).
 */
function withLab1NotFoundNote(
  results: AssignmentCheckResult[],
  attempted: readonly AttemptedPage[],
): AssignmentCheckResult[] {
  const lab1 = attempted.find((page) => page.path.replace(/\/+$/, "") === "/labs/lab1");
  if (!lab1 || !isDefiniteNotFound(lab1)) return results;
  const note = `The Lab 1 page (/labs/lab1) returned HTTP ${lab1.status ?? 404}.`;
  return results.map((row) => {
    if (row.groupId !== "lab" || row.passed || row.skipped) return row;
    // Already names /labs/lab1's 404 (e.g. "/labs and /labs/lab1 returned
    // HTTP 404"): don't say it twice.
    if (/\/labs\/lab1\b[^.]*? returned HTTP/.test(row.message)) return row;
    return { ...row, message: `${note} ${row.message}` };
  });
}

/**
 * Ids are optional: an id counts only when its element has real content;
 * otherwise the check reads the structure on the page that should hold it.
 * A page that returned 404 fails; a page that couldn't be fetched is a
 * re-check with points kept. A miss with no reliable structure is a TA
 * review candidate, resolved later against `reviewGates`.
 */
function judgeSpec(
  config: AssignmentChecker,
  spec: A1RubricAutoSpec,
  ctx: StructureContext,
): Verdict {
  const fallback = config.structureFallbacks?.[spec.criterionId];
  const targetSpec: StructureTarget =
    fallback?.target ??
    (spec.pagePath
      ? { kind: "path", path: spec.pagePath, name: spec.pagePath }
      : spec.groupId === "lab"
        ? DEFAULT_LAB_TARGET
        : SITE_TARGET);
  const target = targetPages(ctx, targetSpec);
  if (target.state === "missing") return { kind: "fail", message: missingPageMessage(target) };
  if (target.state === "unreachable") {
    return { kind: "unreachable", message: unreachablePageMessage(target) };
  }
  const html =
    targetSpec.kind === "site" ? ctx.allHtml : target.pages.map((page) => page.html).join("\n");
  const primary = fallback?.structureOnly
    ? null
    : evaluateRubricSpec(spec, html, {
        siteHost: ctx.siteHost,
        idPresent: (source, id) => idPresent(config, source, id),
      });
  if (primary?.passed) return { kind: "pass", message: primary.message };

  if (!fallback) {
    if (specUsesIds(spec)) {
      return missVerdict(target, {
        kind: "review",
        message: needsReviewMessage(),
        missMessage: spec.failMessage,
      });
    }
    return missVerdict(target, { kind: "fail", message: primary?.message ?? spec.failMessage });
  }
  const { verdict } = runFallback(fallback, ctx);
  if (verdict === true) return { kind: "pass", message: `Found ${fallback.looksFor}.` };
  if (verdict === "unreachable") {
    // A cross-page test (A3) may have needed a page outside its target.
    const elsewhere = (ctx.attempted ?? []).filter(isUnreachable);
    return {
      kind: "unreachable",
      message:
        target.unreachable.length === 0 && elsewhere.length > 0
          ? partlyUnreachableMessage(elsewhere)
          : unreachablePageMessage(target),
    };
  }
  if (verdict === "review" || (verdict === false && fallback.onMiss === "review")) {
    return missVerdict(target, {
      kind: "review",
      message: needsReviewMessage(fallback.looksFor),
      missMessage: fallback.missMessage,
    });
  }
  return missVerdict(target, { kind: "fail", message: fallback.missMessage });
}

/** An id counts only when its element has the content the book asks for. */
function idPresent(config: AssignmentChecker, html: string, id: string): boolean {
  if (!config.idHasContent) return htmlHasId(html, id);
  const contentOk = config.idHasContent;
  return elementsWithId(html, id).some((element) => contentOk(id, element));
}

export function recheckLimitMessage(limit: number): string {
  return `Needs TA review: your server couldn't be reached in ${limit} checks in a row, so this item is no longer kept as a re-check. No points until a TA checks it.`;
}

/**
 * Re-check streaks for async-judged items (A5 server probes). An unreachable
 * row counts one more than its previous saved streak; at `recheckLimit` it
 * becomes a TA review row with no points, so a server that never answers
 * never keeps full credit.
 */
function withRecheckStreaks(
  config: AssignmentChecker,
  rows: AssignmentCheckResult[],
  unreachableIds: ReadonlySet<string>,
  previous: readonly AssignmentCheckResult[] | undefined,
): AssignmentCheckResult[] {
  const limit = config.recheckLimit;
  if (!limit) return rows;
  return rows.map((row) => {
    if (!row.criterionId || !unreachableIds.has(row.criterionId)) return row;
    const before = previous?.find((prev) => prev.criterionId === row.criterionId)?.recheckStreak ?? 0;
    const streak = before + 1;
    if (streak >= limit) {
      return { ...row, passed: false, needsReview: true, message: recheckLimitMessage(limit), recheckStreak: streak };
    }
    return { ...row, recheckStreak: streak };
  });
}

/**
 * Turn verdicts into rows. A review candidate keeps its points only when
 * its gate passes (an On your own / With AI item needs its core item; a
 * core item needs most of the other reliable checks in its group), so an
 * empty or template site cannot collect review points.
 */
function resolveVerdicts(
  config: AssignmentChecker,
  verdicts: { spec: A1RubricAutoSpec; verdict: Verdict }[],
  earlier: readonly AssignmentCheckResult[],
): AssignmentCheckResult[] {
  const passed = new Map<string, boolean>();
  for (const row of earlier) {
    if (row.criterionId && !row.skipped) {
      passed.set(row.criterionId, (passed.get(row.criterionId) ?? true) && row.passed);
    }
  }
  for (const { spec, verdict } of verdicts) {
    passed.set(spec.criterionId, verdict.kind === "pass" || verdict.kind === "unreachable");
  }
  return verdicts.map(({ spec, verdict }) => {
    const extra = { criterionId: spec.criterionId, groupId: spec.groupId };
    switch (verdict.kind) {
      case "pass":
        return check(spec.criterionId, spec.label, true, verdict.message, extra);
      case "fail":
        return check(spec.criterionId, spec.label, false, verdict.message, extra);
      case "unreachable":
        return check(spec.criterionId, spec.label, true, verdict.message, {
          ...extra,
          needsReview: true,
        });
      case "review": {
        const gate = config.reviewGates?.[spec.criterionId];
        const count = gate ? gate.requires.filter((id) => passed.get(id) === true).length : 0;
        if (!gate || count >= gate.minPassed) {
          return check(spec.criterionId, spec.label, true, verdict.message, {
            ...extra,
            needsReview: true,
          });
        }
        return check(spec.criterionId, spec.label, false, verdict.missMessage, extra);
      }
    }
  });
}

/**
 * Same-origin fetches for resources a page links (stylesheets), through the
 * checker's probes, cached per run. Only paths on the deploy are fetched.
 */
/** Cached remote GETs per run (A5 server probes); more are treated as unreachable. */
export const REMOTE_FETCH_CAP = 40;

/**
 * Uncached remote requests per run (A6 reads and the throwaway write).
 * A full Mongo round-trip is several dozen calls; the cap leaves room
 * to delete the probe record.
 */
export const REMOTE_REQUEST_CAP = 100;

function remoteFetcher(probes: AssignmentCheckProbes): (url: string) => Promise<FetchTextResult> {
  const cache = new Map<string, Promise<FetchTextResult>>();
  return (raw) => {
    let url: string;
    try {
      const parsed = new URL(raw);
      if (parsed.protocol !== "https:") return Promise.resolve({ ok: false, missing: false });
      url = parsed.href;
    } catch {
      return Promise.resolve({ ok: false, missing: false });
    }
    const hit = cache.get(url);
    if (hit) return hit;
    if (cache.size >= REMOTE_FETCH_CAP) return Promise.resolve({ ok: false, missing: false });
    const pending = probes
      .getHtml(url)
      .then((result): FetchTextResult => {
        if (result.ok) return { ok: true, text: result.html };
        const missing = isDefiniteNotFound({ path: url, ok: false, status: result.status, code: result.code });
        return { ok: false, status: result.status, missing };
      })
      .catch((): FetchTextResult => ({ ok: false, missing: false }));
    cache.set(url, pending);
    return pending;
  };
}

function remoteRequester(
  probes: AssignmentCheckProbes,
): (url: string, init?: { method?: "GET" | "POST" | "PUT" | "DELETE"; json?: unknown; timeoutMs?: number }) => Promise<RemoteReply> {
  let count = 0;
  return async (raw, init) => {
    const method = init?.method ?? "GET";
    if (method !== "GET" && method !== "POST" && method !== "PUT" && method !== "DELETE") {
      return { ok: false, missing: false, text: "" };
    }
    let url: string;
    try {
      const parsed = new URL(raw);
      if (parsed.protocol !== "https:") return { ok: false, missing: false, text: "" };
      url = parsed.href;
    } catch {
      return { ok: false, missing: false, text: "" };
    }
    if (count >= REMOTE_REQUEST_CAP) return { ok: false, missing: false, text: "" };
    count += 1;
    const send = probes.request
      ? probes.request(url, { method, json: init?.json, timeoutMs: init?.timeoutMs })
      : method === "GET"
        ? probes.getHtml(url)
        : Promise.resolve<HtmlFetchResult>({
            ok: false,
            code: "network",
            message: "This check has no write probe.",
          });
    try {
      const result = await send;
      if (result.ok) return { ok: true, status: result.status, text: result.html, missing: false };
      const missing = isDefiniteNotFound({ path: url, ok: false, status: result.status, code: result.code });
      return { ok: false, status: result.status, text: result.html ?? "", missing };
    } catch {
      return { ok: false, missing: false, text: "" };
    }
  };
}

function textFetcher(
  origin: string,
  probes: AssignmentCheckProbes,
): (pathOrUrl: string) => Promise<FetchTextResult> {
  const cache = new Map<string, Promise<FetchTextResult>>();
  return (pathOrUrl) => {
    let url: string;
    try {
      const resolved = new URL(pathOrUrl, origin);
      if (resolved.origin !== new URL(origin).origin) {
        return Promise.resolve({ ok: false, missing: false });
      }
      url = urlOnDeployOrigin(origin, resolved.pathname + resolved.search);
    } catch {
      return Promise.resolve({ ok: false, missing: false });
    }
    const hit = cache.get(url);
    if (hit) return hit;
    const pending = probes
      .getHtml(url)
      .then((result): FetchTextResult => {
        if (result.ok) return { ok: true, text: result.html };
        const missing = isDefiniteNotFound({
          path: url,
          ok: false,
          status: result.status,
          code: result.code,
        });
        return { ok: false, status: result.status, missing };
      })
      .catch((): FetchTextResult => ({ ok: false, missing: false }));
    cache.set(url, pending);
    return pending;
  };
}

export async function runChecker(
  config: AssignmentChecker,
  input: {
    githubUrl?: string;
    vercelUrl: string;
    nameQuery?: NameQuery;
    probes: AssignmentCheckProbes;
    /** The submission's last saved results, for re-check streaks. */
    previousResults?: readonly AssignmentCheckResult[];
  },
): Promise<AssignmentCheckResult[]> {
  const results: AssignmentCheckResult[] = [];
  const githubRaw = input.githubUrl?.trim() ?? "";
  const { delivery } = config;

  if (githubRaw && !delivery.branch) {
    const github = parseGithubRepoUrl(githubRaw);
    results.push(
      check(
        "github-url",
        "GitHub repository URL",
        github.ok,
        github.ok ? ASSIGNMENT_STUDENT_COPY.githubOk : github.message,
        { criterionId: delivery.github.criterionId, groupId: delivery.github.groupId },
      ),
    );
    if (github.ok && input.probes.probeUrl) {
      const probe = await input.probes.probeUrl(github.repo.href);
      // Only a 404 means "not found or private". Rate limits, 5xx and network
      // errors keep the points and are flagged for a re-check.
      const transient = !probe.ok && probe.status !== 404;
      results.push({
        ...check(
          "github-public",
          "GitHub repository is public",
          probe.ok || transient,
          probe.ok
            ? ASSIGNMENT_STUDENT_COPY.githubOk
            : transient
              ? GITHUB_RECHECK_MESSAGE
              : ASSIGNMENT_STUDENT_COPY.githubPrivate,
          { criterionId: delivery.github.criterionId, groupId: delivery.github.groupId },
        ),
        ...(transient ? { needsReview: true } : {}),
      });
    }
  }

  if (delivery.branch) {
    const branch = delivery.branch;
    const parsed = githubRaw ? parseGithubRepoUrl(githubRaw) : null;
    const named = githubRaw ? githubUrlBranch(githubRaw) : null;
    const schemeMessage = githubRaw ? a2GithubSchemeMessage(githubRaw) : null;
    let passed = false;
    let message = branch.missingMessage;
    let branchTransient = false;
    if (!githubRaw) {
      passed = false;
      message = branch.missingMessage;
    } else if (schemeMessage) {
      passed = false;
      message = schemeMessage;
    } else if (!parsed || !parsed.ok) {
      passed = false;
      message = parsed && !parsed.ok ? parsed.message : branch.missingMessage;
    } else if (!input.probes.probeUrl) {
      passed = false;
      message = branch.notFoundMessage;
    } else {
      // Jose's rule (Oct 19, 2026): any URL of the student's repository is
      // fine (repository root, the assignment branch, or another branch).
      // Probe the URL as submitted: the named branch's tree page, or the root.
      const repoRoot = `https://github.com/${parsed.repo.owner}/${parsed.repo.repo}`;
      const treeUrl = named ? `${repoRoot}/tree/${encodeURIComponent(named)}` : repoRoot;
      const probe = await input.probes.probeUrl(treeUrl);
      if (probe.ok && probe.status === 200) {
        passed = true;
        message = named === branch.branch ? branch.passMessage : branch.repoPassMessage;
      } else if (
        !probe.ok &&
        (probe.transient || probe.status === 403 || probe.status === 429 || (probe.status ?? 0) >= 500)
      ) {
        // GitHub was busy: keep the points and flag it, never a deduction.
        passed = true;
        branchTransient = true;
        message = ASSIGNMENT_STUDENT_COPY.githubRetry;
      } else if (!probe.ok && probe.status === 404) {
        passed = false;
        message = branch.notFoundMessage;
      } else {
        passed = false;
        message = probe.ok
          ? `GitHub responded HTTP ${probe.status} for ${treeUrl}, not 200.`
          : probe.message || branch.notFoundMessage;
      }
    }
    results.push({
      ...check(branch.criterionId, branch.label, passed, message, {
        criterionId: branch.criterionId,
        groupId: branch.groupId,
      }),
      ...(branchTransient ? { needsReview: true } : {}),
    });
  }

  const vercel = looksLikeDeployUrl(input.vercelUrl);
  results.push(
    check(
      delivery.vercelCriterionId,
      "Vercel deployment",
      vercel.ok,
      vercel.ok ? ASSIGNMENT_STUDENT_COPY.vercelOk : vercel.message,
      { criterionId: delivery.vercelCriterionId, groupId: "delivery" },
    ),
  );

  const siteHost = vercel.ok ? new URL(vercel.href).hostname : "";
  if (
    vercel.ok &&
    delivery.previewBranch &&
    !delivery.previewOptional &&
    !isAnyVercelBranchPreviewHost(siteHost)
  ) {
    results.push(
      check(
        `${delivery.vercelCriterionId}-branch-host`,
        "Vercel branch deployment",
        false,
        delivery.previewHostMessage ||
          "Submit a branch preview URL on .vercel.app (any branch name). Staff can override this at grading.",
        { criterionId: delivery.vercelCriterionId, groupId: "delivery" },
      ),
    );
  }

  if (!vercel.ok) {
    results[results.length - 1] = {
      ...results[results.length - 1],
      needsRecheck: true,
    };
    pushNeedsRecheckRows(results, config);
    return results;
  }

  const crawled = await crawlDeploy({
    deployUrl: vercel.href,
    seedPaths: config.seedPaths,
    verifyPaths: Object.values(config.verifyPaths),
    followupCap: config.followupCap,
    extraCourseScreens: config.extraCourseScreens,
    caseVariants: !config.lowercaseRoutesOnly,
    getHtml: async (url) => classifyDeployFetch(await input.probes.getHtml(url)),
  });
  if (!crawled.ok) {
    results.push(
      check(
        `${delivery.vercelCriterionId}-open`,
        "Deployment opens without signing in",
        false,
        crawled.message,
        { criterionId: delivery.vercelCriterionId, groupId: "delivery", needsRecheck: true },
      ),
    );
    pushNeedsRecheckRows(results, config);
    return results;
  }

  const opened = submittedUrlOpens(vercel.href, crawled.pages);
  const openedOk = Boolean(opened?.ok);
  results.push(
    check(
      `${delivery.vercelCriterionId}-open`,
      "Deployment opens without signing in",
      openedOk,
      openedOk
        ? "The deployment responded successfully."
        : deployOpenFailureMessage(opened),
      {
        criterionId: delivery.vercelCriterionId,
        groupId: "delivery",
        ...(openedOk ? {} : { needsRecheck: true }),
      },
    ),
  );

  if (!openedOk) {
    pushNeedsRecheckRows(results, config);
    return results;
  }

  // Ids-optional checkers read Lab pages only (never the home page) and
  // count an id only when its element has content (a real link).
  const labsOnlyHtml = crawled.pages
    .filter((page) => page.result.ok && isLabsPath(page.path))
    .map((page) => (page.result.ok ? page.result.html : ""))
    .join("\n");
  const deliveryHtml = config.idsOptional ? labsOnlyHtml : crawled.labsHtml;
  const hasId = (html: string, id: string) => idPresent(config, html, id);
  const attempted: AttemptedPage[] = crawled.pages.map((page) => ({
    path: page.path,
    ok: page.result.ok,
    status: page.result.status,
    code: page.result.ok ? undefined : page.result.code,
  }));
  // Ids-optional delivery checks read only the Lab pages: a miss there is a
  // re-check when a Lab page couldn't be opened, and says the pages weren't
  // found when none of them exist.
  const labsTarget = targetPages(
    { labsHtml: labsOnlyHtml, allHtml: crawled.allHtml, pages: [], attempted },
    { kind: "labs" },
  );
  const labPagesOk = crawled.pages.some((page) => page.result.ok && isLabsPath(page.path));
  const deliveryMiss = (
    id: string,
    label: string,
    message: string,
    extra: { criterionId: string; groupId: AssignmentCheckResult["groupId"] },
  ): AssignmentCheckResult => {
    if (config.idsOptional && labsTarget.unreachable.length > 0) {
      return check(id, label, true, partlyUnreachableMessage(labsTarget.unreachable), {
        ...extra,
        needsReview: true,
      });
    }
    if (config.idsOptional && !labPagesOk) {
      return check(id, label, false, missingPageMessage(labsTarget), extra);
    }
    return check(id, label, false, message, extra);
  };
  if (delivery.labsContent) {
    // The deploy must show the student's own Labs pages: a bare
    // create-next-app starter (or 404s everywhere under /labs) earns nothing.
    const content = delivery.labsContent;
    const extra = { criterionId: delivery.vercelCriterionId, groupId: "delivery" as const };
    const id = `${delivery.vercelCriterionId}-content`;
    const ownLabs = crawled.pages.some(
      (page) => page.result.ok && isLabsPath(page.path) && !isTemplatePage(page.result.html),
    );
    results.push(
      ownLabs
        ? check(id, content.label, true, content.passMessage, extra)
        : labsTarget.unreachable.length > 0
          ? check(id, content.label, true, partlyUnreachableMessage(labsTarget.unreachable), {
              ...extra,
              needsReview: true,
            })
          : check(id, content.label, false, content.failMessage, extra),
    );
  }

  const labsNav = delivery.labsNav.test
    ? delivery.labsNav.test(deliveryHtml, siteHost)
    : labsNavPassed(deliveryHtml, delivery.labsNav, siteHost, config.idHasContent ? hasId : htmlHasId) ||
      Boolean(delivery.labsNav.structurePassed?.(deliveryHtml, siteHost));
  {
    const extra = { criterionId: delivery.labsNav.criterionId, groupId: delivery.labsNav.groupId };
    results.push(
      labsNav
        ? check(delivery.labsNav.criterionId, delivery.labsNav.label, true, delivery.labsNav.passMessage, extra)
        : deliveryMiss(delivery.labsNav.criterionId, delivery.labsNav.label, delivery.labsNav.failMessage, extra),
    );
  }

  const githubById = hasId(deliveryHtml, "wd-github");
  const githubHook =
    githubById || Boolean(delivery.github.linkStructurePassed?.(deliveryHtml));
  {
    const extra = { criterionId: delivery.github.criterionId, groupId: delivery.github.groupId };
    const id = `${delivery.github.criterionId}-link`;
    results.push(
      githubHook
        ? check(
            id,
            delivery.github.linkLabel,
            true,
            githubById ? delivery.github.linkPassMessage : "Found a GitHub link on Labs.",
            extra,
          )
        : deliveryMiss(id, delivery.github.linkLabel, delivery.github.linkFailMessage, extra),
    );
  }

  if (delivery.name) {
    const canCheckName = Boolean(
      input.nameQuery && hasUsableNameQuery(input.nameQuery),
    );
    if (config.strictNames && input.nameQuery) {
      const verdict = studentNameVerdict(crawled.labsHtml, input.nameQuery);
      const extra = { criterionId: delivery.name.criterionId, groupId: delivery.name.groupId };
      results.push(
        verdict === "found"
          ? check(delivery.name.criterionId, delivery.name.label, true, ASSIGNMENT_STUDENT_COPY.nameOk, extra)
          : verdict === "review"
            ? check(delivery.name.criterionId, delivery.name.label, true, ASSIGNMENT_STUDENT_COPY.nameNeedsReview, {
                ...extra,
                needsReview: true,
              })
            : deliveryMiss(delivery.name.criterionId, delivery.name.label, ASSIGNMENT_STUDENT_COPY.nameMissing, extra),
      );
    } else if (canCheckName && input.nameQuery) {
      const named = htmlHasStudentName(crawled.labsHtml, input.nameQuery);
      const extra = { criterionId: delivery.name.criterionId, groupId: delivery.name.groupId };
      results.push(
        named
          ? check(delivery.name.criterionId, delivery.name.label, true, ASSIGNMENT_STUDENT_COPY.nameOk, extra)
          : deliveryMiss(
              delivery.name.criterionId,
              delivery.name.label,
              ASSIGNMENT_STUDENT_COPY.nameMissing,
              extra,
            ),
      );
    } else {
      results.push(
        check(
          delivery.name.criterionId,
          delivery.name.label,
          false,
          ASSIGNMENT_STUDENT_COPY.nameCheckNeedsRoster,
          {
            criterionId: delivery.name.criterionId,
            groupId: delivery.name.groupId,
            skipped: true,
          },
        ),
      );
    }
  }

  if (!config.idsOptional) {
    for (const spec of config.autoSpecs) {
      let html: string;
      if (spec.pagePath) {
        const page = crawled.pages.find((entry) => entry.path === spec.pagePath);
        if (!page?.result.ok) {
          const status = page && !page.result.ok ? page.result.status : undefined;
          const message =
            status === 404
              ? `${spec.failMessage} ${spec.pagePath} returned HTTP 404.`
              : `${spec.failMessage} Could not open ${spec.pagePath}.`;
          results.push(
            check(spec.criterionId, spec.label, false, message, {
              criterionId: spec.criterionId,
              groupId: spec.groupId,
            }),
          );
          continue;
        }
        html = page.result.html;
      } else {
        const scope = spec.htmlScope ?? (spec.groupId === "lab" ? "labs" : "all");
        html = scope === "labs" ? crawled.labsHtml || crawled.allHtml : crawled.allHtml;
      }
      results.push(judgeLegacySpec(spec, html, siteHost));
    }
  } else {
    const structure: StructureContext = {
      labsHtml: labsOnlyHtml,
      allHtml: crawled.allHtml,
      pages: crawled.pages.flatMap((page) =>
        page.result.ok ? [{ path: page.path, html: page.result.html }] : [],
      ),
      attempted,
      siteHost,
    };
    const custom = config.judgeAutoSpecs
      ? await config.judgeAutoSpecs({
          structure,
          attempted,
          fetchText: textFetcher(crawled.origin, input.probes),
          fetchRemote: remoteFetcher(input.probes),
          requestRemote: remoteRequester(input.probes),
        })
      : {};
    const verdicts = config.autoSpecs.map((spec) => ({
      spec,
      verdict: custom[spec.criterionId] ?? judgeSpec(config, spec, structure),
    }));
    results.push(
      ...withLab1NotFoundNote(
        withRecheckStreaks(
          config,
          resolveVerdicts(config, verdicts, results),
          new Set(verdicts.filter(({ spec, verdict }) => verdict.kind === "unreachable" && spec.criterionId in custom).map(({ spec }) => spec.criterionId)),
          input.previousResults,
        ),
        attempted,
      ),
    );
  }

  for (const row of config.manualRows) {
    results.push(
      check(row.id, row.label, false, ASSIGNMENT_STUDENT_COPY.manualCheckHint, {
        criterionId: row.id,
        groupId: row.groupId,
        skipped: true,
      }),
    );
  }

  if (config.routeCaseHints?.length) {
    const origin = new URL(vercel.href).origin;
    for (const hint of config.routeCaseHints) {
      const lower = crawled.pages.find((page) => page.path.toLowerCase() === hint.path.toLowerCase());
      if (!lower || lower.result.ok || !isDefiniteNotFound({ path: lower.path, ok: false, status: lower.result.status, code: lower.result.code })) continue;
      const capital = classifyDeployFetch(await input.probes.getHtml(origin + hint.capitalized));
      if (!capital.ok) continue;
      results.push(
        check("route-case-warning", "Lowercase routes", false, routeCaseWarning(hint.path, hint.capitalized), {
          groupId: "delivery",
          skipped: true,
          warning: true,
        }),
      );
      break;
    }
  }
  return results;
}
