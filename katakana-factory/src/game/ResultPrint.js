export const PRINT_DURATION = 1400;
export function receiptData(summary) {
  // v0.5.1 has no rank field or algorithm. Do not manufacture a grade.
  return Object.freeze({ delivered: summary.delivered, perfect: summary.perfect,
    good: summary.good, maxCombo: summary.maxCombo, rank: null,
    comment: summary.maxCombo >= 3 ? 'れんぞくのうひん すごい！'
      : summary.perfect > 0 && summary.perfect >= summary.good ? 'タイミング ばっちり！'
      : summary.delivered > 0 ? 'いいおしごと できたね！' : '60びょう おつかれさま！' });
}
export class ResultPrint {
  constructor(reduced = false) { this.elapsed = reduced ? PRINT_DURATION : 0; this.disposed = false; }
  advance(delta) { if (!this.disposed) this.elapsed = Math.min(PRINT_DURATION, this.elapsed + Math.max(0, delta)); return this.state(); }
  skip() { if (!this.disposed) this.elapsed = PRINT_DURATION; return this.state(); }
  dispose() { this.disposed = true; }
  state() {
    return { ready: this.elapsed >= PRINT_DURATION,
      paper: Math.max(0, Math.min(1, (this.elapsed - 300) / 800)),
      stamp: this.elapsed >= 1100, stampProgress: Math.max(0, Math.min(1, (this.elapsed - 1100) / 300)) };
  }
}
