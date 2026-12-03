export type AssignmentCheckResult = {
  id: string;
  label: string;
  passed: boolean;
  message: string;
  criterionId?: string;
  groupId?: string;
  skipped?: boolean;
  /** Shown before submit; never scored. */
  warning?: boolean;
  /**
   * No wd-* id and no reliable structural match. Not a fail and no points
   * are taken off (the row counts as passed); staff confirm it by hand.
   */
  needsReview?: boolean;
  /**
   * The deploy could not be opened (login wall, 401/403/404, network, or an
   * unusable URL). Nothing was scored; the submission must be re-checked.
   */
  needsRecheck?: boolean;
  /**
   * Consecutive saved runs in which this item couldn't be reached (A5 server
   * items). Carried from the previous saved results; at the checker's
   * `recheckLimit` the row goes to TA review instead of keeping its points.
   */
  recheckStreak?: number;
};

export type HtmlFetchResult =
  | { ok: true; status: number; finalUrl: string; html: string }
  | {
      ok: false;
      status?: number;
      finalUrl?: string;
      html?: string;
      code: "auth_wall" | "http_error" | "network";
      message: string;
      /** A timeout or dropped connection (not a blocked host): asking again may work. */
      transient?: boolean;
    };

export type UrlProbeResult =
  | { ok: true; status: number }
  | {
      ok: false;
      status?: number;
      message: string;
      /** Rate limit, 5xx, or network error: not evidence the repo is missing. */
      transient?: boolean;
    };

export type RemoteMethod = "GET" | "POST" | "PUT" | "DELETE";

export type AssignmentCheckProbes = {
  getHtml: (url: string) => Promise<HtmlFetchResult>;
  probeUrl?: (url: string) => Promise<UrlProbeResult>;
  /**
   * JSON request to another origin. A6 uses it for one throwaway record
   * after the server reports Mongo, then deletes that record. Pages still
   * use getHtml.
   */
  request?: (
    url: string,
    init?: { method?: RemoteMethod; json?: unknown; timeoutMs?: number },
  ) => Promise<HtmlFetchResult>;
};
