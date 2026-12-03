/**
 * Retry policy for requests to a student's deployment. Free Render and
 * Heroku servers sleep when idle; the first request after a nap can take
 * 20-40 seconds and the host's proxy answers 502/503/504 or drops the
 * connection while the app starts. That is the server waking up, not a
 * wrong answer, so the checker asks again a few times before it reports
 * anything. A real answer (200, 404, 400, 500, ...) is never retried.
 */
export const DEPLOY_REQUEST_TIMEOUT_MS = 25_000;

export const DEPLOY_RETRY = {
  /** Extra tries after the first one. */
  retries: 2,
  /** Pause before each extra try. */
  backoffMs: [2_000, 5_000] as readonly number[],
  sleep: (ms: number) => new Promise<void>((done) => setTimeout(done, ms)),
};

export type DeployAttempt = {
  /** HTTP status when the host answered; undefined for a timeout or dropped connection. */
  status?: number;
  /** The request timed out or the connection failed before any answer. */
  networkError?: boolean;
};

/** Proxy "not ready yet" answers. These never reach the student's app. */
const WAKING_STATUSES = new Set([502, 503, 504]);

/**
 * Whether asking again could plausibly give a different answer. A GET may
 * retry after a dropped connection or timeout. A write retries only after
 * a 502/503/504, where the host never handed it to the app, so a create is
 * not sent twice.
 */
export function isWakingReply(attempt: DeployAttempt, method: string): boolean {
  if (attempt.status !== undefined) return WAKING_STATUSES.has(attempt.status);
  return Boolean(attempt.networkError) && method.toUpperCase() === "GET";
}

/** Run `send`, asking again while the reply looks like a server still waking. */
export async function withWakeRetry<T>(
  method: string,
  send: () => Promise<T>,
  read: (reply: T) => DeployAttempt,
  retry: Pick<typeof DEPLOY_RETRY, "retries" | "backoffMs" | "sleep"> = DEPLOY_RETRY,
): Promise<T> {
  let reply = await send();
  for (let attempt = 0; attempt < retry.retries; attempt += 1) {
    if (!isWakingReply(read(reply), method)) return reply;
    await retry.sleep(retry.backoffMs[Math.min(attempt, retry.backoffMs.length - 1)] ?? 2_000);
    reply = await send();
  }
  return reply;
}
