import "server-only";

import { getCollection } from "../mongo";
import {
  PROJECT_SUBMISSIONS_COLLECTION,
  normalizeProjectEmail,
  type ProjectSubmissionDoc,
  type ProjectSubmissionStore,
} from "./submission";

export async function getProjectSubmissionsCollection() {
  return getCollection<ProjectSubmissionDoc>(PROJECT_SUBMISSIONS_COLLECTION);
}

let indexesPromise: Promise<void> | null = null;

async function ensureIndexes(): Promise<void> {
  const collection = await getProjectSubmissionsCollection();
  await collection.createIndex({ clerkUserId: 1 }, { unique: true });
  await collection.createIndex({ "participants.email": 1 });
}

/** Mongo-backed store in the same database as assignment_submissions. */
export async function projectSubmissionStore(): Promise<ProjectSubmissionStore> {
  const collection = await getProjectSubmissionsCollection();
  indexesPromise ??= ensureIndexes().catch((error) => {
    indexesPromise = null;
    console.error("project submission index ensure failed", error);
  });
  await indexesPromise;
  return {
    async find(clerkUserId) {
      return collection.findOne({ clerkUserId });
    },
    async findByParticipantEmails(emails) {
      const normalized = emails.map(normalizeProjectEmail).filter(Boolean);
      if (normalized.length === 0) return null;
      return collection.findOne(
        { "participants.email": { $in: normalized } },
        { sort: { updatedAt: -1 } },
      );
    },
    async upsert(doc) {
      // Never $set _id: it comes back on a doc read from Mongo.
      const { _id: _ignored, ...fields } = doc as ProjectSubmissionDoc & {
        _id?: unknown;
      };
      void _ignored;
      await collection.updateOne(
        { clerkUserId: doc.clerkUserId },
        { $set: fields },
        { upsert: true },
      );
    },
    async setStaffReview(clerkUserId, review) {
      const result = await collection.updateOne(
        { clerkUserId },
        { $set: { staffReview: review } },
      );
      return result.matchedCount > 0;
    },
    async setSelfChecked(clerkUserId, selfChecked) {
      const result = await collection.updateOne(
        { clerkUserId },
        { $set: { selfChecked } },
      );
      return result.matchedCount > 0;
    },
    async list() {
      return collection.find({}).sort({ updatedAt: -1 }).toArray();
    },
  };
}
