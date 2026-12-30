import { CONFIG } from '../config.js';
import { VISUAL, gateGeometry, tapGeometry, layoutEnabled } from './visualConfig.js';

export function guideMarkup(C = CONFIG) {
  const b = VISUAL.belt, m = VISUAL.monitor;
  const rect = (x, y, width, height, color, label) => `<rect x="${x}" y="${y}" width="${width}" height="${height}" fill="${color}" fill-opacity=".04" stroke="${color}" stroke-width="2" stroke-dasharray="6 4"/><text x="${x + 5}" y="${y + 16}">${label}</text>`;
  let body = '';
  for (let x = 0; x <= C.width; x += 160) body += `<path d="M${x} 0V720" stroke="#314038" opacity=".15"/><text x="${Math.min(x + 4, 1246)}" y="15">${x}</text>`;
  for (let y = 90; y < C.height; y += 90) body += `<path d="M0 ${y}H1280" stroke="#314038" opacity=".15"/><text x="4" y="${y - 4}">${y}</text>`;
  body += rect(m.x, m.y, m.width, m.height, '#D8893C', '注文 294.4,97.2 / 581.12×144');
  body += `<rect x="${m.x + m.textLeft}" y="${m.y + m.textTop}" width="${m.textWidth}" height="${m.textHeight}" fill="none" stroke="#B08A45" stroke-dasharray="4 4"/>`;
  for (let lane = 0; lane < C.belt.laneY.length; lane++) {
    const a = gateGeometry(C, lane), t = tapGeometry(C, lane), y = a.y;
    body += rect(b.x, y + b.top, b.width, b.height, '#6C7480', `レーン ${lane + 1} / 中心Y=${y}`);
    body += rect(t.x, t.y, t.width, t.height, '#9E5B45', `タップ ${t.width.toFixed(1)}×${t.height.toFixed(2)}`);
    body += `<path d="M0 ${y}H1280" stroke="#7FA7A6" stroke-dasharray="8 4"/>`;
    body += `<path d="M${a.x} ${y - 100}V${y + 97}" stroke="#9E5B45" stroke-width="2"/><circle cx="${a.x}" cy="${y}" r="5" fill="#9E5B45"/><text x="${a.x + 10}" y="${y - 88}">判定中心 ${a.x},${y}</text>`;
    body += rect(a.x - 370, y - 61, 122, 122, '#B08A45', '不透明部分122px目安');
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${C.width} ${C.height}" aria-hidden="true">${body}<text x="18" y="711">1280×720 ｜ 点線＝表示領域 / 赤茶＝入力領域・判定中心 ｜ レイアウト確認専用</text></svg>`;
}

export function installLayoutGuide(app) {
  if (!app.debug) return;
  const overlay = document.createElement('div'); overlay.id = 'layout-guide'; overlay.hidden = !layoutEnabled(location.search);
  overlay.setAttribute('aria-hidden', 'true'); overlay.innerHTML = guideMarkup(); document.getElementById('stage').append(overlay);
  const label = document.createElement('label'); label.className = 'layout-guide-control';
  const input = document.createElement('input'); input.type = 'checkbox'; input.id = 'dev-layout-guide'; input.checked = !overlay.hidden;
  label.append(input, document.createTextNode('レイアウトガイドを表示'));
  document.querySelector('.dev-heading').after(label);
  input.onchange = () => { overlay.hidden = !input.checked; };
}
