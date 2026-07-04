/** Debounce, dedupe & caps (spec §5 Stage 3, §10).
 *  In-memory for the MVP; swap for SQLite-backed state when it grows. */

export class RateLimiter {
  private postedMessageIds = new Set<string>();
  private lastPostPerUser = new Map<string, number>();
  private postTimes: number[] = [];

  constructor(
    private maxPerHour: number,
    private perUserCooldownSeconds: number,
  ) {}

  /** Returns a reason string if blocked, or null if allowed. */
  check(messageId: string, userId: string, now = Date.now()): string | null {
    if (this.postedMessageIds.has(messageId)) return "already-memed";

    const last = this.lastPostPerUser.get(userId);
    if (last && now - last < this.perUserCooldownSeconds * 1000) return "user-cooldown";

    this.postTimes = this.postTimes.filter((t) => now - t < 3_600_000);
    if (this.postTimes.length >= this.maxPerHour) return "hourly-cap";

    return null;
  }

  /** Record a successful post so the caps above stay accurate. */
  record(messageId: string, userId: string, now = Date.now()): void {
    this.postedMessageIds.add(messageId);
    this.lastPostPerUser.set(userId, now);
    this.postTimes.push(now);
  }
}
