export class BootScene extends Phaser.Scene {
  constructor() { super('Boot'); }
  preload() {
    this.app = this.registry.get('app'); this.errors = [];
    this.load.on('progress', progress => { document.getElementById('load-progress').value = progress; });
    this.load.on('loaderror', file => this.errors.push(file.key));
    for (const product of this.app.products) this.load.image(product.id, product.image);
  }
  create() {
    if (this.errors.length) this.app.ui.error(`商品画像を読み込めませんでした（${this.errors.join(', ')}）。ページを開きなおしてください。`);
    else this.scene.start('Title');
  }
}
