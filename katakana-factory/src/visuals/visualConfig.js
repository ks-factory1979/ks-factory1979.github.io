// Visual dimensions only. Timing, schedules and product scaling remain in CONFIG.
export const PALETTE = Object.freeze({
  cream: '#F3E8CC', beige: '#DCC9A3', wood: '#B88E63',
  green: '#5B6B4F', blueGray: '#6C7480', iron: '#4E555C', brass: '#B08A45',
  orange: '#D8893C', rust: '#9E5B45', sky: '#7FA7A6',
  scan: '#74D1C6', good: '#8FE3D9', perfect: '#C8FFF2',
  ink: '#3E3126', screen: '#314038', paper: '#FFF7E8',
});
export const P = Object.freeze(Object.fromEntries(Object.entries(PALETTE).map(([key, value]) => [key, parseInt(value.slice(1), 16)])));
export const DEPTH = Object.freeze({ background: -10, decor: -9, belt: 0, motion: 1, gateBack: 1.5, product: 2, gateFront: 3, light: 5, feedback: 6 });
export const VISUAL = Object.freeze({
  belt: Object.freeze({ x: 73, width: 1134, top: -61, height: 137, radius: 25,
    surfaceX: 100, surfaceTop: -48, surfaceWidth: 1080, surfaceHeight: 96,
    tile: 44, capWidth: 27, frameTop: 48, frameHeight: 28 }),
  gate: Object.freeze({ width: 156, height: 160, top: -82, footTop: 62,
    aperture: 128, lineTop: -60, lineBottom: 60 }),
  // v0.2.0 CSS percentages, including its large area below each gate for the label.
  tap: Object.freeze({ left: 73, width: 14, height: 25.7, tops: Object.freeze([38.2, 65.3]) }),
  monitor: Object.freeze({ x: 294.4, y: 97.2, width: 581.12, height: 144,
    textLeft: 31.61, textTop: 44.28, textWidth: 517.90, textHeight: 68.64 }),
  feedback: Object.freeze({ dx: -220, dy: -82, fontSize: 24, rise: 8 }),
});

export function gateGeometry(config, lane) {
  const x = config.belt.gateX, y = config.belt.laneY[lane], g = VISUAL.gate;
  return { x, y, left: x - g.width / 2, top: y + g.top, width: g.width, height: g.height,
    apertureLeft: x - g.aperture / 2, apertureRight: x + g.aperture / 2 };
}
export function tapGeometry(config, lane) {
  const t = VISUAL.tap;
  return { x: config.width * t.left / 100, y: config.height * t.tops[lane] / 100,
    width: config.width * t.width / 100, height: config.height * t.height / 100 };
}
export function beltShift(now, speed) { return (now * speed / 1000) % VISUAL.belt.tile; }
export function layoutEnabled(search) {
  const params = new URLSearchParams(search);
  return params.get('debug') === '1' && params.get('layout') === '1';
}
export function applyVisualTheme(root = document.documentElement) {
  for (const [name, color] of Object.entries(PALETTE)) root.style.setProperty(`--factory-${name}`, color);
  for (const [name, key] of Object.entries({ ink: 'ink', paper: 'paper', cream: 'cream', green: 'green', mint: 'scan', yellow: 'orange', rust: 'rust' })) root.style.setProperty(`--${name}`, PALETTE[key]);
  const t = VISUAL.tap;
  root.style.setProperty('--tap-left', `${t.left}%`);
  root.style.setProperty('--tap-width', `${t.width}%`);
  root.style.setProperty('--tap-height', `${t.height}%`);
  t.tops.forEach((top, lane) => root.style.setProperty(`--tap-top-${lane}`, `${top}%`));
}
