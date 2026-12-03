import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { isWakingReply, withWakeRetry } from "./deploy-retry";

const retry = { retries: 2, backoffMs: [1, 1], sleep: async () => {} };
type Reply = { status?: number; net?: boolean };
const read = (r: Reply) => ({ status: r.status, networkError: r.net });

async function run(method: string, replies: Reply[]) {
  let calls = 0;
  const out = await withWakeRetry(method, async () => replies[Math.min(calls++, replies.length - 1)], read, retry);
  return { out, calls };
}

describe("deploy retry", () => {
  it("asks again after a 503 while the server wakes, then returns the real answer", async () => {
    const { out, calls } = await run("GET", [{ status: 503 }, { status: 502 }, { status: 200 }]);
    assert.equal(out.status, 200);
    assert.equal(calls, 3);
  });

  it("retries a GET timeout but never a POST timeout", async () => {
    assert.equal((await run("GET", [{ net: true }, { status: 200 }])).calls, 2);
    assert.equal((await run("POST", [{ net: true }, { status: 200 }])).calls, 1);
  });

  it("retries a POST only on 502/503/504", async () => {
    assert.equal((await run("POST", [{ status: 503 }, { status: 200 }])).calls, 2);
    assert.equal((await run("POST", [{ status: 500 }, { status: 200 }])).calls, 1);
  });

  it("returns real answers (404, 400, 500) without retrying", async () => {
    for (const status of [200, 400, 404, 500]) assert.equal((await run("GET", [{ status }, { status: 200 }])).calls, 1, String(status));
  });

  it("gives up after the retries and returns the last reply", async () => {
    const { out, calls } = await run("GET", [{ status: 503 }]);
    assert.equal(out.status, 503);
    assert.equal(calls, 3);
  });

  it("classifies waking replies", () => {
    assert.equal(isWakingReply({ status: 504 }, "PUT"), true);
    assert.equal(isWakingReply({ networkError: true }, "DELETE"), false);
    assert.equal(isWakingReply({ networkError: true }, "get"), true);
  });
});
