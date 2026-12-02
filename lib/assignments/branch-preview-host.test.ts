import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { isAnyVercelBranchPreviewHost } from "./urls.ts";

describe("Vercel branch preview host (any branch name)", () => {
  it("accepts ch*, a*, and other branch previews", () => {
    for (const host of [
      "webdev-client-git-ch6-jane.vercel.app",
      "webdev-client-git-a6-jane.vercel.app",
      "webdev-client-git-main-jane.vercel.app",
      `${"n".repeat(63 - "-git-a2".length)}-git-a2.vercel.app`,
    ]) {
      assert.equal(isAnyVercelBranchPreviewHost(host), true, host);
    }
  });
  it("rejects production and non-Vercel hosts", () => {
    assert.equal(isAnyVercelBranchPreviewHost("webdev-client.vercel.app"), false);
    assert.equal(isAnyVercelBranchPreviewHost("webdev-client-git-ch6-jane.example.com"), false);
  });
});
