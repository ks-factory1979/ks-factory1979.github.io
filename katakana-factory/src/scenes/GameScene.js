import { TutorialSession } from '../game/TutorialSession.js?v=1.3.1';
import { transitionOnce, acknowledgeIntro } from '../game/Transitions.js';
import { CONFIG } from '../config.js';
import { GameClock } from '../game/GameClock.js';
import { createPublicSession } from '../game/GameSession.js?v=1.3.1';
import { BeltManager } from '../game/BeltManager.js';
import { $ } from '../UI.js';
import { beginPlay } from '../game/DevSettings.js?v=1.3.1';
import { ADVANCED_MODE_NAME } from '../game/BuildMode.js';
import { RhythmMonitor } from '../game/RhythmMonitor.js';

export class GameScene extends Phaser.Scene {
  constructor(key = 'Game') { super(key); this.tutorial = key === 'Tutorial'; }
  create({ session } = {}) {
    this.app = this.registry.get('app'); this.app.ui.use(this, 'play-ui');
    this.clock = new GameClock(); this.completed = false; this.lastFeedback = [-Infinity, -Infinity];
    this.session = this.tutorial ? new TutorialSession(this.app.products) : session ?? (this.app.debug ? this.app.dev.createSession() : createPublicSession(this.app));
    const advanced = this.session.gameMode === 'advanced' && !this.tutorial;
    this.app.ui.setAdvanced(advanced);
    this.app.audio.prepareSession(this.session, this.tutorial);
    const C = this.session.config;
    this.app.currentSession = this.session;
    this.app.devUI?.onSession(this.session, this.tutorial);
    this.counting = !this.tutorial;
    this.view = new BeltManager(this, { tutorial: this.tutorial, config: this.session.config });
    this.rhythm = this.app.debug && !this.tutorial ? new RhythmMonitor(this.session, this.app.audio, this.view) : null;
    if (this.rhythm) this.app.rhythmMonitor = this.rhythm;
    $('mode-label').textContent = this.tutorial ? 'はじめての おしごと' : advanced ? ADVANCED_MODE_NAME + '・60秒' : '60秒のおしごと';
    $('tutorial-hint').hidden = !this.tutorial;
    $('scan-lower').hidden = false;
    $('play-message').textContent = this.tutorial ? 'うえは A ・ したは L ／ ゲートを タップ' : advanced ? '上下それぞれの ちゅうもんに あう しょうひんを のうひん！' : 'ちがう えは、そのまま ながして OK！';
    this.app.ui.sound(this.app.audio.muted);
    if (!this.tutorial) $('countdown').hidden = false;
    this.app.ui.update(this.session, 0, this.tutorial);
    this.view.draw(this.session.items, 0);
    if (window.matchMedia('(orientation: portrait)').matches || document.hidden) this.pausePlay();
  }
  scan(lane) {
    if (this.completed || this.counting || this.clock.paused) {
      if (this.session.analytics) this.session.ignoreInput(lane, this.clock.now(), this.completed ? 'ended' : this.counting ? 'countdown' : this.clock.paused ? 'paused' : 'tutorialLane');
      return;
    }
    const now = this.clock.now();
    for (const event of this.session.scan(lane, now)) this.handleEvent(event, now);
    this.app.ui.update(this.session, Math.min(now, this.session.config.durationMs - .001), this.tutorial);
    this.checkEnd();
  }
  handleEvent(event, now) {
    const C = this.session.config;
    if (event.kind === 'ignored') return;
    this.app.audio.onEvent(event, this.session, now);
    // A delayed render may expire many objects; do not replay old sounds or messages.
    if (now - event.time < C.timing.feedbackMs && (event.kind === 'success' || now - this.lastFeedback[event.lane] > 150)) {
      if (!this.tutorial || event.kind === 'success') this.view.notify(event); this.lastFeedback[event.lane] = now;
    }
    if (this.tutorial && event.kind === 'failure') this.session.retryUntil = now + 1500;
    if (this.tutorial && event.kind === 'success') {
      this.completed = true; this.clock.pause();
      acknowledgeIntro(this.app);
      // Keep the brief delivery animation before presenting the next step.
      this.tutorialSuccessTime = now; this.tutorialAnimationStart = performance.now();
    }
  }
  update() {
    if (!this.clock) return;
    const C = this.session.config;
    if (this.completed && this.tutorial) {
      const elapsed = Math.min(performance.now() - this.tutorialAnimationStart, C.timing.dropMs + 160);
      this.view.draw(this.session.items, this.tutorialSuccessTime + elapsed);
      if (elapsed >= C.timing.dropMs + 160) this.app.ui.showPracticeComplete();
      return;
    }
    if (this.clock.paused || this.completed) return;
    let now = this.clock.now();
    if (this.counting) {
      const left = Math.ceil((C.countdownMs - now) / 1000);
      if (left > 0) { $('countdown-value').textContent = left; return; }
      this.counting = false; this.clock.reset(); this.runStartReal=performance.now(); now = 0; $('countdown').hidden = true;
    }
    for (const event of this.session.advance(now)) this.handleEvent(event, now);
    if (this.checkEnd()) return;
    this.app.audio.sync(this.session, now);
    this.view.draw(this.session.items, now, this.session.score.isFever(now));
    this.rhythm?.observe(now);
    this.app.ui.update(this.session, now, this.tutorial);
    if (this.tutorial) {
      const hint = this.session.instruction(now);
      if ($('tutorial-step').textContent !== hint.step) $('tutorial-step').textContent = hint.step;
      if ($('tutorial-message').textContent !== hint.message) $('tutorial-message').textContent = hint.message;
    }
    this.app.devUI?.readout(this, now);
  }
  checkEnd() {
    if (!this.session.ended || this.completed) return false;
    this.completed = true; this.session.realElapsed=this.runStartReal===undefined?0:performance.now()-this.runStartReal; this.rhythm?.finish(); this.app.audio.finish(this.session);
    const report = this.app.debug ? this.app.dev.finish(this.session) : null;
    transitionOnce(this, () => this.scene.start('Result', { summary: this.session.score.summary(), recordContext: this.session.recordContext(), report, rankSession: this.session }));
    return true;
  }
  pausePlay() {
    if (!this.clock || this.completed || this.clock.paused) return;
    this.clock.pause(); this.app.audio.pause(this.clock.now()); this.app.ui.showPause();
  }
  resumePlay() {
    if (!this.clock || this.completed || document.hidden || window.matchMedia('(orientation: portrait)').matches) return;
    this.app.audio.resume(); this.clock.resume(); this.app.ui.hidePause();
  }
  startGame(options) { beginPlay(this.app, this, options); }
  skipPractice() { acknowledgeIntro(this.app); this.startGame(); }
  repeatPractice() { transitionOnce(this, () => { this.app.audio.stop(); this.scene.restart(); }); }
  returnTitle() { transitionOnce(this, () => { this.app.audio.stop(); this.scene.start('Title'); }); }
}
