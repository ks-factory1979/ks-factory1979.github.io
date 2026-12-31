import { shuffle } from './OrderManager.js?v=1.3.1';
import { arrivalOffsets } from './ScheduleValidator.js';

export class SpawnManager {
  constructor(products, orders, config, random = Math.random, rotation = null) {
    this.items = [];
    const travel = (config.belt.gateX - config.belt.startX) / config.belt.speed * 1000;
    let serial = 0;
    for (const order of orders) {
      // Arrival slots stay safely inside their own order, including its GOOD window.
      const offsets = arrivalOffsets(order, config);
      if (!offsets.length) throw new Error('注文時間が短すぎます。納品できる時間を確保してください。');
      const targets = new Set(shuffle(offsets.map((_, i) => i), random).slice(0, Math.min(3, offsets.length)));
      const parity = Math.floor(random() * 2);
      const others = products.filter(p => p.id !== order.productId);
      offsets.forEach((offset, index) => {
        const isTarget = targets.has(index);
        const productId = isTarget ? order.productId : rotation ? rotation.pickDistractor([order.productId]) : others[Math.floor(random() * others.length)].id;
        const gateTime = order.start + offset;
        this.items.push({ id: serial++, productId, lane: (index + parity) % 2,
          spawnTime: gateTime - travel, gateTime, orderIndex: order.index, isTarget, judged: false });
      });
    }
    this.items.sort((a, b) => a.gateTime - b.gateTime);
  }
}
