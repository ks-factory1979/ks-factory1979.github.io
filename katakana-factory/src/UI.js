import { fitOrderWord } from './visuals/OrderTypography.js';
import { installSoundSettings } from './SoundSettings.js';
import { ModalFocus } from './ModalFocus.js';
export const $ = id => document.getElementById(id);
export const isTypingTarget = target => Boolean(target?.closest?.('input, textarea, select, [contenteditable]:not([contenteditable="false"])'));
export class UI {
  constructor() { this.scene = null; this.fever = false; }
  bind(app) {
    this.app = app;
    this.modals = new ModalFocus(document, () => [$('play-ui'), $('dev-panel'), $('dev-toggle')], $('scan-upper'));
    app.audio.init();
    installSoundSettings(app, this);
    this.orderResize = new ResizeObserver(() => {
      if (!$('play-ui').hidden) this.fitOrders();
    });
    this.orderResize.observe($('stage'));
    $('start').onclick = () => this.scene?.startPrimary();
    $('start-advanced').onclick = () => this.scene?.startAdvanced();
    $('staffroom-open').onclick = () => this.scene?.startStaffRoom();
    $('skip').onclick = () => this.scene?.startGame();
    $('sound').onclick = () => { app.audio.unlock(); app.audio.toggle(); this.sound(app.audio.muted); };
    $('pause').onclick = () => this.scene?.pausePlay();
    $('resume').onclick = () => this.scene?.resumePlay();
    $('quit').onclick = () => this.scene?.returnTitle();
    $('tutorial-next').onclick = $('tutorial-skip').onclick = () => this.scene?.skipPractice();
    $('tutorial-repeat').onclick = () => this.scene?.repeatPractice();
    $('tutorial-title').onclick = () => this.scene?.returnTitle();
    $('intro-practice').onclick = () => this.scene?.startTutorial();
    $('intro-play').onclick = () => this.scene?.skipIntro();
    $('intro-title').onclick = () => this.scene?.closeIntro();
    $('again').onclick = () => this.scene?.startGame();
    $('back-title').onclick = () => this.scene?.returnTitle();
    for (const [id, lane] of [['scan-upper', 0], ['scan-lower', 1]]) {
      $(id).addEventListener('pointerdown', e => { e.preventDefault(); this.scene?.scan(lane); });
      // Keyboard activation of a focused native button still works without pointer input.
      $(id).addEventListener('click', e => { if (e.detail === 0) this.scene?.scan(lane); });
    }
    window.addEventListener('keydown', e => {
      if (e.repeat || e.ctrlKey || e.altKey || e.metaKey) return;
      if (isTypingTarget(e.target)) return;
      if ($('sound-settings').open) return;
      if (e.code === 'KeyA' || e.code === 'KeyL') { e.preventDefault(); this.scene?.scan?.(e.code === 'KeyA' ? 0 : 1); }
      if (e.code === 'Escape' && this.scene?.clock) {
        e.preventDefault(); if (this.scene.clock.paused) this.scene.resumePlay(); else this.scene.pausePlay();
      }
    });
    document.addEventListener('visibilitychange', () => { if (document.hidden) this.scene?.pausePlay?.(); });
    window.addEventListener('blur', () => this.scene?.pausePlay?.());
    window.addEventListener('pagehide', () => this.scene?.pausePlay?.());
    const checkOrientation = () => { if (window.matchMedia('(orientation: portrait)').matches) this.scene?.pausePlay?.(); };
    window.addEventListener('resize', checkOrientation);
  }
  use(scene, screen) {
    this.modals.reset();
    this.scene = scene; scene.transitioning = false;
    $('title-screen').inert = false;
    $('play-ui').classList.toggle('practice', Boolean(scene.tutorial));
    for (const id of ['title-screen', 'play-ui', 'pause-screen', 'tutorial-done', 'result-screen', 'staffroom-screen', 'countdown', 'loading', 'tutorial-intro']) $(id).hidden = true;
    $(screen).hidden = false;
    $('game').setAttribute('aria-label', screen === 'staffroom-screen' ? 'じぶんの スタッフルーム' : '左から右へ商品が流れる、2本のベルトコンベア');
    this.setAdvanced(false);
    $('stage').classList.remove('fever');
    $('fever-banner').hidden = true;
    document.activeElement?.blur?.();
    this.app.devUI?.ready();
  }
  setAdvanced(advanced) {
    $('play-ui').classList.toggle('advanced', advanced);
    $('order-word').hidden = advanced;
    $('order-label').hidden = advanced;
    $('lane-orders').hidden = !advanced;
    if (!$('play-ui').hidden) this.fitOrders();
  }
  fitOrders() {
    if ($('play-ui').classList.contains('advanced')) { fitOrderWord($('order-upper')); fitOrderWord($('order-lower')); }
    else fitOrderWord($('order-word'));
  }
  showPause() { this.modals.show($('pause-screen'), $('resume')); }
  hidePause(options) { this.modals.hide($('pause-screen'), options); }
  showPracticeComplete() { this.modals.show($('tutorial-done'), $('tutorial-next')); }
  sound(muted) { $('sound').textContent = muted ? '♪ 音なし' : '♪ 音あり'; $('sound').setAttribute('aria-label', muted ? '音を出す' : '音を消す'); $('sound').setAttribute('aria-pressed', String(muted)); }
  update(session, time, tutorial = false) {
    const score = session.score, order = session.orders.at(time);
    const remaining = Math.max(0, session.config.durationMs - time);
    $('time-value').textContent = tutorial ? '∞' : Math.ceil(remaining / 1000);
    $('time-fill').style.width = tutorial ? '100%' : `${remaining / session.config.durationMs * 100}%`;
    document.querySelector('.time-box').classList.toggle('urgent', !tutorial && remaining <= 10000);
    $('money-value').textContent = score.money.toLocaleString('ja-JP');
    $('combo-value').innerHTML = `${score.combo} コンボ <small>×${score.multiplier().toFixed(1)}</small>`;
    if (order) {
      if (order.laneOrders) {
        const [upper, lower] = order.laneOrders;
        if ($('order-upper').textContent !== upper.label || $('order-lower').textContent !== lower.label) {
          $('order-upper').textContent = upper.label; $('order-lower').textContent = lower.label; this.fitOrders();
          $('live-message').textContent = `うえの ちゅうもん ${upper.label}、したの ちゅうもん ${lower.label}`;
        }
      } else if ($('order-word').textContent !== order.label) { $('order-word').textContent = order.label; fitOrderWord($('order-word')); $('live-message').textContent = `ちゅうもん ${order.label}`; }
      $('order-fill').style.width = tutorial ? '100%' : `${Math.max(0, (order.end - time) / (order.end - order.start) * 100)}%`;
    }
    const fever = score.isFever(time);
    $('stage').classList.toggle('fever', fever);
    $('fever-banner').hidden = !fever;
    $('fever-time').textContent = fever ? `${Math.ceil((score.feverUntil - time) / 1000)}秒` : '';
    for (let lane = 0; lane < 2; lane++) {
      const last = session.judge.lastInput[lane];
      $(lane === 0 ? 'scan-upper' : 'scan-lower').classList.toggle('pressed', time - last < 120);
    }
  }
  error(message) { $('loading').hidden = false; $('loading-message').textContent = message; $('load-progress').hidden = true; }
}
