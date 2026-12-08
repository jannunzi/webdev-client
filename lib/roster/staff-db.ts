import "server-only";

import { isMongoConfigured } from "../config";
import { getCollection } from "../mongo";
import {
  EMPTY_STAFF_EMAIL_LISTS,
  STAFF_EMAILS_COLLECTION,
  createStaffListCache,
  type StaffEmailLists,
} from "./staff-list";

const cache = createStaffListCache({
  load: async () => {
    const collection = await getCollection(STAFF_EMAILS_COLLECTION);
    return collection
      .find({}, { projection: { _id: 0, email: 1, role: 1, active: 1 } })
      .toArray();
  },
  onError: (error) => {
    // Message only: the error can carry connection details.
    console.error(
      "staff_emails read failed; using env allowlists only",
      error instanceof Error ? error.name : "unknown",
    );
  },
});

/** DB staff allowlist, or empty lists when Mongo is missing or unreachable. */
export async function loadStaffEmailLists(): Promise<StaffEmailLists> {
  if (!isMongoConfigured()) return EMPTY_STAFF_EMAIL_LISTS;
  return cache.get();
}
