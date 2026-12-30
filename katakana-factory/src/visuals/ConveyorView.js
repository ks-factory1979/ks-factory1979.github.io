import { P, VISUAL, DEPTH, beltShift } from './visualConfig.js';
import { rhythmState } from '../game/Rhythm.js';

// Image replacement boundaries: surface tile / end caps / side frame / rollers.
export class ConveyorView {
  constructor(scene, config, { tutorial = false } = {}) {
    this.config = config; this.lanes = tutorial ? 1 : 2;
    const b = VISUAL.belt, g = scene.add.graphics().setDepth(DEPTH.belt);
    for (let lane = 0; lane < this.lanes; lane++) {
      const y = config.belt.laneY[lane];
      g.fillStyle(P.ink, .10).fillRoundedRect(b.x + 2, y + 70, b.width, 17, 8);
      // Legs and feet, behind the belt and outside the product region.
      for (const x of [116, 1156]) {
        g.fillStyle(P.iron).fillRoundedRect(x, y + 74, 24, 22, 3);
        g.fillStyle(P.blueGray).fillRect(x + 4, y + 77, 5, 16);
        g.fillStyle(P.iron).fillRoundedRect(x - 5, y + 94, 34, 6, 2);
      }
      g.fillStyle(P.green).fillRoundedRect(b.x, y + b.top, b.width, b.height, b.radius);
      g.lineStyle(3, P.screen).strokeRoundedRect(b.x, y + b.top, b.width, b.height, b.radius);
      g.fillStyle(P.iron).fillRoundedRect(83, y - 52, 1114, 107, 18);
      g.fillStyle(P.blueGray).fillRect(b.surfaceX, y + b.surfaceTop, b.surfaceWidth, b.surfaceHeight);
      g.fillStyle(P.paper, .12).fillRect(b.surfaceX, y - 48, b.surfaceWidth, 3);
      // Separate rounded end caps; optional rollers have their own appearance.
      for (const x of [b.x + b.capWidth / 2, b.x + b.width - b.capWidth / 2]) {
        g.fillStyle(P.iron).fillRoundedRect(x - 9, y - 43, 18, 85, 8);
        g.fillStyle(P.blueGray).fillRoundedRect(x - 5, y - 38, 10, 76, 5);
        g.lineStyle(1, P.paper, .25).lineBetween(x - 1, y - 34, x - 1, y + 34);
      }
      g.fillStyle(P.green).fillRect(100, y + b.frameTop, 1080, b.frameHeight - 2);
      g.fillStyle(P.paper, .18).fillRect(102, y + 49, 1076, 3);
      g.lineStyle(2, P.screen, .45).lineBetween(104, y + 73, 1176, y + 73);
      for (const x of [110, 260, 410, 560, 710, 860, 1010, 1170]) {
        g.fillStyle(P.iron).fillCircle(x, y + 62, 5);
        g.fillStyle(P.brass).fillCircle(x, y + 61, 3);
        g.lineStyle(1, P.screen, .6).lineBetween(x - 2, y + 61, x + 2, y + 61);
      }
      g.fillStyle(P.green).fillRoundedRect(25, y - 25, 36, 52, 6);
      g.lineStyle(2, P.brass).strokeRoundedRect(25, y - 25, 36, 52, 6);
      scene.add.text(43, y, `0${lane + 1}`, { fontFamily: 'Arial', fontSize: '18px', color: '#FFF7E8', fontStyle: 'bold' }).setOrigin(.5).setDepth(DEPTH.belt);
      scene.add.text(90, y - 94, lane === 0 ? 'うえのレーン' : 'したのレーン', {
        fontFamily: '"Yu Gothic", Meiryo, sans-serif', fontSize: '17px', color: '#5B6B4F', fontStyle: 'bold',
      }).setDepth(DEPTH.belt);
    }
    this.motion = scene.add.graphics().setDepth(DEPTH.motion);
  }
  draw(now) {
    const g = this.motion.clear(), C = this.config, b = VISUAL.belt;
    const shift = beltShift(now, C.belt.speed);
    g.lineStyle(2, P.paper, .11);
    for (let lane = 0; lane < this.lanes; lane++) {
      const y = C.belt.laneY[lane];
      for (let x = b.surfaceX + shift; x < b.surfaceX + b.surfaceWidth; x += b.tile) {
        // The clipped slats move right at exactly the product speed.
        g.lineBetween(x, y - 44, Math.max(b.surfaceX, x - 15), y + 42);
      }
      const beat = rhythmState(now);
      for (let i = 0; i < 4; i++) g.fillStyle(i === beat.lampIndex ? P.brass : P.beige, i === beat.lampIndex ? .65 + .35 * beat.pulse : 1).fillCircle(1130 + i * 14, y - 91, 3);
    }
  }
}
