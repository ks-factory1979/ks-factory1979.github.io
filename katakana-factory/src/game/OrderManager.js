export function shuffle(values, random = Math.random) {
  const a = [...values];
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}

export class OrderManager {
  constructor(products, config, random = Math.random, retainedOrders = null, rotation = null) {
    if (retainedOrders) { this.orders = retainedOrders.map(order => ({ ...order })); return; }
    const count = Math.ceil(config.durationMs / config.orderMs);
    const deck = rotation ? rotation.drawOrders(count) : shuffle(products, random);
    this.orders = Array.from({ length: count }, (_, index) => ({
      index, productId: deck[index % deck.length].id, label: deck[index % deck.length].label,
      start: index * config.orderMs, end: Math.min((index + 1) * config.orderMs, config.durationMs),
    }));
  }
  at(time) { return this.orders.find(o => time >= o.start && time < o.end) ?? null; }
}
