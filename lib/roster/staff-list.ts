import { isLikelyEmail, normalizeEmail } from "./emails";

/**
 * Private staff allowlist stored in MongoDB (`staff_emails`), merged with the
 * INSTRUCTOR_EMAILS / TA_EMAILS env lists. The addresses live only in the
 * database, never in this (possibly public) repository.
 *
 * Document shape: { email, role: "ta" | "instructor", name?, active? }
 */
export const STAFF_EMAILS_COLLECTION = "staff_emails";

export type StaffEmailLists = {
  instructors: string[];
  tas: string[];
};

export const EMPTY_STAFF_EMAIL_LISTS: StaffEmailLists = {
  instructors: [],
  tas: [],
};

/** Documents with an unknown role, a bad email, or active:false are ignored. */
export function parseStaffEmailDocs(docs: readonly unknown[]): StaffEmailLists {
  const instructors = new Set<string>();
  const tas = new Set<string>();
  for (const doc of docs) {
    if (!doc || typeof doc !== "object") continue;
    const record = doc as Record<string, unknown>;
    if (record.active === false) continue;
    const email = normalizeEmail(record.email);
    if (!email || !isLikelyEmail(email)) continue;
    if (record.role === "instructor") instructors.add(email);
    else if (record.role === "ta") tas.add(email);
  }
  return { instructors: [...instructors], tas: [...tas] };
}

export type StaffListCacheOptions = {
  load: () => Promise<readonly unknown[]>;
  /** How long a successful read is reused. */
  ttlMs?: number;
  /** How long a failed read is remembered before retrying. */
  failureTtlMs?: number;
  now?: () => number;
  onError?: (error: unknown) => void;
};

export const STAFF_LIST_TTL_MS = 60_000;
export const STAFF_LIST_FAILURE_TTL_MS = 10_000;

/**
 * Caches the DB allowlist. Fails closed: when the read throws, the DB list is
 * empty (env lists still apply) and a failure is never reused as a grant.
 * Concurrent callers share one in-flight read.
 */
export function createStaffListCache(options: StaffListCacheOptions) {
  const ttl = options.ttlMs ?? STAFF_LIST_TTL_MS;
  const failureTtl = options.failureTtlMs ?? STAFF_LIST_FAILURE_TTL_MS;
  const now = options.now ?? Date.now;
  let value: StaffEmailLists | null = null;
  let expiresAt = 0;
  let inflight: Promise<StaffEmailLists> | null = null;

  async function read(): Promise<StaffEmailLists> {
    try {
      const docs = await options.load();
      value = parseStaffEmailDocs(docs);
      expiresAt = now() + ttl;
    } catch (error) {
      options.onError?.(error);
      value = EMPTY_STAFF_EMAIL_LISTS;
      expiresAt = now() + failureTtl;
    }
    return value;
  }

  return {
    async get(): Promise<StaffEmailLists> {
      if (value && now() < expiresAt) return value;
      if (!inflight) {
        inflight = read().finally(() => {
          inflight = null;
        });
      }
      return inflight;
    },
    clear(): void {
      value = null;
      expiresAt = 0;
    },
  };
}
