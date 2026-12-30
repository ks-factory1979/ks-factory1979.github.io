import { TITLE_CONVEYOR } from './titleConfig.js?v=1.2.4';

// Decorative clock only: never reads or changes a gameplay clock or schedule.
export class TitleConveyor {
  constructor(products, config = TITLE_CONVEYOR) {
    this.products = products; this.config = config; this.distance = 0; this.destroyed = false;
  }
  advance(delta, { hidden = false, reducedMotion = false, suspended = false } = {}) {
    if (!this.destroyed && !hidden && !reducedMotion && !suspended && Number.isFinite(delta))
      this.distance += Math.max(0, Math.min(delta, 100)) * this.config.speed / 1000;
  }
  frame() {
    if (this.destroyed || !this.products.length) return [];
    const { width, productSize, slots } = this.config, span = width + productSize * 2;
    return Array.from({ length: slots }, (_, slot) => {
      const phase = this.distance + (slot + .5) * span / slots;
      const cycle = Math.floor(phase / span);
      return { x: phase % span - productSize, product: this.products[(slot + cycle * slots) % this.products.length] };
    });
  }
  destroy() { this.destroyed = true; this.products = []; }
}
