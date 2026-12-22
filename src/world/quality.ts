const WINDOW = 90;
const SLOW = 1 / 42;
const FLOOR = 0.8;

/**
 * Trades resolution for speed on devices that need it, and only if it helps. A
 * phone in low power mode is capped at 30fps whatever is drawn, so if a step
 * down makes no difference the sharpness comes straight back. If things got
 * slower, the scene got heavier, and it keeps stepping down.
 */
export class Quality {
  private n = 0;
  private sum = 0;
  private slow = 0;
  /** What the last step down is being judged against. */
  private before: { mean: number; dpr: number } | null = null;
  private settled = false;

  constructor(public dpr: number) {}

  /** Give it every frame time. Returns true when `dpr` has changed. */
  watch(dt: number) {
    // Long gaps are the tab being hidden, not the scene being heavy.
    if (this.settled || dt > 0.2) return false;
    this.n++;
    this.sum += dt;
    if (dt > SLOW) this.slow++;
    if (this.n < WINDOW) return false;

    const mean = this.sum / this.n;
    const struggling = this.slow > WINDOW / 2;
    this.n = this.sum = this.slow = 0;
    if (this.before && struggling && Math.abs(mean / this.before.mean - 1) < 0.08) {
      this.settled = true;
      this.dpr = this.before.dpr;
      return true;
    }
    this.before = null;
    if (!struggling || this.dpr <= FLOOR) return false;
    this.before = { mean, dpr: this.dpr };
    this.dpr = Math.max(this.dpr * 0.8, FLOOR);
    return true;
  }
}
