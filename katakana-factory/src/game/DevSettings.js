import { rememberMode } from '../staffroom/RoomRoute.js';
import { transitionOnce } from './Transitions.js';
import { ADVANCED_MODE_NAME } from './BuildMode.js';
import { CONFIG, snapshotConfig } from '../config.js';
import { GameSession, createPublicSession } from './GameSession.js?v=1.3.1';
import { seededRandom } from './SeededRandom.js';
import { validateSchedule } from './ScheduleValidator.js';

export const SETTINGS_FIELDS = [
  { key: 'speed', label: '商品速度', unit: 'px/秒', min: 180, max: 260, step: 10, path: ['belt', 'speed'] },
  { key: 'slotMs', label: '商品到達間隔', unit: 'ms', min: 650, max: 1100, step: 50, path: ['belt', 'slotMs'] },
  { key: 'orderMs', label: '注文時間', unit: 'ms', choices: [6000, 7500, 10000], path: ['orderMs'] },
  { key: 'perfectMs', label: 'PERFECT判定幅 ±', unit: 'ms', min: 60, max: 140, step: 1, path: ['timing', 'perfectMs'] },
  { key: 'goodMs', label: 'GOOD判定幅 ±', unit: 'ms', min: 170, max: 300, step: 1, path: ['timing', 'goodMs'] },
];

export function settingsValues(config = CONFIG) {
  return Object.fromEntries(SETTINGS_FIELDS.map(field => [field.key, field.path.reduce((value, key) => value[key], config)]));
}

export class DevSettings {
  constructor(products, seed = '20261013') {
    this.products = products; this.seed = String(seed); this.pending = settingsValues();
    this.lastRun = null; this.results = []; this.tutorialSeen = false;
  }
  update(patch) {
    for (const field of SETTINGS_FIELDS) if (Object.hasOwn(patch, field.key)) this.pending[field.key] = patch[field.key];
    return this.validate();
  }
  reset() { this.pending = settingsValues(); return this.validate(); }
  validate() {
    const errors = [];
    for (const field of SETTINGS_FIELDS) {
      const value = this.pending[field.key];
      if (!Number.isFinite(value) || (field.choices ? !field.choices.includes(value) : value < field.min || value > field.max || (value - field.min) % field.step !== 0)) errors.push(`${field.label}の値が範囲外です。`);
    }
    if (!this.seed.trim() || this.seed.length > 64) errors.push('シードは1〜64文字で入力してください。');
    if (this.pending.perfectMs > this.pending.goodMs) errors.push('PERFECT判定幅はGOOD判定幅以下にしてください。');
    if (errors.length) return { valid: false, errors };
    return validateSchedule(this.makeConfig(), this.products);
  }
  makeConfig() {
    const config = JSON.parse(JSON.stringify(CONFIG));
    for (const field of SETTINGS_FIELDS) {
      let target = config;
      for (const key of field.path.slice(0, -1)) target = target[key];
      target[field.path.at(-1)] = this.pending[field.key];
    }
    return snapshotConfig(config);
  }
  createSession({ replay = false, gameMode = replay ? this.lastRun?.gameMode ?? 'normal' : 'normal' } = {}) {
    const valid = this.validate();
    if (!valid.valid) throw new Error(`この設定では商品を配置できません。${valid.errors.join(' ')}`);
    const config = this.makeConfig(), previous = this.lastRun;
    const seed = replay && previous ? previous.seed : this.seed;
    const changes = previous ? SETTINGS_FIELDS.filter(field => settingsValues(previous.config)[field.key] !== this.pending[field.key])
      .map(field => ({ key: field.key, label: field.label, from: settingsValues(previous.config)[field.key], to: this.pending[field.key], unit: field.unit })) : [];
    let schedule = null;
    let comparison = { status: 'new', label: '新しい配置', changes: [], referenceLayoutId: null };
    if (replay && previous) {
      const structureChanged = (previous.gameMode ?? 'normal') !== gameMode || changes.some(change => ['orderMs', 'slotMs'].includes(change.key));
      if (!structureChanged) {
        schedule = JSON.parse(JSON.stringify(previous.schedule));
        const travel = (config.belt.gateX - config.belt.startX) / config.belt.speed * 1000;
        for (const item of schedule.items) item.spawnTime = item.gateTime - travel;
        if (!validateSchedule(config, this.products, schedule).valid) schedule = null;
      }
      comparison = { status: schedule ? 'retained' : 'regenerated', label: schedule ? '同じ商品・レーン・到達時刻を保持しました' : '配置を再生成しました',
        reason: schedule ? '出現時刻を速度に合わせて計算。判定幅も安全性を確認済み。' : structureChanged ? '注文時間または商品到達間隔が変わりました。' : '元の配置が新しい判定幅では安全ではありません。',
        changes, referenceLayoutId: previous.layoutId, referenceSeed: previous.seed };
    }
    const session = new GameSession(this.products, config, seededRandom(seed), { mode: replay ? 'comparison' : 'development', seed, analytics: true, schedule, comparison, gameMode });
    this.lastRun = { seed, config: session.config, layoutId: session.layoutId, schedule: session.exportSchedule(), gameMode: session.gameMode };
    return session;
  }
  finish(session) {
    const report = session.analytics?.summarize(session);
    if (report) { this.results.push(report); if (this.results.length > 2) this.results.shift(); }
    return report;
  }
  exportSettings(currentSession = null) {
    const validation = this.validate();
    return { version: '0.2.0', nextPlay: { seed: this.seed, settings: { ...this.pending }, fullSettings: validation.valid ? this.makeConfig() : null, validation },
      currentPlay: currentSession ? { seed: currentSession.seed, settings: settingsValues(currentSession.config), fullSettings: currentSession.config, layoutId: currentSession.layoutId, comparison: currentSession.comparison } : null };
  }
}

export function beginPlay(app, scene, { replay = false, gameMode = (replay ? app.dev?.lastRun?.gameMode : null) ?? scene?.session?.gameMode ?? scene?.gameMode ?? 'normal' } = {}) {
  if (!scene?.scene) { app.devUI?.showError('工場の準備が終わってから開始してください。'); return false; }
  if (gameMode === 'advanced' && !app.storage?.canAccessAdvanced()) { app.devUI?.showError('通常モードでAランクをとると' + ADVANCED_MODE_NAME + 'を解放できます。'); return false; }
  return transitionOnce(scene, () => {
  try {
    const session = app.debug ? app.dev.createSession({ replay, gameMode }) : createPublicSession(app, gameMode);
    rememberMode(session.gameMode);
    app.audio.unlock(); scene.scene.start('Game', { session });
    return true;
  } catch (error) { app.devUI?.showError(error.message); return false; }
  });
}
