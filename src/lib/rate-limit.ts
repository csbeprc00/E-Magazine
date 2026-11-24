/**
 * Small in-memory sliding-window counter, used for per-IP limits (login attempts, sign-ups).
 * Per-account login lockout is stored in the database instead, so it survives restarts.
 * The table is capped so a flood of different addresses cannot use up the server's memory.
 */
export class RateLimiter {
  private hits = new Map<string, number[]>();

  constructor(
    private readonly limit: number,
    private readonly windowMs: number,
    private readonly maxKeys = 10_000,
  ) {}

  /** Records a hit. Returns false when the key is over its limit (the hit is still not counted). */
  hit(key: string, now = Date.now()): boolean {
    const recent = this.recent(key, now);
    if (recent.length >= this.limit) return false;
    recent.push(now);
    this.hits.delete(key); // re-insert so the Map stays ordered oldest-first
    this.hits.set(key, recent);
    this.prune(now);
    return true;
  }

  /** True when the key has reached its limit (without recording anything). */
  blocked(key: string, now = Date.now()): boolean {
    return this.recent(key, now).length >= this.limit;
  }

  reset(key: string) {
    this.hits.delete(key);
  }

  get size() {
    return this.hits.size;
  }

  private recent(key: string, now: number) {
    return (this.hits.get(key) || []).filter((t) => now - t < this.windowMs);
  }

  /** Drops the least recently used keys once the table is full (the Map is kept oldest-first). */
  private prune(_now: number) {
    if (this.hits.size <= this.maxKeys) return;
    for (const key of this.hits.keys()) {
      if (this.hits.size <= Math.floor(this.maxKeys * 0.9)) break;
      this.hits.delete(key);
    }
  }
}
