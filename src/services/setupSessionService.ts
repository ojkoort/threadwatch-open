import crypto from "node:crypto";

export type SetupSessionPayload = {
  teamId: string;
  adminUserId: string | null;
  expiresAt: number;
};

const COOKIE_NAME = "threadwatch_setup";
const ONE_DAY_MS = 24 * 60 * 60 * 1000;

const toBase64Url = (value: string): string => Buffer.from(value, "utf8").toString("base64url");

const fromBase64Url = (value: string): string =>
  Buffer.from(value, "base64url").toString("utf8");

const sign = (payload: string, secret: string): string =>
  crypto.createHmac("sha256", secret).update(payload).digest("base64url");

export class SetupSessionService {
  constructor(private readonly secret: string, private readonly ttlMs = ONE_DAY_MS) {}

  get cookieName(): string {
    return COOKIE_NAME;
  }

  createCookieValue(teamId: string, adminUserId: string | null): string {
    const payload = JSON.stringify({
      teamId,
      adminUserId,
      expiresAt: Date.now() + this.ttlMs
    } satisfies SetupSessionPayload);
    const encodedPayload = toBase64Url(payload);
    return `${encodedPayload}.${sign(encodedPayload, this.secret)}`;
  }

  verifyCookieValue(rawValue: string | null | undefined): SetupSessionPayload | null {
    if (!rawValue) {
      return null;
    }

    const [encodedPayload, signature] = rawValue.split(".");
    if (!encodedPayload || !signature) {
      return null;
    }

    const expectedSignature = sign(encodedPayload, this.secret);
    if (signature.length !== expectedSignature.length) {
      return null;
    }
    if (!crypto.timingSafeEqual(Buffer.from(signature), Buffer.from(expectedSignature))) {
      return null;
    }

    try {
      const payload = JSON.parse(fromBase64Url(encodedPayload)) as Partial<SetupSessionPayload>;
      if (
        typeof payload.teamId !== "string" ||
        payload.teamId.trim().length === 0 ||
        typeof payload.expiresAt !== "number" ||
        payload.expiresAt <= Date.now()
      ) {
        return null;
      }

      return {
        teamId: payload.teamId,
        adminUserId:
          typeof payload.adminUserId === "string" && payload.adminUserId.trim().length > 0
            ? payload.adminUserId
            : null,
        expiresAt: payload.expiresAt
      };
    } catch {
      return null;
    }
  }
}
