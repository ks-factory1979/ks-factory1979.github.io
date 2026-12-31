import { THEMES } from '../staffroom/ThemeRoomCatalog.js?v=1.3.0';
import { creditRun } from '../staffroom/StaffRoomState.js?v=1.3.3';
import { getRankRun } from '../game/RankEvaluation.js';
import { $ } from '../UI.js';
import { beginPlay } from '../game/DevSettings.js?v=1.3.1';
import { ADVANCED_MODE_NAME } from '../game/BuildMode.js';
import { transitionOnce } from '../game/Transitions.js';
import { ResultPrint, receiptData } from '../game/ResultPrint.js';
import { FactoryBackground } from '../visuals/FactoryBackground.js';
export class ResultScene extends Phaser.Scene {
  constructor() { super('Result'); }
  create({ summary, recordContext, report, rankSession }) {
    this.app = this.registry.get('app'); this.app.ui.use(this, 'result-screen');
    new FactoryBackground(this);
    this.gameMode = rankSession?.gameMode ?? 'normal';
    $('result-mode').textContent = this.gameMode === 'advanced' ? ADVANCED_MODE_NAME + '・60秒' : '60びょうのおしごと';
    $('result-factory-label').textContent = this.gameMode === 'advanced' ? '▥ カタカナ工場 · ' + ADVANCED_MODE_NAME : '▥ カタカナ工場';
    this.rank = getRankRun(this.app).complete(rankSession);
    const finalized = this.rank.valid ? this.rank.summary : null;
    this.unlockedNow = false;
    if (finalized && Number.isSafeInteger(finalized.money) && finalized.money >= 0)
      this.unlockedNow = this.app.storage.record(finalized, rankSession.recordContext()).unlockedNow === true;
    const data = finalized ? receiptData(finalized) : { delivered:'—',perfect:'—',good:'—',maxCombo:'—',comment:'けっかを かくにんしています。' };
    for (const [id, value] of Object.entries({ 'result-delivered': data.delivered.toLocaleString('ja-JP'),
      'result-perfect': data.perfect, 'result-good': data.good, 'result-combo': data.maxCombo,
      'result-comment': data.comment, 'result-rank': this.rank.valid ? this.rank.rank.id : '—' })) $(id).textContent = value;
    this.renderRank();
    const payment=$('result-wallet-credit');payment.textContent='';payment.hidden=false;
    if(finalized&&this.app.staffRoom&&this.rank.ranked&&rankSession.attempted){
      payment.textContent='おかねを ほぞんしています…';
      this.app.staffRoom.change(room=>creditRun(room,rankSession)).then(result=>{
        if(!this.scene.isActive())return;
        if(result.ok&&result.unlocked?.length){$('rank-notice').textContent+='　🔓 新しい部屋が解放！';$('live-message').textContent+=' '+result.unlocked.map(id=>THEMES[id].name).join('、')+'が解放されました。';}
        payment.textContent=result.ok?'バイト代 '+finalized.money+'円 ＋ 手当200円 → '+result.amount+'円（しょじきん '+result.room.wallet+'円）'+(result.warning?' ※このページのみ':''):'おかねを ほぞんできませんでした。';
      });
    }else payment.textContent='おしごとを さいごまで がんばると おかねが もらえるよ。';

    $('dev-analysis-open').hidden = !this.app.debug;
    $('dev-record-note').hidden = !this.app.debug;
    if (this.app.debug) {
      $('dev-analysis-open').onclick = () => this.app.devUI.showAnalysis();
      this.app.devUI.onResult(report);
    }
    this.announcedReady = false;
    this.print = new ResultPrint(window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    this.renderPrint();
    // A separate full-screen button consumes the complete click/keyboard gesture.
    // Result buttons only become enabled after its click has finished dispatching.
    const skip = $('print-skip');
    skip.onclick = e => { e.stopPropagation(); this.print.skip(); this.renderPrint(); };
    this.events.once('shutdown', () => { this.print.dispose(); skip.onclick = null; });
    $('live-message').textContent = `おつかれさま。のうひん せいこう ${data.delivered}こ。${this.rank.valid ? this.rank.rank.id + '、' + this.rank.rank.name : ''}${this.unlockedNow ? '。' + ADVANCED_MODE_NAME + 'を解放しました。' : ''}`;
  }
  update(_time, delta) { if (this.print && !this.print.state().ready) { this.print.advance(delta); this.renderPrint(); } }
  renderPrint() {
    const state = this.print.state(), screen = $('result-screen');
    screen.dataset.printState = state.ready ? 'ready' : state.stamp ? 'stamping' : 'printing';
    screen.style.setProperty('--feed-offset', `${this.print.elapsed / 35}px`);
    screen.style.setProperty('--paper-y', `${(state.paper - 1) * 103}%`);
    const p = state.stampProgress;
    screen.style.setProperty('--stamp-scale', p < .6 ? 1.12 - p * .25 : .97 + (p - .6) * .075);
    $('result-stamp').style.visibility = state.stamp ? 'visible' : 'hidden';
    $('rank-notice').style.visibility = state.stamp ? 'visible' : 'hidden';
    screen.style.setProperty('--rank-spark', this.rank.change === 'up' ? Math.sin(p * Math.PI).toFixed(3) : '0');
    $('print-skip').hidden = state.ready;
    $('again').disabled = $('back-title').disabled = !state.ready;
    if (state.ready && !this.announcedReady) {
      this.announcedReady = true;
      $('live-message').textContent += ' めいさいが できたよ。';
    }
  }
  renderRank() {
    const r = this.rank, screen = $('result-screen');
    screen.dataset.rank = r.valid ? r.rank.id : 'unavailable';
    screen.dataset.rankChange = r.change ?? 'unavailable';
    screen.dataset.rankLevel = r.valid ? r.rank.effectLevel : 0;
    $('result-rank-name').textContent = r.valid ? r.rank.name : 'かくにん中';
    $('rank-notice').textContent = (r.notice ?? 'けっかを かくにんしています') + (this.unlockedNow ? '　🔓 ' + ADVANCED_MODE_NAME + '解放！' : '');
    $('rank-progress').hidden = !r.valid;
    if (!r.valid) return;
    screen.style.setProperty('--rank-ink', r.rank.color);
    $('rank-next').textContent = r.next ? `つぎは ${r.next.id}ランク！` : 'でんせつのスタッフ！';
    $('rank-remaining').textContent = r.next ? `あと ${r.remaining}ポイント` : 'つぎは じぶんの さいこうきろく！';
    $('rank-points').textContent = `こんかい ${r.points}ポイント`;
    const percent = Math.round(r.progress * 100);
    $('rank-percent').textContent = `${percent}%`;
    $('rank-meter').setAttribute('aria-valuenow', String(percent));
    $('rank-meter').setAttribute('aria-label', r.next ? `${r.rank.id}から${r.next.id}ランクまで` : 'さいこうランク');
    $('rank-meter').setAttribute('aria-valuetext', r.next ? `${percent}パーセント、あと${r.remaining}ポイント` : 'SSS でんせつ、さいこうランク');
    $('rank-meter-fill').style.width = `${r.progress * 100}%`;
  }
  startGame(options) { if (this.print.state().ready) beginPlay(this.app, this, { gameMode: this.gameMode, ...options }); }
  returnTitle() { if (this.print.state().ready) transitionOnce(this, () => this.scene.start('Title')); }
}
