import { OrderManager } from './OrderManager.js?v=1.3.1';
import { AdvancedOrderManager, AdvancedSpawnManager } from './AdvancedMode.js?v=1.3.1';
import { SpawnManager } from './SpawnManager.js?v=1.3.1';
import { ScanJudge } from './ScanJudge.js';
import { ScoreManager } from './ScoreManager.js';
import { CONFIG, snapshotConfig } from '../config.js';
import { assertSchedule } from './ScheduleValidator.js';
import { PlayAnalytics } from './PlayAnalytics.js';
import { ProductRotation } from './ProductRotation.js?v=1.3.1';
import { layoutId } from './SeededRandom.js';

export class GameSession {
  constructor(products, config, random = Math.random, options = {}) {
    assertSchedule(config);
    this.config = snapshotConfig(config);
    this.gameMode = options.gameMode === 'advanced' ? 'advanced' : 'normal';
    const advanced = this.gameMode === 'advanced';
    if (options.schedule && options.schedule.orders.some(order => Boolean(order.laneOrders) !== advanced)) throw new Error('注文のモードが一致しません。');
    const Orders = advanced ? AdvancedOrderManager : OrderManager;
    const Spawn = advanced ? AdvancedSpawnManager : SpawnManager;
    this.orders = new Orders(products, this.config, random, options.schedule?.orders, options.productRotation);
    this.items = options.schedule ? options.schedule.items.map(item => ({ ...item, judged: false })) : new Spawn(products, this.orders.orders, this.config, random, options.productRotation).items;
    assertSchedule(this.config, products, { orders: this.orders.orders, items: this.items });
    this.mode = options.mode ?? (options.seed != null || options.schedule ? 'development' : 'normal');
    this.seed = options.seed ?? null; this.clockManipulated = false;
    this.recordEligible = this.mode === 'normal' && this.seed === null && !options.schedule && JSON.stringify(this.config) === JSON.stringify(CONFIG);
    this.comparison = options.comparison ?? { status: 'new', label: '新しい配置', changes: [] };
    this.analytics = options.analytics ? new PlayAnalytics() : null;
    this.eventSerial = 0; this.runId=globalThis.crypto?.randomUUID?.()??(Date.now()+"-"+Math.random().toString(36).slice(2));this.attempted=false;this.realElapsed=0;
    this.layoutId = this.analytics ? layoutId(this.exportSchedule()) : null;
    this.judge = new ScanJudge(this.config, { analytics: Boolean(this.analytics) });
    this.score = new ScoreManager(this.config); this.ended = false;
  }
  advance(time) {
    if (this.ended) return [];
    const events = [];
    const cutoff = Math.min(time, this.config.durationMs);
    for (const item of this.items) {
      if (!item.judged && cutoff > item.gateTime + this.config.timing.goodMs) {
        item.judged = true; item.outcome = 'passed';
        if (item.isTarget) {
          this.score.failure(true);
          const event = { kind: 'failure', reason: 'missed', lane: item.lane, item, time: item.gateTime + this.config.timing.goodMs };
          this.recordEvent(event); events.push(event);
        }
      }
    }
    if (time >= this.config.durationMs) this.ended = true;
    return events;
  }
  scan(lane, time) {
    const events = this.advance(time);
    if (this.ended) return [...events, this.ignoreInput(lane, time, 'ended')];
    const result = this.judge.scan(this.items, lane, time, this.orders.at(time));
    if (result.kind==='success'||result.kind==='failure')this.attempted=true;
    if (result.kind === 'success') Object.assign(result, this.score.success(result.grade, time));
    else if (result.kind === 'failure') this.score.failure();
    this.recordEvent(result);
    return [...events, result];
  }
  recordEvent(event) {
    if (this.analytics) {
      event.eventId = ++this.eventSerial;
      event.orderIndex ??= event.item?.orderIndex ?? this.orders.at(event.time)?.index ?? null;
      this.analytics.record(event);
    }
    return event;
  }
  ignoreInput(lane, time, ignoredReason) { return this.recordEvent({ kind: 'ignored', lane, time, ignoredReason }); }
  markClockManipulated() { this.clockManipulated = true; this.recordEligible = false; if (this.mode === 'normal') this.mode = 'development'; }
  recordContext() { return { sessionMode: this.mode, recordEligible: this.recordEligible, clockManipulated: this.clockManipulated, seed: this.seed, ...(this.gameMode === 'advanced' ? { gameMode: 'advanced' } : {}) }; }
  exportSchedule() {
    return { orders: this.orders.orders.map(order => ({ ...order, ...(order.laneOrders ? { laneOrders: order.laneOrders.map(target => ({ ...target })) } : {}) })),
      items: this.items.map(({ id, productId, lane, spawnTime, gateTime, orderIndex, isTarget }) => ({ id, productId, lane, spawnTime, gateTime, orderIndex, isTarget })) };
  }
}

// Only public shifts draw from the browser's rotation; tutorial, seeded tests
// and explicit development replays retain their original independent schedule.
export function createPublicSession(app, gameMode = 'normal', random = Math.random) {
  app.productRotation ??= new ProductRotation(app.products);
  const productRotation = app.productRotation.prepare(random);
  const session = new GameSession(app.products, CONFIG, random, { gameMode, productRotation });
  productRotation.commit(); // Save only after the complete schedule passes validation.
  return session;
}
