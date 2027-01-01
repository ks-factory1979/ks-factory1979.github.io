import {resumeMode} from '../staffroom/RoomRoute.js';
import { getRankRun } from '../game/RankEvaluation.js';
import { transitionOnce, acknowledgeIntro } from '../game/Transitions.js';
import { TitleView } from '../title/TitleView.js?v=1.5.0';
import { installSeasonalNews } from '../title/SeasonalNews.js?v=1.4.0';
import { $ } from '../UI.js';
import { beginPlay } from '../game/DevSettings.js?v=1.4.0';
import { ADVANCED_UNLOCK_POINTS } from '../game/Storage.js';
import { ADVANCED_MODE_NAME, staffRoomEnabled } from '../game/BuildMode.js';

export class TitleScene extends Phaser.Scene {
  constructor() { super('Title'); }
  create() {
    this.app = this.registry.get('app'); this.app.audio.stop(); this.app.ui.use(this, 'title-screen');
    getRankRun(this.app).reset();
    this.view = new TitleView(this.app);
    // Mobile browsers need an explicit user gesture before sound can start.
    const title = $('title-screen'), gesture = () => { void this.app.audio.unlock(); };
    title.addEventListener('pointerdown', gesture, { capture: true });
    title.addEventListener('keydown', gesture, { capture: true });
    const visibility = () => { if (document.hidden) this.app.audio.stopTitle(); };
    document.addEventListener('visibilitychange', visibility);
    this.events.once('shutdown', () => {
      title.removeEventListener('pointerdown', gesture, { capture: true });
      title.removeEventListener('keydown', gesture, { capture: true });
      document.removeEventListener('visibilitychange', visibility);
      this.app.audio.stopTitle(); this.view.destroy();
    });
    const state = this.app.storage.read();
    $('trial-preview-banner').hidden = !this.app.storage.trialPreview;
    $('staffroom-open').hidden = !staffRoomEnabled();
    title.classList.toggle('staffroom-enabled',staffRoomEnabled());
    const here=new URL(location.href);
    const direct=here.searchParams.get('staffroom')==='1', work=here.searchParams.get('work')==='1';
    const disposeNews=direct||work?()=>{}:installSeasonalNews(this);this.events.once('shutdown',disposeNews);
    $('skip').onclick = () => this.startTutorial();
    $('title-best').textContent = `この たんまつの ベスト ${(Number(state.best) || 0).toLocaleString('ja-JP')}円`;
    const unlocked = this.app.storage.canAccessAdvanced(state);
    $('start-advanced').disabled = !unlocked;
    $('advanced-title-label').textContent = ADVANCED_MODE_NAME;
    $('advanced-title-detail').textContent = unlocked ? ((this.app.storage.trialPreview && state.advancedUnlocked !== true) ? '試遊で解放' : '上下べつべつ') + ' · ベスト ' + (Number(state.advancedBest) || 0).toLocaleString('ja-JP') + '円' : 'Aランク（' + ADVANCED_UNLOCK_POINTS + 'pt）で解放';
    if(direct||work){
      const sample=here.searchParams.get('sample')==='1';
      for(const key of ['work','staffroom','sample'])here.searchParams.delete(key);
      history.replaceState(null,'',here);
      if(work)this.startGame({gameMode:resumeMode(this.app)});
      else this.startStaffRoom({sample});
    }
  }
  update(_time, delta) { this.view.update(delta); if (!document.hidden) this.app.audio.startTitle(); }
  startPrimary() { (this.app.storage.read().tutorialSeen || (this.app.debug && this.app.dev.tutorialSeen)) ? this.startGame() : this.openIntro(); }
  openIntro() { this.view.suspend(true); $('title-screen').inert = true; $('tutorial-intro').hidden = false; $('intro-practice').focus(); }
  closeIntro() { this.view.suspend(false); $('title-screen').inert = false; $('tutorial-intro').hidden = true; $('start').focus(); }
  skipIntro() { acknowledgeIntro(this.app); this.startGame(); }
  startTutorial() { transitionOnce(this, () => { this.app.audio.unlock(); this.scene.start('Tutorial'); }); }
  startAdvanced() { if (this.app.storage.canAccessAdvanced()) this.startGame({ gameMode: 'advanced' }); }
  startStaffRoom(options={}) { if (staffRoomEnabled()) { void this.app.audio.unlock(); transitionOnce(this, () => this.scene.start('StaffRoom',options)); } }
  startGame(options) { beginPlay(this.app, this, options); }
}
