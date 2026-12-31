import { OrderManager, shuffle } from './OrderManager.js?v=1.3.1';
import { arrivalOffsets } from './ScheduleValidator.js';
import { ADVANCED_MODE_NAME } from './BuildMode.js';

// Orders remain a shared six-second window; laneOrders adds separate requests.
// The optional public rotation also applies to both advanced lanes.
export class AdvancedOrderManager extends OrderManager {
  constructor(products, config, random = Math.random, retainedOrders = null, rotation = null) {
    super(products, config, random, []);
    if (retainedOrders) {
      this.orders = retainedOrders.map(order => ({ ...order, laneOrders: order.laneOrders?.map(target => ({ ...target })) }));
      return;
    }
    if (new Set(products.map(p => p.id)).size < 2) throw new Error(ADVANCED_MODE_NAME + 'には商品が2種類以上必要です。');
    const count = Math.ceil(config.durationMs / config.orderMs);
    const deck = rotation ? rotation.drawOrders(count * 2) : shuffle(products, random);
    this.orders = Array.from({ length: count }, (_, index) => {
      const upper = deck[(index * 2) % deck.length], lower = deck[(index * 2 + 1) % deck.length];
      const laneOrders = [upper, lower].map(({ id, label }) => ({ productId: id, label }));
      return { index, productId: upper.id, label: upper.label,
        start: index * config.orderMs, end: Math.min((index + 1) * config.orderMs, config.durationMs), laneOrders };
    });
  }
}

export class AdvancedSpawnManager {
  constructor(products, orders, config, random = Math.random, rotation = null) {
    this.items = [];
    const travel = (config.belt.gateX - config.belt.startX) / config.belt.speed * 1000;
    const extraLane = Math.floor(random() * 2);
    let serial = 0;
    for (const order of orders) {
      const offsets = arrivalOffsets(order, config);
      if (offsets.length < 4) throw new Error(ADVANCED_MODE_NAME + 'の納品時間を確保してください。');
      const parity = Math.floor(random() * 2), lanes = offsets.map((_, i) => (i + parity) % 2);
      // Exactly 3 correct goods: at least one in EACH lane. Alternate the extra
      // correct good, so the standard 10 orders contain 15 targets in each lane.
      const targets = new Set();
      for (const lane of [0, 1]) {
        const indices = lanes.map((value, i) => value === lane ? i : -1).filter(i => i >= 0);
        const count = lane === (order.index + extraLane) % 2 ? 2 : 1;
        for (const i of shuffle(indices, random).slice(0, count)) targets.add(i);
      }
      const traps = offsets.map((_, i) => i).filter(i => !targets.has(i));
      // Always include a product ordered by the opposite lane. Merely spotting
      // either word's picture is not enough; the player must read the right lane.
      const crossLaneTrap = traps[Math.floor(random() * traps.length)];
      offsets.forEach((offset, index) => {
        const lane = lanes[index], isTarget = targets.has(index);
        const requested = order.laneOrders[lane], opposite = order.laneOrders[1 - lane];
        const others = products.filter(p => p.id !== requested.productId);
        const productId = isTarget ? requested.productId : index === crossLaneTrap ? opposite.productId :
          rotation ? rotation.pickDistractor([requested.productId, opposite.productId]) : others[Math.floor(random() * others.length)].id;
        const gateTime = order.start + offset;
        this.items.push({ id: serial++, productId, lane, spawnTime: gateTime - travel, gateTime,
          orderIndex: order.index, isTarget, judged: false });
      });
    }
    this.items.sort((a, b) => a.gateTime - b.gateTime);
  }
}
