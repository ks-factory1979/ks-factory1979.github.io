import { shuffle } from './OrderManager.js?v=1.3.1';

// Separate from records and staff-room data. Never change money, rank or saves.
export const PRODUCT_ROTATION_KEY = 'katakana-factory-product-rotation-v1';
const empty = () => ({ order: [], distractor: [], lastOrder: [], lastDistractor: [] });
export class ProductRotation {
  constructor(products, backend = () => globalThis.localStorage) {
    this.products = new Map(products.map(p => [p.id, p]));
    this.ids = [...this.products.keys()];
    this.backend = backend;
    this.memory = empty();
    this.volatile = false;
  }
  read() {
    let raw = this.memory;
    if (!this.volatile) {
      try { raw = JSON.parse(this.backend().getItem(PRODUCT_ROTATION_KEY) || 'null') ?? this.memory; }
      catch { /* Invalid or inaccessible storage: use a fresh in-memory deck. */ }
    }
    return Object.fromEntries(Object.keys(empty()).map(k => [k,
      [...new Set(Array.isArray(raw?.[k]) ? raw[k].filter(id => this.products.has(id)) : [])]]));
  }
  prepare(random = Math.random) {
    const state = this.read();
    const usedOrder = new Set(), usedDistractor = new Set();
    const readNext = (pool, blocked, recent) => {
      let index = pool.findIndex(id => !blocked.has(id));
      if (index < 0) {
        // Preserve temporarily blocked leftovers. Shuffle a fresh cycle only
        // when we cannot use any remaining card, putting last shift's cards last.
        const queued = new Set(pool);
        const incoming = shuffle(this.ids.filter(id => !queued.has(id)), random);
        const last = new Set([...recent, ...blocked]);
        pool.push(...incoming.filter(id => !last.has(id)), ...incoming.filter(id => last.has(id)));
        index = pool.findIndex(id => !blocked.has(id));
      }
      return index < 0 ? null : pool.splice(index, 1)[0];
    };
    return {
      drawOrders: count => {
        const chosen = [];
        for (let i = 0; i < count; ++i) {
          const id = readNext(state.order, usedOrder, state.lastOrder);
          if (id === null) throw new Error('注文の商品数が足りません。');
          usedOrder.add(id);
          chosen.push(this.products.get(id));
        }
        return chosen;
      },
      pickDistractor: excluded => {
        const avoid = new Set([...excluded, ...usedOrder, ...usedDistractor]);
        let id = readNext(state.distractor, avoid, state.lastDistractor);
        // Only relevant to tiny test/custom catalogs, never the official 240.
        if (id === null) id = readNext(state.distractor, new Set(excluded), state.lastDistractor);
        if (id === null) throw new Error('まちがい商品の候補がありません。');
        usedDistractor.add(id);
        return id;
      },
      commit: () => {
        state.lastOrder = [...usedOrder]; state.lastDistractor = [...usedDistractor];
        this.memory = state;
        try { this.backend().setItem(PRODUCT_ROTATION_KEY, JSON.stringify(state)); }
        catch { this.volatile = true; }
      },
    };
  }
}
