import { GameSession } from './GameSession.js?v=1.3.1';
import { CONFIG, snapshotConfig } from '../config.js';
import { RHYTHM } from './Rhythm.js';

// Only the practice order and replenishing queue differ. Judging, coordinates,
// speed, input debounce and scoring use the production engine unchanged.
export class TutorialSession extends GameSession {
  constructor(products) {
    super(products, CONFIG, Math.random, { mode: 'tutorial' });
    this.config = snapshotConfig({ ...CONFIG, durationMs: Number.MAX_SAFE_INTEGER });
    this.target = products.find(p => p.label === 'バナナ') ?? products[0];
    this.others = products.filter(p => p.id !== this.target.id);
    if (!this.target || !this.others.length) throw new Error('練習には正式商品が2種類以上必要です。');
    this.orders.orders = [{ index: 0, productId: this.target.id, label: this.target.label, start: 0, end: Number.MAX_SAFE_INTEGER }];
    this.items = []; this.nextSlot = 0; this.successful = false; this.retryUntil = -Infinity;
    this.replenish(0);
  }
  replenish(time) {
    const C = this.config, travel = (C.belt.gateX - C.belt.startX) / C.belt.speed * 1000;
    this.items = this.items.filter(i => time < i.gateTime + (C.belt.endX - C.belt.gateX) / C.belt.speed * 1000 + C.timing.dropMs);
    // After a suspended tab, resume near the current clock, without building a
    // backlog. Every future opportunity remains on the original two-beat grid.
    this.nextSlot = Math.max(this.nextSlot, Math.ceil((time - 7500) / RHYTHM.arrivalMs));
    while (7500 + this.nextSlot * RHYTHM.arrivalMs < time + travel + 6000) {
      const id = this.nextSlot++, gateTime = 7500 + id * RHYTHM.arrivalMs, target = id % 3 === 0;
      this.items.push({ id, productId: target ? this.target.id : this.others[id % this.others.length].id,
        lane: id % 2, gateTime, spawnTime: gateTime - travel, orderIndex: 0, isTarget: target, judged: false });
    }
  }
  advance(time) {
    if (this.successful) return [];
    const events = super.advance(time); this.replenish(time); return events;
  }
  scan(lane, time) {
    if (this.successful) return [this.ignoreInput(lane, time, 'ended')];
    const events = super.scan(lane, time);
    if (events.some(e => e.kind === 'success')) this.successful = true;
    return events;
  }
  instruction(time) {
    if (time < this.retryUntil) return { step: 'もういちど', message: 'もういっかい やってみよう！' };
    if (time < 2400) return { step: '1 / 3', message: 'おだいを よもう！' };
    // Cue both gates equally; never identify which illustration is correct.
    if (this.items.some(i => !i.judged && Math.abs(i.gateTime - time) < 1900))
      return { step: '3 / 3', message: 'ゲートに きたら タップ！' };
    return { step: '2 / 3', message: 'おなじ しょうひんを みつけよう！' };
  }
}
