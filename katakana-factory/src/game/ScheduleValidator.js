import { alignArrivalOffsets } from './Rhythm.js';
import { ADVANCED_MODE_NAME } from './BuildMode.js';
// Slot creation and safety validation share the same aligned calculation.
export function arrivalOffsets(order, config) {
  const offsets = [];
  const first = order.index === 0 ? 3250 : 1500;
  for (let offset = first; order.start + offset + config.timing.goodMs < order.end - 150; offset += config.belt.slotMs) offsets.push(offset);
  return alignArrivalOffsets(order, config, offsets);
}

export function validateSchedule(config, products = [], schedule = null) {
  const errors = [];
  const positive = [config.durationMs, config.orderMs, config.belt.speed, config.belt.slotMs, config.timing.perfectMs, config.timing.goodMs];
  if (positive.some(value => !Number.isFinite(value) || value <= 0)) errors.push('設定には0より大きい有限の数値を指定してください。');
  if (config.durationMs !== 60000) errors.push('プレイ時間は60秒です。');
  if (config.timing.perfectMs > config.timing.goodMs) errors.push('PERFECT判定幅はGOOD判定幅以下にしてください。');
  if (config.belt.slotMs < 100 || config.orderMs < 100 || config.orderMs > 60000) errors.push('注文時間・到達間隔の値が範囲外です。');
  if (errors.length) return { valid: false, errors };

  const expected = Array.from({ length: Math.ceil(config.durationMs / config.orderMs) }, (_, index) => ({ index, start: index * config.orderMs, end: Math.min((index + 1) * config.orderMs, config.durationMs) }));
  const gapPx = Math.max(150, config.product.opaqueSize * config.product.scale * Math.max(1, ...Object.values(config.product.overrides)) + 16);
  let totalProducts = 0;
  for (const order of expected) {
    const offsets = arrivalOffsets(order, config);
    totalProducts += offsets.length;
    if (offsets.length < 4) errors.push(`注文${order.index + 1}：正解3個と不正解1個以上を配置できません。`);
    if (2 * config.belt.slotMs / 1000 * config.belt.speed < gapPx) errors.push(`注文${order.index + 1}：同じレーンの商品が近すぎます。`);
  }

  if (schedule) {
    const ids = new Set(products.map(p => p.id)), labels = new Map(products.map(p => [p.id, p.label]));
    const orders = schedule.orders, items = schedule.items;
    if (orders.length !== expected.length) errors.push('注文数が現在の設定と一致しません。');
    const travel = (config.belt.gateX - config.belt.startX) / config.belt.speed * 1000;
    const itemIds = new Set();
    for (const expectedOrder of expected) {
      const order = orders[expectedOrder.index];
      if (!order || order.index !== expectedOrder.index || order.start !== expectedOrder.start || order.end !== expectedOrder.end) { errors.push('注文時間が現在の設定と一致しません。'); continue; }
      const goods = items.filter(i => i.orderIndex === order.index);
      if (order.laneOrders !== undefined) {
        const targets = order.laneOrders;
        if (!Array.isArray(targets) || targets.length !== 2 || targets.some(t => !t?.productId || !t.label || (ids.size && labels.get(t.productId) !== t.label)) ||
            targets[0].productId === targets[1].productId || order.productId !== targets[0].productId || order.label !== targets[0].label) {
          errors.push(ADVANCED_MODE_NAME + 'の上下の注文が不正です。'); continue;
        }
        for (const lane of [0, 1]) if (!goods.some(i => i.lane === lane && i.isTarget)) errors.push(ADVANCED_MODE_NAME + 'は上下それぞれに正解商品が必要です。');
      }
      if (goods.filter(i => i.isTarget).length !== 3 || !goods.some(i => !i.isTarget)) errors.push(`注文${order.index + 1}の商品構成が不正です。`);
      for (const item of goods) {
        if (!Number.isFinite(item.gateTime) || !Number.isFinite(item.spawnTime) || ![0, 1].includes(item.lane) || itemIds.has(item.id)) errors.push('商品時刻・レーン・IDが不正です。');
        itemIds.add(item.id);
        const target = order.laneOrders?.[item.lane] ?? order;
        if (ids.size && (!ids.has(item.productId) || !ids.has(target.productId))) errors.push('商品IDが正式語彙にありません。');
        if (Boolean(item.isTarget) !== (item.productId === target.productId)) errors.push('商品の正解情報が注文と一致しません。');
        if (!(item.gateTime - config.timing.goodMs > order.start && item.gateTime + config.timing.goodMs < order.end)) errors.push('注文の境界に判定可能時間がかかっています。');
        if (Math.abs(item.spawnTime - (item.gateTime - travel)) > .000001) errors.push('移動速度と出現時刻が一致しません。');
      }
    }
    if (itemIds.size !== items.length) errors.push('注文に属さない商品があります。');
    for (const lane of [0, 1]) {
      const goods = items.filter(i => i.lane === lane).sort((a, b) => a.gateTime - b.gateTime);
      for (let i = 1; i < goods.length; i++) if ((goods[i].gateTime - goods[i - 1].gateTime) / 1000 * config.belt.speed < gapPx) errors.push('同じレーンの商品が重なります。');
    }
  }
  return { valid: errors.length === 0, errors: [...new Set(errors)], orderCount: expected.length, totalProducts, targets: expected.length * 3 };
}

export function assertSchedule(config, products, schedule) {
  const result = validateSchedule(config, products, schedule);
  if (!result.valid) throw new Error(`この設定では商品を配置できません。${result.errors.join(' ')}`);
  return result;
}
