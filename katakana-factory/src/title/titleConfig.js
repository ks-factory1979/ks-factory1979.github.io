// Title-only assets and layout metadata. Original PNG bytes are kept intact.
export const TITLE_VERSION = '1.4.0';
export const TITLE_ASSETS = Object.freeze({
  background: { path: 'assets/title/title_bg_main.png', size: [1280, 720] },
  logo: { path: 'assets/title/title_logo_katakana_factory.png', size: [2079, 756], crop: [35, 152, 2025, 430] },
  start: { path: 'assets/title/btn_start_base.png', size: [1983, 793], crop: [54, 152, 1876, 444] },
  practice: { path: 'assets/title/btn_practice_base.png', size: [1983, 793], crop: [54, 152, 1876, 444] },
});

export const TITLE_CONVEYOR = Object.freeze({ width: 1280, productSize: 72, slots: 5, speed: 28 });
const PREFERRED_PRODUCTS = ['kf002', 'kf003', 'kf006', 'kf007', 'kf001', 'kf004', 'kf005'];

export function selectTitleProducts(products) {
  const byId = new Map(products.map(product => [product.id, product]));
  const selected = PREFERRED_PRODUCTS.map(id => byId.get(id)).filter(Boolean);
  return selected.length ? selected : products.slice(0, 7);
}

// Percentage crop framing removes transparent padding at display time only.
export function cropStyle(size, [x, y, width, height]) {
  return { width: `${size[0] / width * 100}%`, height: `${size[1] / height * 100}%`,
    left: `${-x / width * 100}%`, top: `${-y / height * 100}%` };
}
