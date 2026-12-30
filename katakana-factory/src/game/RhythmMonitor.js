import { RHYTHM, rhythmState, nearestArrival } from './Rhythm.js';

// Developer-only measurements. A rendered crossing is the first drawn frame on
// or past the center, not a claim about speaker/display hardware latency.
export class RhythmMonitor {
  constructor(session, audio, view) {
    this.session = session; this.audio = audio; this.view = view; this.cursor = 0;
    this.records = []; this.total = 0; this.now = 0; this.frameCount = 0; this.musicSampleMs = 0;
    this.phaseSamples = 0; this.phaseSum = 0; this.phaseMin = Infinity; this.phaseMax = -Infinity;
  }
  observe(time) {
    this.now = time; this.frameCount++;
    const { session, audio, view } = this;
    this.musicSampleMs = audio.getMusicTiming().positionSeconds * 1000;
    if (audio.music && !session.clockManipulated) {
      const delta = this.musicSampleMs - time;
      this.phaseSamples++; this.phaseSum += delta; this.phaseMin = Math.min(this.phaseMin, delta); this.phaseMax = Math.max(this.phaseMax, delta);
    }
    while (this.cursor < session.items.length && session.items[this.cursor].gateTime <= time) {
      const item = session.items[this.cursor++], sprite = view.sprites.get(item.id);
      const deliveredEarly = ['perfect', 'good'].includes(item.outcome) && item.judgedAt < item.gateTime;
      const kind = session.clockManipulated ? 'developerSeek' : deliveredEarly ? 'deliveredBeforeArrival' : sprite ? 'renderedCrossing' : 'notRendered';
      const valid = kind === 'renderedCrossing';
      const record = { id: item.id, lane: item.lane, scheduledMs: item.gateTime, observedGameMs: time, kind,
        firstFrameLatenessMs: valid ? time - item.gateTime : null,
        renderedCenterX: valid ? sprite.x : null,
        gridErrorMs: item.gateTime - nearestArrival(item.gateTime) };
      this.total++; this.records.push(record); if (this.records.length > 512) this.records.shift();
    }
  }
  snapshot() {
    const beat = rhythmState(this.now);
    const errors = this.records.filter(r => r.kind === 'renderedCrossing').map(r => r.firstFrameLatenessMs).sort((a, b) => a - b);
    const next = this.session.items[this.cursor];
    return { gameMs: this.now, musicMs: this.musicSampleMs, timesSampledAtSameRenderFrame: true, framesObserved: this.frameCount, musicActive: Boolean(this.audio.music),
      beatNumber: beat.beatNumber, phase: beat.phase, barNumber: beat.barNumber,
      expectedDownbeatMs: RHYTHM.originMs, nextArrival: next ? { id: next.id, lane: next.lane, scheduledMs: next.gateTime } : null,
      developerClockFrozen: this.session.clockManipulated, slotMs: this.session.config.belt.slotMs,
      allScheduledOnGrid: this.session.items.every(i => Math.abs(i.gateTime - nearestArrival(i.gateTime)) < 1e-6),
      observedArrivals: this.total, renderedCrossings: errors.length, unobservedArrivals: this.session.items.length - this.cursor,
      frameLatenessMs: errors.length ? { mean: errors.reduce((a, b) => a + b, 0) / errors.length, max: errors.at(-1), p95: errors[Math.ceil(errors.length * .95) - 1] } : null,
      audioPhaseErrorMs: this.phaseSamples ? { samples: this.phaseSamples, mean: this.phaseSum / this.phaseSamples, min: this.phaseMin, max: this.phaseMax } : null,
      recentArrivals: this.records.slice(-6), finished: Boolean(this.finished) };
  }
  finish() { this.finished = true; }
  export() { return { ...this.snapshot(), records: [...this.records], note: 'Render-frame observations, not acoustic latency. Developer seeks and early deliveries are excluded from render latency statistics.' }; }
}
