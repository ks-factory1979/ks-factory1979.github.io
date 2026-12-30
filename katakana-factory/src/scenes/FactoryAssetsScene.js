import { queueFactoryAssets, factoryTextureErrors, FACTORY_ASSETS } from '../visuals/FactoryAssets.js';

// Load the two shared textures before the unchanged product Boot scene.
export class FactoryAssetsScene extends Phaser.Scene {
  constructor() { super('FactoryAssets'); }
  preload() {
    this.app = this.registry.get('app'); this.errors = [];
    document.getElementById('loading-message').textContent = '工場の画像を 読み込み中…';
    this.load.on('loaderror', file => {
      const asset = Object.values(FACTORY_ASSETS).find(a => a.key === file.key);
      this.errors.push(asset?.path ?? file.key);
    });
    queueFactoryAssets(this.load, this.textures);
  }
  create() {
    const errors = this.errors.length ? this.errors : factoryTextureErrors(this.textures);
    if (errors.length) {
      this.app.ui.error(`工場画像を読み込めませんでした（${[...new Set(errors)].join('、')}）。ZIPを展開しなおし、ページを開きなおしてください。`);
      return;
    }
    document.getElementById('loading-message').textContent = '工場の じゅんび中…';
    this.scene.start('Boot');
  }
}
