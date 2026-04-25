import test from "node:test";
import assert from "node:assert/strict";
import { isLikelyQuestion } from "./questionDetectionService.js";

test("detects question by question mark", () => {
  assert.equal(isLikelyQuestion("Can anyone help me with this?"), true);
});

test("detects question by starter phrase", () => {
  assert.equal(isLikelyQuestion("How do I deploy this service"), true);
  assert.equal(isLikelyQuestion("what is the rollout plan"), true);
  assert.equal(isLikelyQuestion("Anyone available to review this"), true);
  assert.equal(isLikelyQuestion("can someone check this thread"), true);
});

test("ignores non-question statements", () => {
  assert.equal(isLikelyQuestion("Deployment completed successfully."), false);
  assert.equal(isLikelyQuestion("Please review the release notes"), false);
  assert.equal(isLikelyQuestion(""), false);
  assert.equal(isLikelyQuestion("   "), false);
});
