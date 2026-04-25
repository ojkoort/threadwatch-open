import test from "node:test";
import assert from "node:assert/strict";
import { SetupSessionService } from "./setupSessionService.js";

test("setup session round-trips valid payloads", () => {
  const service = new SetupSessionService("test-secret", 60_000);
  const cookieValue = service.createCookieValue("T1", "U_ADMIN");
  const payload = service.verifyCookieValue(cookieValue);

  assert.ok(payload);
  assert.equal(payload?.teamId, "T1");
  assert.equal(payload?.adminUserId, "U_ADMIN");
  assert.ok(typeof payload?.expiresAt === "number");
});

test("setup session rejects tampered cookies", () => {
  const service = new SetupSessionService("test-secret", 60_000);
  const cookieValue = service.createCookieValue("T1", "U_ADMIN");
  const tampered = `${cookieValue}oops`;

  assert.equal(service.verifyCookieValue(tampered), null);
});

test("setup session rejects expired cookies", () => {
  const service = new SetupSessionService("test-secret", -1);
  const cookieValue = service.createCookieValue("T1", "U_ADMIN");

  assert.equal(service.verifyCookieValue(cookieValue), null);
});
