export const CONFIG = {
  width: 1280, height: 720,
  durationMs: 60000, orderMs: 6000, countdownMs: 3000,
  belt: { speed: 220, gateX: 1024, startX: -100, endX: 1370, laneY: [350, 545], slotMs: 750 },
  timing: { perfectMs: 90, goodMs: 220, debounceMs: 110, feedbackMs: 750, dropMs: 200 },
  reward: { perfect: 30, good: 20 },
  comboTiers: [{ from: 0, multiplier: 1 }, { from: 3, multiplier: 1.1 }, { from: 6, multiplier: 1.2 }, { from: 9, multiplier: 1.3 }],
  fever: { every: 10, durationMs: 5000, multiplier: 1.5 },
  product: { opaqueSize: 122, scale: 1, overrides: { kf028: 1.04, kf023: 1.04, kf026: 1.02, kf027: 1.03 } },
  audio: { volume: 0.14, bpm: 120 },
};

export const COLORS = {
  cream: 0xf4efdf, paper: 0xfffbef, ink: 0x253f39, muted: 0x81928a,
  teal: 0x327c68, mint: 0xc5e1b9, yellow: 0xf1bd55, rust: 0xc66e4b,
};

export function productDisplaySize(productId, bounds, config = CONFIG) {
  const span = Math.max(bounds[2] - bounds[0], bounds[3] - bounds[1]);
  return config.product.opaqueSize * 512 / span * config.product.scale * (config.product.overrides[productId] ?? 1);
}

export function snapshotConfig(config = CONFIG) {
  const freeze = value => {
    if (value && typeof value === 'object') { Object.values(value).forEach(freeze); Object.freeze(value); }
    return value;
  };
  return freeze(JSON.parse(JSON.stringify(config)));
}
