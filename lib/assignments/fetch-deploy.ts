import "server-only";

import { ASSIGNMENT_STUDENT_COPY } from "./student-copy";
import type { HtmlFetchResult, UrlProbeResult } from "./checks";
import { COURSE_SITE_ORIGIN } from "@/lib/course-site/origin";
import { probeGithub } from "./github-probe";
import { DEPLOY_REQUEST_TIMEOUT_MS, withWakeRetry } from "./deploy-retry";
import { isBlockedHostname, isVercelAuthWallUrl, looksLikeDeployUrl } from "./urls";

const MAX_BODY_CHARS = 800_000;
const USER_AGENT =
  `webdev-client-assignment-check/1.0 (+${COURSE_SITE_ORIGIN})`;

async function fetchWithTimeout(
  url: string,
  init: RequestInit,
  timeoutMs: number = DEPLOY_REQUEST_TIMEOUT_MS,
): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, {
      ...init,
      redirect: "follow",
      signal: controller.signal,
      headers: {
        Accept: "text/html,application/xhtml+xml,*/*;q=0.8",
        "User-Agent": USER_AGENT,
        ...init.headers,
      },
    });
  } finally {
    clearTimeout(timer);
  }
}

async function readBodyLimited(res: Response): Promise<string> {
  const text = await res.text();
  if (text.length <= MAX_BODY_CHARS) return text;
  return text.slice(0, MAX_BODY_CHARS);
}

function rejectIfBlockedFinalUrl(finalUrl: string): HtmlFetchResult | null {
  try {
    const parsed = new URL(finalUrl);
    if (isBlockedHostname(parsed.hostname)) {
      return {
        ok: false,
        code: "network",
        finalUrl,
        message: ASSIGNMENT_STUDENT_COPY.vercelBlockedHost,
      };
    }
  } catch {
    return {
      ok: false,
      code: "network",
      finalUrl,
      message: ASSIGNMENT_STUDENT_COPY.vercelUnreachable,
    };
  }
  return null;
}

type DeployExchange = {
  method?: "GET" | "POST" | "PUT" | "DELETE";
  json?: unknown;
  /** Per-try timeout. A server being woken gets a long one. */
  timeoutMs?: number;
};

/**
 * GET stays the default. POST and PUT send JSON. A6 uses this for a
 * throwaway record after /lab6/status reports Mongo, then deletes it.
 * The host checks are the same ones GET uses.
 */
async function fetchDeployOnce(url: string, init: DeployExchange = {}): Promise<HtmlFetchResult> {
  const parsed = looksLikeDeployUrl(url);
  if (!parsed.ok) {
    return { ok: false, code: "network", message: parsed.message };
  }
  const method = init.method ?? "GET";
  const sendJson = init.json !== undefined && (method === "POST" || method === "PUT");

  try {
    const res = await fetchWithTimeout(
      parsed.href,
      {
        method,
        ...(sendJson
          ? { body: JSON.stringify(init.json), headers: { "Content-Type": "application/json" } }
          : {}),
      },
      init.timeoutMs,
    );
    const finalUrl = res.url || parsed.href;
    const blocked = rejectIfBlockedFinalUrl(finalUrl);
    if (blocked) return blocked;
    const html = await readBodyLimited(res);

    if (res.status === 401 || res.status === 403 || isVercelAuthWallUrl(finalUrl)) {
      return {
        ok: false,
        status: res.status,
        finalUrl,
        html,
        code: "auth_wall",
        message: ASSIGNMENT_STUDENT_COPY.vercelAuthWall,
      };
    }

    if (!res.ok) {
      return {
        ok: false,
        status: res.status,
        finalUrl,
        html,
        code: "http_error",
        message:
          res.status === 404
            ? ASSIGNMENT_STUDENT_COPY.vercelNotFound
            : `${ASSIGNMENT_STUDENT_COPY.vercelHttpError} (HTTP ${res.status}).`,
      };
    }

    return { ok: true, status: res.status, finalUrl, html };
  } catch (error) {
    const message =
      error instanceof Error ? error.message : ASSIGNMENT_STUDENT_COPY.vercelUnreachable;
    return {
      ok: false,
      code: "network",
      transient: true,
      message: message.includes("abort")
        ? "The deployment timed out."
        : ASSIGNMENT_STUDENT_COPY.vercelUnreachable,
    };
  }
}

/**
 * One request to a deployment. A timeout, a dropped connection (GET only), or
 * a 502/503/504 from the host is asked again a couple of times with a pause,
 * because a sleeping Render or Heroku server answers that way while it starts.
 * Any real answer is returned as it came.
 */
async function fetchDeployExchange(url: string, init: DeployExchange = {}): Promise<HtmlFetchResult> {
  const method = init.method ?? "GET";
  return withWakeRetry(
    method,
    () => fetchDeployOnce(url, init),
    (reply) => (reply.ok ? { status: reply.status } : reply.status !== undefined ? { status: reply.status } : { networkError: reply.transient === true }),
  );
}

export async function fetchDeployHtml(url: string): Promise<HtmlFetchResult> {
  return fetchDeployExchange(url, { method: "GET" });
}

/** JSON GET, POST, PUT, or DELETE. Same blocked-host rules as {@link fetchDeployHtml}. */
export async function fetchDeployRequest(
  url: string,
  init?: DeployExchange,
): Promise<HtmlFetchResult> {
  const method = init?.method ?? "GET";
  if (method !== "GET" && method !== "POST" && method !== "PUT" && method !== "DELETE") {
    return { ok: false, code: "network", message: "Unsupported method." };
  }
  return fetchDeployExchange(url, { method, json: init?.json, timeoutMs: init?.timeoutMs });
}

/** Public-repo probe; rate limits and other transient errors never fail a check. */
export async function probeGithubRepo(url: string): Promise<UrlProbeResult> {
  return probeGithub(url, { userAgent: USER_AGENT });
}
