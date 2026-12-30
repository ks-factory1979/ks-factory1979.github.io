export class PlayAnalytics {
  constructor() {
    this.lastEventId = 0;
    this.events = []; this.eventsDropped = 0;
    this.counts = { perfect: 0, good: 0, wrong: 0, empty: 0, timingMiss: 0, missed: 0, ignored: 0 };
    this.lanes = [0, 1].map(lane => ({ lane, success: 0, failure: 0, missed: 0, wrong: 0, empty: 0, timingMiss: 0, ignored: 0 }));
    this.orderCounts = new Map(); this.deltas = [];
  }
  record(event) {
    // Session IDs are strictly increasing. Duplicate delivery never counts twice,
    // and no unbounded set of ignored inputs needs to be retained.
    if (!Number.isSafeInteger(event.eventId) || event.eventId <= this.lastEventId) return false;
    this.lastEventId = event.eventId;
    const type = event.kind === 'success' ? event.grade : event.kind === 'ignored' ? 'ignored' : event.analysisReason || event.reason;
    if (!(type in this.counts)) return false;
    const orderIndex = event.orderIndex ?? event.item?.orderIndex ?? null;
    const row = { eventId: event.eventId, type, time: event.time, lane: event.lane ?? null, orderIndex,
      itemId: event.item?.id ?? event.candidateId ?? null, productId: event.item?.productId ?? event.productId ?? null,
      deltaMs: Number.isFinite(event.deltaMs) ? event.deltaMs : null, ignoredReason: event.ignoredReason ?? null };
    if (this.events.length < 4096) this.events.push(row); else this.eventsDropped++;
    this.counts[type]++;
    const lane = this.lanes[event.lane];
    const order = this.orderCounts.get(orderIndex) ?? { success: 0, missed: 0 };
    if (event.kind === 'success') {
      this.deltas.push(event.deltaMs); order.success++; if (lane) lane.success++;
    } else if (type === 'ignored') { if (lane) lane.ignored++; }
    else {
      if (lane) { lane.failure++; lane[type]++; }
      if (type === 'missed') order.missed++;
    }
    if (orderIndex !== null) this.orderCounts.set(orderIndex, order);
    return true;
  }
  summarize(session) {
    const deltas = [...this.deltas].sort((a, b) => a - b), count = deltas.length;
    const medianMs = !count ? null : count % 2 ? deltas[(count - 1) / 2] : (deltas[count / 2 - 1] + deltas[count / 2]) / 2;
    const score = session.score.summary();
    return {
      version: '0.2.0', session: { ...session.recordContext(), seed: session.seed, layoutId: session.layoutId, comparison: session.comparison },
      settings: session.config, schedule: session.exportSchedule(), basic: { ...score, feverStarts: session.score.feverStarts }, counts: { ...this.counts },
      timing: { count, meanMs: count ? deltas.reduce((sum, value) => sum + value, 0) / count : null, medianMs,
        early: deltas.filter(d => d < 0).length, late: deltas.filter(d => d > 0).length, exact: deltas.filter(d => d === 0).length,
        perfectRate: count ? this.counts.perfect / count : null, population: '成功納品のみ。入力差 = 入力時刻 - 到達予定時刻' },
      lanes: this.lanes.map(lane => ({ ...lane })),
      orders: session.orders.orders.map(order => ({ index: order.index, label: order.laneOrders ? '上：' + order.laneOrders[0].label + ' ／ 下：' + order.laneOrders[1].label : order.label,
        correctAppearances: session.items.filter(i => i.isTarget && i.orderIndex === order.index).length,
        ...(this.orderCounts.get(order.index) ?? { success: 0, missed: 0 }) })),
      events: this.events.map(event => ({ ...event })), eventsDropped: this.eventsDropped,
    };
  }
}
