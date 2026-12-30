// performance.now is monotonic. Rendering, input and all gameplay share this clock.
export class GameClock {
  constructor(source = () => performance.now()) { this.source = source; this.reset(); }
  reset() { this.origin = this.source(); this.pausedAt = null; this.excluded = 0; }
  now() { return (this.pausedAt ?? this.source()) - this.origin - this.excluded; }
  pause() { if (this.pausedAt === null) this.pausedAt = this.source(); }
  resume() {
    if (this.pausedAt !== null) { this.excluded += this.source() - this.pausedAt; this.pausedAt = null; }
  }
  get paused() { return this.pausedAt !== null; }
}
