export function seedHash(seed) {
  let hash = 2166136261;
  for (const char of String(seed)) { hash ^= char.codePointAt(0); hash = Math.imul(hash, 16777619); }
  return hash >>> 0;
}

export function seededRandom(seed) {
  let state = seedHash(seed);
  return () => {
    state = (state + 0x6D2B79F5) | 0;
    let value = Math.imul(state ^ state >>> 15, state | 1);
    value ^= value + Math.imul(value ^ value >>> 7, value | 61);
    return ((value ^ value >>> 14) >>> 0) / 4294967296;
  };
}

export function arrivalSignature(schedule) {
  // Spawn times deliberately excluded: speed comparisons preserve arrival layout.
  const signature = { orders: schedule.orders, items: schedule.items.map(({ id, productId, lane, gateTime, orderIndex, isTarget }) => ({ id, productId, lane, gateTime, orderIndex, isTarget })) };
  return JSON.stringify(signature);
}

export function layoutId(schedule) {
  return seedHash(arrivalSignature(schedule)).toString(16).padStart(8, '0');
}
