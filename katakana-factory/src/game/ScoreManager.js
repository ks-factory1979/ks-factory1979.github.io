export class ScoreManager {
  constructor(config) {
    this.config = config;
    this.money = 0; this.combo = 0; this.maxCombo = 0; this.perfect = 0; this.good = 0;
    this.perfectStreak = 0; this.maxPerfectStreak = 0; this.missed = 0; this.failures = 0;
    this.feverUntil = -Infinity; this.feverStarts = 0;
  }
  multiplier() { return this.config.comboTiers.filter(t => this.combo >= t.from).at(-1).multiplier; }
  isFever(time) { return time < this.feverUntil; }
  success(grade, time) {
    this[grade]++; this.combo++; this.maxCombo = Math.max(this.combo, this.maxCombo);
    this.perfectStreak = grade === 'perfect' ? this.perfectStreak + 1 : 0;
    this.maxPerfectStreak = Math.max(this.perfectStreak, this.maxPerfectStreak);
    let feverStarted = false;
    if (this.combo % this.config.fever.every === 0) {
      // One multiplier, one expiry. A new milestone renews five seconds, never stacks.
      this.feverUntil = Math.max(this.feverUntil, time + this.config.fever.durationMs);
      this.feverStarts++; feverStarted = true;
    }
    const earned = Math.round(this.config.reward[grade] * this.multiplier() * (this.isFever(time) ? this.config.fever.multiplier : 1));
    this.money += earned;
    return { earned, feverStarted };
  }
  failure(missed = false) {
    this.combo = 0; this.perfectStreak = 0;
    if (missed) this.missed++; else this.failures++;
  }
  summary() { return { money: this.money, perfect: this.perfect, good: this.good, maxCombo: this.maxCombo,
    maxPerfectStreak: this.maxPerfectStreak, delivered: this.perfect + this.good, missed: this.missed, failures: this.failures }; }
}
