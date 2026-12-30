import { MUSIC } from './audioAssets.js';

// Editorial grid verified against docs/audio-source/bgm/bgm_timing.json and
// the original WAVs. The downbeat is metadata, not an onset/latency estimate.
export const RHYTHM = Object.freeze({ bpm: MUSIC.bpm, beatMs: MUSIC.beatSeconds * 1000,
  arrivalMs: MUSIC.beatSeconds * 2000, barMs: MUSIC.barSeconds * 1000,
  originMs: MUSIC.firstDownbeatSeconds * 1000, perfectFlashMs: 220 });
const mod = (value, length) => ((value % length) + length) % length;

export function nearestArrival(time) {
  return RHYTHM.originMs + Math.round((time - RHYTHM.originMs) / RHYTHM.arrivalMs) * RHYTHM.arrivalMs;
}
export function rhythmState(time) {
  const relative = time - RHYTHM.originMs, beatIndex = Math.floor(relative / RHYTHM.beatMs);
  const phase = mod(relative, RHYTHM.beatMs) / RHYTHM.beatMs;
  // Restrained exponential decay; no opaque full-screen flashes.
  const pulse = Math.exp(-phase * RHYTHM.beatMs / 65);
  const arrivalBeat = mod(beatIndex, 2) === 0;
  return { beatIndex, beatNumber: beatIndex + 1, barNumber: Math.floor(beatIndex / 4) + 1,
    phase, pulse, arrivalBeat, gatePulse: pulse * (arrivalBeat ? 1 : .55),
    lampIndex: mod(beatIndex, 4) };
}

// Shift a whole order once; do not change spacing, goods, lanes, or count.
// Non-750ms developer experiments retain their chosen interval and are labelled
// off-grid in the inspector instead of silently changing the user's settings.
export function alignArrivalOffsets(order, config, offsets) {
  if (!offsets.length || config.belt.slotMs !== RHYTHM.arrivalMs) return offsets;
  const first = order.start + offsets[0], nearest = nearestArrival(first) - first;
  const candidates = [nearest, nearest - RHYTHM.arrivalMs, nearest + RHYTHM.arrivalMs].sort((a, b) => Math.abs(a) - Math.abs(b));
  const shift = candidates.find(delta => offsets.every(offset => offset + delta - config.timing.goodMs > 0 &&
    order.start + offset + delta + config.timing.goodMs < order.end - 150));
  return shift === undefined ? offsets : offsets.map(offset => offset + shift);
}

export function perfectFlash(event, time) {
  const age = event ? time - event.time : Infinity;
  return event?.kind === 'success' && event.grade === 'perfect' && age >= 0 && age < RHYTHM.perfectFlashMs
    ? { progress: age / RHYTHM.perfectFlashMs, alpha: .45 * (1 - age / RHYTHM.perfectFlashMs) } : null;
}
