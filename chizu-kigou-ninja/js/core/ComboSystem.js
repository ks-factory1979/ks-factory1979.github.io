(function () {
  "use strict";

  window.NinjaCore = window.NinjaCore || {};

  class ComboSystem {
    constructor(options) {
      this.timeout = options.comboTimeout;
      this.reset();
    }

    reset() {
      this.combo = 0;
      this.maxCombo = 0;
      this.lastCorrectAt = -Infinity;
      this.beginSwipe();
      this.oneStrokeCount = 0;
    }

    beginSwipe() {
      this.swipeHits = 0;
      this.swipeHadWrong = false;
      this.awardedHits = 0;
    }

    recordCorrect(now) {
      if (now - this.lastCorrectAt > this.timeout) this.combo = 0;
      this.combo += 1;
      this.maxCombo = Math.max(this.maxCombo, this.combo);
      this.lastCorrectAt = now;
      this.swipeHits += 1;

      if (this.combo === 10) return "awaken";
      if (this.combo === 5) return "good";
      if (this.combo === 3) return "spark";
      return null;
    }

    recordWrong() {
      this.combo = 0;
      this.swipeHadWrong = true;
    }

    _bonus(hits) {
      if (hits < 2) return 0;
      if (hits === 2) return 150;
      if (hits === 3) return 350;
      return 600 + (hits - 4) * 150;
    }

    // 同じ一閃の3枚目以降は従来の合計額までの差分だけを返す。
    settleSwipe() {
      const hits = this.swipeHits;
      const previousHits = this.awardedHits;
      if (this.swipeHadWrong || hits < 2 || hits <= previousHits) return { hits, bonus: 0, label: "" };
      this.awardedHits = hits;
      if (!previousHits) this.oneStrokeCount += 1;
      const label = hits === 2 ? "二連斬！" : hits === 3 ? "三連斬！" : "一閃コンボ！";
      return { hits, previousHits, bonus: this._bonus(hits) - this._bonus(previousHits), label };
    }

    finishSwipe() {
      const result = this.settleSwipe();
      this.beginSwipe();
      return result;
    }

    update(now) {
      if (this.combo > 0 && now - this.lastCorrectAt > this.timeout) {
        this.combo = 0;
        return true;
      }
      return false;
    }
  }

  window.NinjaCore.ComboSystem = ComboSystem;
})();
