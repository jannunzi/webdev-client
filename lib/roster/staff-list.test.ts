import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { staffAccessFromUser } from "./instructors";
import {
  EMPTY_STAFF_EMAIL_LISTS,
  createStaffListCache,
  parseStaffEmailDocs,
} from "./staff-list";

const docs = [
  { email: "Kotadia.T@Northeastern.edu", role: "ta", name: "Tisha" },
  { email: "tisha.kotadia@hotmail.com", role: "ta", name: "Tisha" },
  { email: "boss@example.com", role: "instructor" },
  { email: "gone@example.com", role: "ta", active: false },
  { email: "odd@example.com", role: "admin" },
  { email: "not-an-email", role: "ta" },
  null,
  "junk",
];

describe("parseStaffEmailDocs", () => {
  it("normalizes emails and splits by role, ignoring bad rows", () => {
    assert.deepEqual(parseStaffEmailDocs(docs), {
      instructors: ["boss@example.com"],
      tas: ["kotadia.t@northeastern.edu", "tisha.kotadia@hotmail.com"],
    });
  });
});

describe("DB staff list in staffAccessFromUser", () => {
  const lists = parseStaffEmailDocs(docs);

  it("grants staff to a DB TA by school or personal email", () => {
    assert.equal(
      staffAccessFromUser(true, true, ["kotadia.t@northeastern.edu"], lists),
      "ok",
    );
    assert.equal(
      staffAccessFromUser(true, true, ["Tisha.Kotadia@hotmail.com"], lists),
      "ok",
    );
  });

  it("matches Northeastern aliases and plus tags", () => {
    assert.equal(
      staffAccessFromUser(true, true, ["kotadia.t@husky.neu.edu"], lists),
      "ok",
    );
    assert.equal(
      staffAccessFromUser(true, true, ["kotadia.t+x@northeastern.edu"], lists),
      "ok",
    );
  });

  it("any one of several account emails is enough", () => {
    assert.equal(
      staffAccessFromUser(
        true,
        true,
        ["someone.else@gmail.com", "tisha.kotadia@hotmail.com"],
        lists,
      ),
      "ok",
    );
  });

  it("does not grant students, inactive rows, unknown roles, or other domains", () => {
    for (const email of [
      "student@northeastern.edu",
      "gone@example.com",
      "odd@example.com",
      "kotadia.t@gmail.com",
      "kotadia.t@northeastern.edu.evil.com",
    ]) {
      assert.equal(staffAccessFromUser(true, true, [email], lists), "forbidden");
    }
  });

  it("without DB lists only the env lists apply", () => {
    assert.equal(
      staffAccessFromUser(true, true, ["kotadia.t@northeastern.edu"]),
      "forbidden",
    );
    assert.equal(
      staffAccessFromUser(
        true,
        true,
        ["kotadia.t@northeastern.edu"],
        EMPTY_STAFF_EMAIL_LISTS,
      ),
      "forbidden",
    );
    assert.equal(
      staffAccessFromUser(true, true, ["jannunzi@gmail.com"], EMPTY_STAFF_EMAIL_LISTS),
      "ok",
    );
  });

  it("a DB instructor row grants staff", () => {
    assert.equal(staffAccessFromUser(true, true, ["boss@example.com"], lists), "ok");
  });
});

describe("createStaffListCache", () => {
  it("reuses a read within the TTL and reloads after it", async () => {
    let calls = 0;
    let t = 1000;
    const cache = createStaffListCache({
      load: async () => {
        calls += 1;
        return docs;
      },
      ttlMs: 60_000,
      now: () => t,
    });
    await cache.get();
    await cache.get();
    assert.equal(calls, 1);
    t += 60_001;
    const again = await cache.get();
    assert.equal(calls, 2);
    assert.equal(again.tas.length, 2);
  });

  it("shares one in-flight read between concurrent callers", async () => {
    let calls = 0;
    const cache = createStaffListCache({
      load: async () => {
        calls += 1;
        return docs;
      },
    });
    await Promise.all([cache.get(), cache.get(), cache.get()]);
    assert.equal(calls, 1);
  });

  it("fails closed when the read throws, then retries after the failure TTL", async () => {
    let fail = true;
    let t = 0;
    const errors: unknown[] = [];
    const cache = createStaffListCache({
      load: async () => {
        if (fail) throw new Error("db down");
        return docs;
      },
      failureTtlMs: 10_000,
      now: () => t,
      onError: (e) => errors.push(e),
    });
    assert.deepEqual(await cache.get(), EMPTY_STAFF_EMAIL_LISTS);
    assert.equal(errors.length, 1);
    fail = false;
    assert.deepEqual(await cache.get(), EMPTY_STAFF_EMAIL_LISTS);
    t += 10_001;
    assert.equal((await cache.get()).tas.length, 2);
  });
});
