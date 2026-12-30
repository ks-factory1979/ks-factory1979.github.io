import { P, PALETTE, VISUAL, DEPTH, gateGeometry } from './visualConfig.js';
import { FACTORY_ASSETS, hasFactoryTexture, addFactoryGate } from './FactoryAssets.js';
import { perfectFlash } from '../game/Rhythm.js';

export function gateState(event, now, feedbackMs, fever) {
  const age = event ? now - event.time : Infinity;
  const showing = age >= 0 && age < feedbackMs;
  const success = showing && event.kind === 'success';
  const grade = success ? event.grade : null;
  return { age, showing, success, grade, color: grade === 'perfect' ? P.perfect : grade === 'good' ? P.good : showing ? P.rust : P.scan,
    glow: grade === 'perfect' ? .25 : grade === 'good' ? .14 : fever ? .11 : .04 };
}

export class ScanGateView {
  constructor(scene, config, { tutorial = false } = {}) {
    this.config = config; this.lanes = tutorial ? 1 : 2;
    const formal = hasFactoryTexture(scene, FACTORY_ASSETS.gate);
    this.statusLampOffset = formal ? FACTORY_ASSETS.gate.statusLampOffset : [45, -72];
    this.headerHeight = formal ? FACTORY_ASSETS.gate.headerHeight : 22;
    this.frontImages = [];
    // No provisional frame OR rear shadow is created when the formal texture exists.
    const back = formal ? null : scene.add.graphics().setDepth(DEPTH.gateBack);
    const front = formal ? null : scene.add.graphics().setDepth(DEPTH.gateFront);
    for (let lane = 0; lane < this.lanes; lane++) {
      if (formal) { this.frontImages.push(addFactoryGate(scene, config, lane)); continue; }
      const a = gateGeometry(config, lane), { x, y } = a;
      back.fillStyle(P.iron, .18).fillRoundedRect(a.left - 4, a.top + 5, a.width + 8, a.height, 12);
      // Clear 128px opening. No opaque pane is drawn over products.
      for (const side of [-1, 1]) {
        front.fillStyle(P.green).fillRoundedRect(x + side * 71 - 7, y - 73, 14, 139, 4);
        front.lineStyle(2, P.screen).strokeRoundedRect(x + side * 71 - 7, y - 73, 14, 139, 4);
        front.fillStyle(P.brass).fillRoundedRect(x + side * 71 - 6, y - 48, 12, 11, 2);
        front.fillStyle(P.brass).fillRoundedRect(x + side * 71 - 6, y + 38, 12, 11, 2);
      }
      front.fillStyle(P.iron).fillRoundedRect(a.left, a.top, a.width, 22, 7);
      front.fillStyle(P.green).fillRoundedRect(a.left + 3, a.top + 3, a.width - 6, 15, 4);
      front.fillStyle(P.iron).fillRoundedRect(a.left, y + 62, a.width, 16, 5);
      front.fillStyle(P.brass).fillRoundedRect(a.left + 8, y + 65, a.width - 16, 5, 2);
      for (const dx of [-65, 65]) front.fillStyle(P.brass).fillCircle(x + dx, y - 72, 3);
      front.fillStyle(P.paper).fillRoundedRect(x - 19, y - 79, 32, 13, 3);
      front.lineStyle(2, P.rust).lineBetween(x - 3, y - 68, x + 5, y - 75);
    }
    this.light = scene.add.graphics().setDepth(DEPTH.light);
    this.labels = Array.from({ length: this.lanes }, (_, lane) => scene.add.text(config.belt.gateX + VISUAL.feedback.dx, config.belt.laneY[lane] + VISUAL.feedback.dy, '', {
      fontFamily: 'Arial, "Yu Gothic", sans-serif', fontSize: `${VISUAL.feedback.fontSize}px`, fontStyle: 'bold', color: PALETTE.screen,
      stroke: PALETTE.paper, strokeThickness: 5, align: 'center',
    }).setOrigin(.5).setDepth(DEPTH.feedback));
  }
  draw(now, fever, feedback, rhythm = null) {
    const g = this.light.clear(), C = this.config;
    for (let lane = 0; lane < this.lanes; lane++) {
      const { x, y } = gateGeometry(C, lane);
      const event = feedback[lane], s = gateState(event, now, C.timing.feedbackMs, fever);
      if (rhythm) {
        // Both lanes use the same beat, regardless of the product/answer.
        const color = fever ? P.brass : P.scan;
        g.lineStyle(2, color, .08 + .22 * rhythm.gatePulse).strokeRoundedRect(x - 78, y - 82, 156, this.headerHeight, 7);
        g.fillStyle(color, .10 * rhythm.gatePulse).fillRect(x - 10, y - 60, 20, 120);
      }
      g.fillStyle(s.color, s.glow).fillRect(x - 6, y - 60, 12, 120);
      g.lineStyle(s.grade === 'perfect' ? 3 : 2, s.color, s.showing ? .95 : .65).lineBetween(x, y - 60, x, y + 60);
      // Small inboard arrows identify the shared visual/judging center.
      g.lineStyle(2, s.color, .85).lineBetween(x - 8, y - 57, x, y - 49).lineBetween(x + 8, y - 57, x, y - 49);
      g.lineBetween(x - 8, y + 57, x, y + 49).lineBetween(x + 8, y + 57, x, y + 49);
      for (const side of [-1, 1]) g.fillStyle(s.color, .9).fillRoundedRect(x + side * 61 - 2, y - 35, 4, 70, 2);
      g.fillStyle(fever ? P.orange : s.color).fillCircle(x + this.statusLampOffset[0], y + this.statusLampOffset[1], 4);
      if (fever) {
        g.lineStyle(2, P.brass, .9).strokeRoundedRect(x - 78, y - 82, 156, this.headerHeight, 7);
        g.fillStyle(P.orange, .7).fillCircle(35, y - 87, 4).fillCircle(1244, y - 87, 4);
      }
      const flash = perfectFlash(event, now);
      if (flash) {
        // One reused Graphics object, one short ring; no camera shake or timers.
        g.lineStyle(2, P.perfect, flash.alpha).strokeCircle(x, y, 24 + 30 * flash.progress);
      }
      const label = this.labels[lane];
      if (s.showing) {
        const text = s.success ? `${event.grade.toUpperCase()}! ＋${event.earned}円` : event.reason === 'wrong' ? 'ことばを よもう！' : 'おしい！';
        label.setText(text).setFontSize(s.success ? VISUAL.feedback.fontSize : 22).setColor(s.success ? PALETTE.screen : PALETTE.rust)
          .setAlpha(Math.min(1, (C.timing.feedbackMs - s.age) / 200));
        label.setY(y + VISUAL.feedback.dy - Math.min(s.age / 50, VISUAL.feedback.rise));
        if (s.grade === 'perfect') {
          const progress = s.age / C.timing.feedbackMs;
          for (let n = 0; n < 8; n++) {
            const angle = n / 8 * Math.PI * 2;
            g.fillStyle(n % 2 ? P.perfect : P.brass, (1 - progress) * .8).fillCircle(x + Math.cos(angle) * (35 + progress * 60), y + Math.sin(angle) * (40 + progress * 70), 3 * (1 - progress) + 1);
          }
        }
      } else label.setText('');
    }
  }
}
