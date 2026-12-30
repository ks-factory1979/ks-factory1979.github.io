import { CONFIG as DEFAULT_CONFIG, productDisplaySize } from '../config.js';

import { FactoryBackground } from '../visuals/FactoryBackground.js';
import { ConveyorView } from '../visuals/ConveyorView.js';
import { ScanGateView } from '../visuals/ScanGateView.js';
import { rhythmState } from './Rhythm.js';

// Phaser owns rendering only; no physics or sprite coordinates participate in judging.
export class BeltManager {
  constructor(scene, { tutorial = false, title = false, config = DEFAULT_CONFIG } = {}) {
    this.config = config;
    const C = this.config;
    this.scene = scene; this.sprites = new Map(); this.feedback = [null, null];
    this.tutorial = tutorial; this.title = title;
    this.background = new FactoryBackground(scene);
    this.conveyor = new ConveyorView(scene, C);
    this.gateView = new ScanGateView(scene, C);
  }
  notify(event) {
    if (event.kind === 'ignored') return;
    this.feedback[event.lane] = event;
  }
  draw(items, now, fever = false) {
    const C = this.config;
    this.conveyor.draw(now);
    const active = new Set();
    for (const item of items) {
      const x = C.belt.gateX + (now - item.gateTime) * C.belt.speed / 1000;
      const success = ['perfect', 'good'].includes(item.outcome);
      const dropping = success && now - item.judgedAt < C.timing.dropMs;
      if (now < item.spawnTime || x < -90 || x > C.belt.endX || (success && !dropping)) continue;
      active.add(item.id);
      let sprite = this.sprites.get(item.id);
      if (!sprite) {
        const size = productDisplaySize(item.productId, this.scene.app.sizes[item.productId].bounds, C);
        sprite = this.scene.add.image(x, C.belt.laneY[item.lane], item.productId).setDisplaySize(size, size).setDepth(2);
        this.sprites.set(item.id, sprite);
      }
      sprite.setAlpha(1).setAngle(0).setPosition(x, C.belt.laneY[item.lane]);
      if (dropping) {
        const progress = Math.max(0, (now - item.judgedAt) / C.timing.dropMs);
        sprite.setPosition(C.belt.gateX, C.belt.laneY[item.lane] + 95 * progress * progress).setAlpha(1 - progress).setAngle(8 * progress);
      }
    }
    for (const [id, sprite] of this.sprites) if (!active.has(id)) { sprite.destroy(); this.sprites.delete(id); }
    this.gateView.draw(now, fever, this.feedback, this.title ? null : rhythmState(now));
  }
  destroy() { this.sprites.clear(); }
}
