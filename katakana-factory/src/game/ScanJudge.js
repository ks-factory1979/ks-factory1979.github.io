export function timingGrade(deltaMs, timing) {
  const distance = Math.abs(deltaMs);
  if (distance <= timing.perfectMs) return 'perfect';
  if (distance <= timing.goodMs) return 'good';
  return 'miss';
}

export class ScanJudge {
  constructor(config, { analytics = false } = {}) { this.config = config; this.analytics = analytics; this.lastInput = [-Infinity, -Infinity]; }
  scan(items, lane, time, order) {
    if (!order || ![0, 1].includes(lane)) return { kind: 'ignored', time, lane, ignoredReason: 'outsidePlay' };
    if (time - this.lastInput[lane] < this.config.timing.debounceMs) return { kind: 'ignored', time, lane, ignoredReason: 'debounce' };
    this.lastInput[lane] = time;
    const near = items.filter(i => i.lane === lane && !i.judged && time >= i.spawnTime)
      .sort((a, b) => Math.abs(a.gateTime - time) - Math.abs(b.gateTime - time))[0];
    if (!near || timingGrade(time - near.gateTime, this.config.timing) === 'miss') {
      const result = { kind: 'failure', reason: 'timing', time, lane };
      if (this.analytics) {
        // Gate vicinity is defined in game time, using the fixed gate width and
        // maximum visible product width. Passed items can explain a late tap;
        // delivered/wrong items cannot become a second scoring candidate.
        const width = this.config.product.opaqueSize * this.config.product.scale * Math.max(1, ...Object.values(this.config.product.overrides));
        const vicinityMs = Math.max(this.config.timing.goodMs, (65 + width / 2) / this.config.belt.speed * 1000);
        const candidate = items.filter(i => i.lane === lane && time >= i.spawnTime && (!i.judged || i.outcome === 'passed') && Math.abs(time - i.gateTime) <= vicinityMs)
          .sort((a, b) => Math.abs(a.gateTime - time) - Math.abs(b.gateTime - time))[0];
        Object.assign(result, { analysisReason: candidate ? 'timingMiss' : 'empty', orderIndex: order.index,
          candidateId: candidate?.id ?? null, productId: candidate?.productId ?? null, deltaMs: candidate ? time - candidate.gateTime : null });
      }
      return result;
    }
    near.judged = true;
    near.judgedAt = time;
    const requested = order.laneOrders?.[lane] ?? order;
    if (near.productId !== requested.productId || near.orderIndex !== order.index) {
      near.outcome = 'wrong';
      return { kind: 'failure', reason: 'wrong', item: near, time, lane };
    }
    const grade = timingGrade(time - near.gateTime, this.config.timing);
    near.outcome = grade;
    return { kind: 'success', grade, item: near, time, lane, deltaMs: time - near.gateTime };
  }
}
