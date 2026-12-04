import "server-only";

import { getCollection } from "../mongo";
import {
  PROJECT_SUBMISSIONS_COLLECTION,
  normalizeProjectEmail,
  withTeamId,
  type ProjectSubmissionDoc,
  type ProjectSubmissionStore,
} from "./submission";

export async function getProjectSubmissionsCollection() {
  return getCollection<ProjectSubmissionDoc>(PROJECT_SUBMISSIONS_COLLECTION);
}

let readyPromise: Promise<void> | null = null;

/**
 * One-time migration from the first release (Dec 3): docs were keyed by
 * the submitter's clerkUserId with a unique index on it. Give them a teamId
 * and drop that index so a member can leave a team and submit a new one.
 */
async function prepareCollection(): Promise<void> {
  const collection = await getProjectSubmissionsCollection();
  await collection.updateMany({ teamId: { $exists: false } }, [
    { $set: { teamId: "$clerkUserId" } },
  ]);
  try {
    await collection.dropIndex("clerkUserId_1");
  } catch {
    // Not there: nothing to drop.
  }
  await collection.createIndex({ teamId: 1 }, { unique: true });
  await collection.createIndex({ "participants.email": 1 });
}

/** Mongo-backed store in the same database as assignment_submissions. */
export async function projectSubmissionStore(): Promise<ProjectSubmissionStore> {
  const collection = await getProjectSubmissionsCollection();
  readyPromise ??= prepareCollection().catch((error) => {
    readyPromise = null;
    console.error("project submission collection prepare failed", error);
  });
  await readyPromise;
  return {
    async findByTeamId(teamId) {
      const doc = await collection.findOne({
        $or: [{ teamId }, { teamId: { $exists: false }, clerkUserId: teamId }],
      });
      return doc ? withTeamId(doc) : null;
    },
    async findByParticipantEmails(emails) {
      const normalized = emails.map(normalizeProjectEmail).filter(Boolean);
      if (normalized.length === 0) return null;
      const doc = await collection.findOne(
        { "participants.email": { $in: normalized } },
        { sort: { updatedAt: -1 } },
      );
      return doc ? withTeamId(doc) : null;
    },
    async upsert(doc) {
      // Never $set _id: it comes back on a doc read from Mongo.
      const { _id: _ignored, ...fields } = doc as ProjectSubmissionDoc & { _id?: unknown };
      void _ignored;
      await collection.updateOne({ teamId: doc.teamId }, { $set: fields }, { upsert: true });
    },
    async setStaffReview(teamId, review) {
      const result = await collection.updateOne({ teamId }, { $set: { staffReview: review } });
      return result.matchedCount > 0;
    },
    async setSelfChecked(teamId, selfChecked) {
      const result = await collection.updateOne({ teamId }, { $set: { selfChecked } });
      return result.matchedCount > 0;
    },
    async list() {
      const docs = await collection.find({}).sort({ updatedAt: -1 }).toArray();
      return docs.map(withTeamId);
    },
  };
}
