import crypto from "node:crypto";

type StoredState = {
  expiresAt: number;
};

export class OauthStateService {
  private readonly ttlMs: number;
  private readonly states = new Map<string, StoredState>();

  constructor(ttlMs = 10 * 60 * 1000) {
    this.ttlMs = ttlMs;
  }

  createState(): string {
    this.evictExpired();
    const state = crypto.randomBytes(24).toString("base64url");
    this.states.set(state, { expiresAt: Date.now() + this.ttlMs });
    return state;
  }

  validateAndConsume(state: string): boolean {
    this.evictExpired();
    const found = this.states.get(state);
    if (!found) return false;
    this.states.delete(state);
    return found.expiresAt > Date.now();
  }

  private evictExpired(): void {
    const now = Date.now();
    for (const [state, meta] of this.states) {
      if (meta.expiresAt <= now) {
        this.states.delete(state);
      }
    }
  }
}
