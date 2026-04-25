import test from "node:test";
import assert from "node:assert/strict";
import {
  getWorkspaceScopeStatus,
  mergeSlackScopes,
  parseSlackScopes,
  THREADWATCH_REQUIRED_BOT_SCOPES
} from "./slackScopeService.js";

test("parseSlackScopes normalizes comma-separated scope strings", () => {
  assert.deepEqual(parseSlackScopes("users:read, chat:write,users:read"), [
    "chat:write",
    "users:read",
    "users:read"
  ]);
});

test("mergeSlackScopes adds required scopes without duplicates", () => {
  const merged = mergeSlackScopes(["chat:write", "users:read"], THREADWATCH_REQUIRED_BOT_SCOPES);

  assert.ok(merged.includes("chat:write"));
  assert.ok(merged.includes("users:read.email"));
  assert.equal(merged.filter((scope) => scope === "chat:write").length, 1);
});

test("getWorkspaceScopeStatus reports missing recommended scopes", () => {
  const status = getWorkspaceScopeStatus("chat:write,users:read", [
    "chat:write",
    "users:read",
    "channels:read"
  ]);

  assert.deepEqual(status.missingScopes, ["channels:read"]);
  assert.equal(status.hasUserMetadataScopes, true);
  assert.equal(status.hasChannelMetadataScopes, false);
});
