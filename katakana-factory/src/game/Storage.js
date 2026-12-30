import { evaluateRank } from './RankEvaluation.js';
import { RANK_CONFIG } from './RankConfig.js';
import { OWNER_TRIAL_PREVIEW } from './BuildMode.js';
const KEY = 'katakana-factory-public-record-v1';
export const ADVANCED_UNLOCK_POINTS = RANK_CONFIG.ranks.find(rank => rank.id === 'A').minPoints;
export class Storage {
  constructor(backend = () => localStorage, { trialPreview = OWNER_TRIAL_PREVIEW } = {}) { this.backend = backend; this.memory = {}; this.volatile = false; this.trialPreview = trialPreview === true; }
  canAccessAdvanced(state = this.read()) { return this.trialPreview || state.advancedUnlocked === true; }
  read() {
    if (this.volatile) return this.memory;
    try { const data = JSON.parse(this.backend().getItem(KEY) ?? '{}'); return data && typeof data === 'object' ? data : {}; }
    catch { return this.memory; }
  }
  write(patch) {
    this.memory = { ...this.read(), ...patch };
    try { this.backend().setItem(KEY, JSON.stringify(this.memory)); } catch { this.volatile = true; }
  }
  record(summary, context = { sessionMode: 'normal', recordEligible: true }) {
    const previous = this.read();
    const advanced = context.gameMode === 'advanced';
    const bestKey = advanced ? 'advancedBest' : 'best', previousKey = advanced ? 'advancedPrevious' : 'previous';
    if (context.sessionMode !== 'normal' || context.recordEligible !== true || context.clockManipulated || context.seed != null || (advanced && !this.canAccessAdvanced(previous))) {
      return { best: Number(previous[bestKey]) || 0, previous: Number(previous[previousKey]) || 0, newBest: false, saved: false };
    }
    const best = Math.max(Number(previous[bestKey]) || 0, summary.money);
    const rank = advanced ? null : evaluateRank(summary);
    const unlockedNow = !advanced && previous.advancedUnlocked !== true && rank?.valid && rank.points >= ADVANCED_UNLOCK_POINTS;
    this.write({ [bestKey]: best, [previousKey]: summary.money, ...(unlockedNow ? { advancedUnlocked: true } : {}) });
    return { best, previous: Number(previous[previousKey]) || 0, newBest: summary.money > (Number(previous[bestKey]) || 0), saved: true, ...(unlockedNow ? { unlockedNow: true } : {}) };
  }
}
