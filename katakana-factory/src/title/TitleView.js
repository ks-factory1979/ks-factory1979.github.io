import { TITLE_ASSETS, TITLE_VERSION, TITLE_CONVEYOR, selectTitleProducts, cropStyle } from './titleConfig.js?v=1.4.0';
import { TitleConveyor } from './TitleConveyor.js?v=1.4.0';

export class TitleView {
  constructor(app, root = document.getElementById('title-screen')) {
    this.root = root; this.app = app; this.cleanups = []; this.suspended = false; this.destroyed = false;
    this.model = new TitleConveyor(selectTitleProducts(app.products));
    this.motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    this.products = root.querySelector('.title-products');
    this.slots = Array.from({ length: TITLE_CONVEYOR.slots }, () => {
      const slot = document.createElement('span'); slot.className = 'title-product';
      const image = document.createElement('img'); image.alt = ''; image.draggable = false;
      slot.append(image); return slot;
    });
    this.products.replaceChildren(...this.slots);
    root.querySelector('[data-title-version]').textContent = `v${TITLE_VERSION}`;
    for (const key of Object.keys(TITLE_ASSETS)) this.installAsset(key);
    this.onMotion = () => this.refreshMotion();
    this.motion.addEventListener('change', this.onMotion);
    document.addEventListener('visibilitychange', this.onMotion);
    this.refreshMotion(); this.render();
  }
  installAsset(key) {
    const asset = TITLE_ASSETS[key], image = this.root.querySelector(`[data-title-asset="${key}"]`);
    const holder = image.parentElement;
    if (asset.crop) Object.assign(image.style, cropStyle(asset.size, asset.crop));
    const loaded = () => { image.hidden = false; holder.classList.add('has-art'); };
    const failed = () => { image.hidden = true; holder.classList.remove('has-art'); };
    image.addEventListener('load', loaded); image.addEventListener('error', failed);
    this.cleanups.push(() => { image.removeEventListener('load', loaded); image.removeEventListener('error', failed); });
    if (image.getAttribute('src') !== asset.path) image.src = asset.path;
    if (image.complete) image.naturalWidth ? loaded() : failed();
  }
  refreshMotion() {
    const moving = !this.destroyed && !this.suspended && !document.hidden && !this.motion.matches;
    if (moving !== this.moving) { this.root.classList.toggle('title-moving', moving); this.moving = moving; }
  }
  suspend(value) { this.suspended = value; this.refreshMotion(); }
  update(delta) {
    if (this.destroyed) return;
    this.refreshMotion();
    this.model.advance(delta, { hidden: document.hidden, reducedMotion: this.motion.matches, suspended: this.suspended });
    if (!this.suspended && !document.hidden && !this.motion.matches) this.render();
  }
  render() {
    this.model.frame().forEach(({ x, product }, index) => {
      const slot = this.slots[index], image = slot.firstElementChild;
      slot.style.left = `${Math.round(x) / TITLE_CONVEYOR.width * 100}%`;
      if (slot.dataset.product === product.id) return;
      slot.dataset.product = product.id;
      const bounds = this.app.sizes[product.id].bounds;
      const [left, top, right, bottom] = bounds, width = right - left, height = bottom - top;
      const size = TITLE_CONVEYOR.productSize * width / Math.max(width, height);
      slot.style.width = `${size / TITLE_CONVEYOR.width * 100}%`;
      slot.style.aspectRatio = `${width} / ${height}`;
      Object.assign(image.style, cropStyle([512, 512], [left, top, width, height]));
      image.src = product.image;
    });
  }
  destroy() {
    if (this.destroyed) return;
    this.destroyed = true; this.refreshMotion(); this.model.destroy();
    this.motion.removeEventListener('change', this.onMotion);
    document.removeEventListener('visibilitychange', this.onMotion);
    this.cleanups.forEach(cleanup => cleanup()); this.cleanups = [];
    this.products.replaceChildren(); this.slots = [];
  }
}
