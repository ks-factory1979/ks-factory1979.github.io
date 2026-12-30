import { CONFIG } from '../config.js';
import { VISUAL, DEPTH, gateGeometry } from './visualConfig.js';

const frozen = value => {
  if (value && typeof value === 'object') { Object.values(value).forEach(frozen); Object.freeze(value); }
  return value;
};
export const FACTORY_ASSETS = frozen({
  background: { key: 'factory-background', path: 'assets/factory/factory-background.png',
    production: [2560, 1440], display: [CONFIG.width, CONFIG.height], origin: [0, 0], depth: DEPTH.background },
  gate: { key: 'scan-gate-front', path: 'assets/factory/scan-gate-front.png',
    production: [312, 320], display: [VISUAL.gate.width, VISUAL.gate.height],
    productionPivot: [156, 164], origin: [.5, .5125], depth: DEPTH.gateFront,
    // The small indicator in the supplied PNG; offsets are relative to its judging pivot.
    statusLampOffset: [27.5, -73.5], headerHeight: 18 },
});

export function queueFactoryAssets(loader, textures) {
  for (const asset of Object.values(FACTORY_ASSETS)) {
    if (!textures.exists(asset.key)) loader.image(asset.key, asset.path);
  }
}

export function factoryTextureErrors(textures) {
  const errors = [];
  for (const asset of Object.values(FACTORY_ASSETS)) {
    if (!textures.exists(asset.key)) { errors.push(`${asset.path}（未読込）`); continue; }
    const source = textures.get(asset.key).getSourceImage();
    const size = [source.naturalWidth ?? source.width, source.naturalHeight ?? source.height];
    if (size.some((value, index) => value !== asset.production[index])) errors.push(`${asset.path}（画像寸法が${size.join('×')}）`);
  }
  return errors;
}

export function hasFactoryTexture(scene, asset) { return Boolean(scene.textures?.exists(asset.key)); }
export function addFactoryBackground(scene) {
  const a = FACTORY_ASSETS.background;
  return scene.add.image(0, 0, a.key).setOrigin(...a.origin).setDisplaySize(...a.display).setDepth(a.depth);
}
export function addFactoryGate(scene, config, lane) {
  const a = FACTORY_ASSETS.gate, placement = gateGeometry(config, lane);
  return scene.add.image(placement.x, placement.y, a.key).setOrigin(...a.origin).setDisplaySize(...a.display).setDepth(a.depth);
}
