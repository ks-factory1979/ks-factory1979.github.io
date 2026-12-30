import { P, DEPTH } from './visualConfig.js';
import { FACTORY_ASSETS, hasFactoryTexture, addFactoryBackground } from './FactoryAssets.js';

// Use exactly one shared PNG. The provisional path is retained for isolated renderer tests.
export class FactoryBackground {
  constructor(scene) {
    if (hasFactoryTexture(scene, FACTORY_ASSETS.background)) {
      this.image = addFactoryBackground(scene);
      return;
    }
    const g = scene.add.graphics().setDepth(DEPTH.background);
    g.fillStyle(P.cream).fillRect(0, 0, 1280, 720);
    g.fillStyle(P.beige, .35).fillRect(0, 78, 1280, 177);
    g.fillStyle(P.wood, .55).fillRect(0, 75, 1280, 10);
    g.fillStyle(P.ink, .09).fillRect(0, 85, 1280, 4);
    // Quiet wall panels; the entire product corridor stays free of wall patterns.
    g.lineStyle(1, P.wood, .16);
    for (const x of [285, 640, 910]) g.lineBetween(x, 92, x, 248);
    g.fillStyle(P.beige).fillRect(0, 652, 1280, 68);
    g.fillStyle(P.wood, .52).fillRect(0, 652, 1280, 9);
    g.lineStyle(1, P.wood, .22);
    for (const x of [180, 510, 845, 1170]) g.lineBetween(x, 661, x - 22, 720);
    const d = scene.add.graphics().setDepth(DEPTH.decor);
    // End columns, maintained pipes, brass collars and a modest shelf.
    for (const x of [10, 1248]) {
      d.fillStyle(P.wood, .48).fillRect(x, 85, 22, 566);
      d.fillStyle(P.paper, .28).fillRect(x + 2, 85, 3, 566);
    }
    d.lineStyle(12, P.blueGray, .30).lineBetween(1234, 110, 1234, 644);
    d.lineStyle(2, P.paper, .5).lineBetween(1231, 110, 1231, 644);
    for (const y of [240, 444, 637]) {
      d.fillStyle(P.brass, .6).fillRoundedRect(1224, y - 5, 20, 10, 2);
      d.fillStyle(P.iron, .5).fillCircle(1229, y, 1.5).fillCircle(1239, y, 1.5);
    }
    // Small window and two quiet gauges are tucked into the edge, clear of orders.
    d.fillStyle(P.wood, .5).fillRoundedRect(1145, 93, 64, 53, 4);
    d.fillStyle(P.sky, .4).fillRect(1150, 98, 54, 43);
    d.lineStyle(3, P.paper, .5).lineBetween(1177, 98, 1177, 141).lineBetween(1150, 119, 1204, 119);
    for (const [x, y, radius] of [[47, 243, 13], [1186, 253, 17]]) {
      d.fillStyle(P.iron, .55).fillCircle(x, y, radius + 3);
      d.fillStyle(P.paper, .9).fillCircle(x, y, radius);
      d.lineStyle(2, P.rust, .75).lineBetween(x, y, x + radius * .55, y - radius * .4);
      d.fillStyle(P.brass).fillCircle(x, y, 2);
    }
    d.fillStyle(P.wood, .45).fillRoundedRect(75, 242, 120, 7, 2);
    for (const [x, height] of [[93, 14], [121, 21], [153, 12]]) {
      d.fillStyle(P.blueGray, .23).fillRoundedRect(x, 242 - height, 20, height, 3);
    }
    // Tiny wall lamps, static here; fever changes only the gate lamps.
    for (const x of [215, 1110]) {
      d.fillStyle(P.iron, .55).fillRoundedRect(x - 14, 84, 28, 6, 2);
      d.fillStyle(P.brass, .5).fillRoundedRect(x - 8, 90, 16, 8, 3);
    }
    this.graphics = [g, d];
  }
}
