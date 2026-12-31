import { GameClock } from './GameClock.js';
import { SETTINGS_FIELDS, settingsValues, beginPlay } from './DevSettings.js?v=1.3.1';
import { $ } from '../UI.js';
import { arrivalSignature } from './SeededRandom.js';

export async function prepareJsonCopy(value, clipboard) {
  const text = JSON.stringify(value, null, 2);
  try { if (!clipboard?.writeText) throw new Error('Clipboard unavailable'); await clipboard.writeText(text); return { text, copied: true }; }
  catch { return { text, copied: false }; }
}

const escapeHtml = text => String(text).replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]));
const number = value => value == null ? 'データなし' : Number(value).toFixed(1);
const signed = value => value == null ? 'データなし' : `${value > 0 ? '+' : ''}${Number(value).toFixed(1)} ms`;

export function installDebug(app) {
  if (!app.debug) return;
  document.body.classList.add('development');
  const panel = $('dev-panel'); panel.hidden = false;
  $('dev-toggle').hidden = false;
  panel.innerHTML = `
    <header class="dev-heading"><strong>開発モード v0.7.0</strong><small>通常の自己ベストには保存しません</small></header>
    <nav class="dev-tabs"><button id="dev-settings-tab" aria-pressed="true">調整</button><button id="dev-analysis-tab" aria-pressed="false">プレイ分析</button></nav>
    <div id="dev-settings-view">
      <section><h2>次のプレイから適用</h2><p>プレイ中の商品速度・判定幅は変わりません。</p><div id="dev-fields"></div>
        <label class="dev-seed-label" for="dev-seed">固定シード</label><input id="dev-seed" type="text" maxlength="64" spellcheck="false" autocomplete="off">
        <div class="dev-actions"><button id="dev-reset">標準設定に戻す</button><button id="dev-copy-settings">設定をコピー</button><button id="dev-copy-seed">シードをコピー</button></div>
        <p id="dev-validation" role="status"></p>
        <div class="dev-actions"><button id="dev-start" class="dev-primary">この設定で開始</button><button id="dev-replay">同じ配置でもう一度</button></div>
        <p id="dev-replay-help">同一配置は前回のシードを再利用します。</p>
      </section>
      <section><h2>このプレイの固定設定</h2><p id="dev-current-settings">まだプレイしていません。</p><p id="dev-current-seed"></p><p id="dev-comparison" role="status"></p><p id="dev-differences"></p></section>
      <details class="dev-clock"><summary>時計・判定の確認ツール</summary><p>時計を固定して先へ進めます。巻き戻しは行いません。</p><pre id="debug-readout">ゲーム開始後に表示</pre><div class="dev-actions" id="dev-clock-actions"></div></details>
    </div>
    <div id="dev-analysis-view" hidden><section><h2>プレイ分析</h2><p id="dev-analysis-summary">本番プレイ終了後に表示します。</p><button id="dev-copy-analysis" disabled>分析結果をコピー</button><div id="dev-analysis-content"></div></section></div>
    <section id="dev-export-view" hidden><h2>コピー用JSON</h2><p id="dev-copy-status" role="status"></p><textarea id="dev-export-text" readonly rows="8" aria-label="コピー用JSON"></textarea><button id="dev-export-close">JSON表示を閉じる</button></section>
  `;

  for (const field of SETTINGS_FIELDS) {
    const row = document.createElement('div'); row.className = 'dev-field';
    const label = document.createElement('label'); label.htmlFor = `dev-${field.key}`; label.textContent = `${field.label} (${field.unit})`;
    row.append(label);
    const input = document.createElement(field.choices ? 'select' : 'input'); input.id = `dev-${field.key}`;
    if (field.choices) for (const value of field.choices) { const option = document.createElement('option'); option.value = value; option.textContent = `${value} ms`; input.append(option); }
    else { input.type = 'number'; input.min = field.min; input.max = field.max; input.step = field.step; input.inputMode = 'numeric'; }
    input.value = app.dev.pending[field.key]; row.append(input);
    let slider = null;
    if (!field.choices) {
      slider = document.createElement('input'); slider.type = 'range'; slider.min = field.min; slider.max = field.max; slider.step = field.step; slider.value = input.value;
      slider.setAttribute('aria-label', `${field.label}スライダー`); row.append(slider);
    }
    input.oninput = () => { if (slider && input.value !== '') slider.value = input.value; app.dev.update({ [field.key]: input.value === '' ? NaN : Number(input.value) }); refreshValidation(); };
    if (slider) slider.oninput = () => { input.value = slider.value; app.dev.update({ [field.key]: Number(slider.value) }); refreshValidation(); };
    $('dev-fields').append(row);
  }
  $('dev-seed').value = app.dev.seed;
  $('dev-seed').oninput = () => { app.dev.seed = $('dev-seed').value; refreshValidation(); };

  function refreshValidation() {
    const validation = app.dev.validate();
    $('dev-validation').textContent = validation.valid ? `安全性確認済み：${validation.orderCount}注文・正解${validation.targets}個。次回開始時に適用。` : `この設定では商品を配置できません。${validation.errors.join(' ')}`;
    $('dev-validation').classList.toggle('dev-error', !validation.valid);
    const ready = Boolean(app.ui.scene?.scene);
    $('dev-start').disabled = !validation.valid || !ready;
    $('dev-replay').disabled = !validation.valid || !ready || !app.dev.lastRun;
  }
  function showSettings() {
    $('dev-settings-view').hidden = false; $('dev-analysis-view').hidden = true;
    $('dev-settings-tab').setAttribute('aria-pressed', 'true'); $('dev-analysis-tab').setAttribute('aria-pressed', 'false');
    panel.scrollTop = 0;
  }
  function expand() {
    document.body.classList.remove('dev-collapsed');
    $('dev-toggle').textContent = '開発モード v0.7.0 ｜ パネルを閉じる';
    $('dev-toggle').setAttribute('aria-expanded', 'true');
  }
  const ui = {
    report: null, lastReadout: -Infinity,
    ready() { refreshValidation(); },
    showError(message) { expand(); showSettings(); $('dev-validation').textContent = message; $('dev-validation').classList.add('dev-error'); },
    onSession(session, tutorial) {
      this.lastReadout = -Infinity;
      $('debug-readout').textContent = '準備中：新しいセッションを開始しました。';
      const values = settingsValues(session.config);
      $('dev-current-settings').textContent = tutorial ? '練習は標準設定です。' : `${values.speed} px/秒 ｜ ${values.slotMs} ms ｜ 注文 ${values.orderMs} ms ｜ ±${values.perfectMs} / ±${values.goodMs} ms`;
      $('dev-current-seed').textContent = tutorial ? '' : `このプレイのシード：${session.seed} ｜ 配置ID：${session.layoutId}`;
      $('dev-comparison').textContent = tutorial ? '' : session.comparison.label;
      $('dev-comparison').classList.toggle('dev-regenerated', session.comparison.status === 'regenerated');
      $('dev-differences').textContent = tutorial ? '' : (session.comparison.changes.map(c => `${c.label} ${c.from} → ${c.to} ${c.unit}`).join(' / ') || (session.comparison.status === 'retained' ? '設定差なし。完全に同じ配置です。' : ''));
      $('dev-replay-help').textContent = app.dev.lastRun ? `同一配置は前回のシード「${app.dev.lastRun.seed}」を再利用します。` : '同一配置は前回のシードを再利用します。';
      refreshValidation();
      if (this.report) $('dev-analysis-summary').textContent = `現在は別のプレイ中。以下は直近の完了プレイです。シード ${this.report.session.seed} ／ 配置 ${this.report.session.layoutId}`;
    },
    onResult(report) {
      if (!report) return;
      this.report = report; $('dev-copy-analysis').disabled = false;
      $('dev-analysis-summary').textContent = `直近の完了プレイ：シード ${report.session.seed} ｜ 配置 ${report.session.layoutId} ｜ 開発用・通常記録には未保存`;
      this.renderAnalysis();
    },
    readout(scene, now) {
      if (performance.now() - this.lastReadout < 100) return;
      this.lastReadout = performance.now();
      const next = scene.session.items.filter(i => !i.judged && i.isTarget).slice(0, 2);
      $('debug-readout').textContent = `time ${now.toFixed(0)} ms | sprites ${scene.view.sprites.size}\n` + next.map(i => `lane ${i.lane + 1} / ${i.productId} / gate ${(i.gateTime - now).toFixed(0)} ms`).join('\n');
    },
    showAnalysis() {
      expand(); $('dev-settings-view').hidden = true; $('dev-analysis-view').hidden = false;
      $('dev-settings-tab').setAttribute('aria-pressed', 'false'); $('dev-analysis-tab').setAttribute('aria-pressed', 'true');
      this.renderAnalysis();
      panel.scrollTop = 0;
    },
    renderAnalysis() {
      const report = this.report; if (!report) return;
      const { basic: b, timing: t, counts: c } = report;
      const metric = (label, value) => `<div><dt>${escapeHtml(label)}</dt><dd>${escapeHtml(value)}</dd></div>`;
      const rate = t.perfectRate == null ? 'データなし' : `${(t.perfectRate * 100).toFixed(1)}%`;
      const trend = t.meanMs == null ? 'データなし' : t.meanMs < 0 ? '早押し傾向' : t.meanMs > 0 ? '遅押し傾向' : '平均は中心';
      let html = `<h3>基本集計</h3><dl class="dev-metrics">${metric('PERFECT', b.perfect)}${metric('GOOD', b.good)}${metric('正解納品', b.delivered)}${metric('見逃し', b.missed)}${metric('誤商品タップ', c.wrong)}${metric('空タップ', c.empty)}${metric('タイミング失敗', c.timingMiss)}${metric('入力無効（失敗とは別）', c.ignored)}${metric('最大コンボ', b.maxCombo)}${metric('最大PERFECT連続', b.maxPerfectStreak)}${metric('フィーバー発動', b.feverStarts)}${metric('バイト代', `${b.money}円`)}</dl>`;
      html += `<h3>タイミング分析</h3><p>成功納品のみ（${t.count}件）。負＝早い／正＝遅い。PERFECT率＝PERFECT ÷ 成功納品。</p><dl class="dev-metrics">${metric('平均入力差', signed(t.meanMs))}${metric('中央値', signed(t.medianMs))}${metric('傾向', trend)}${metric('早押し / 中心 / 遅押し', `${t.early} / ${t.exact} / ${t.late}`)}${metric('PERFECT率', rate)}</dl>`;
      html += `<div class="dev-timing-bar" aria-label="早押し・中心・遅押しの割合">${[['早', t.early], ['中心', t.exact], ['遅', t.late]].map(([label, count]) => `<span style="flex:${count || .01}" title="${label} ${count}件">${count ? `${label} ${count}` : ''}</span>`).join('')}</div>`;
      html += '<h3>レーン分析</h3><table><thead><tr><th>レーン</th><th>成功</th><th>失敗</th><th>無効</th></tr></thead><tbody>' + report.lanes.map(lane => `<tr><th>${lane.lane === 0 ? '上' : '下'}</th><td>${lane.success}</td><td>${lane.failure}</td><td>${lane.ignored}</td></tr>`).join('') + '</tbody></table><p>失敗＝見逃し＋誤商品＋空タップ＋タイミング失敗。</p>';
      html += '<h3>注文分析</h3><table><thead><tr><th>注文</th><th>正解出現</th><th>成功</th><th>見逃し</th></tr></thead><tbody>' + report.orders.map(order => `<tr><th>${order.index + 1} ${escapeHtml(order.label)}</th><td>${order.correctAppearances}</td><td>${order.success}</td><td>${order.missed}</td></tr>`).join('') + '</tbody></table>';
      const previous = app.dev.results.length > 1 ? app.dev.results.at(-2) : null;
      if (previous) {
        const same = arrivalSignature(previous.schedule) === arrivalSignature(report.schedule);
        html += `<h3>直前のプレイとの比較</h3><p>${same ? '同じ配置IDです。' : '配置が異なります。'} ${escapeHtml(report.session.comparison.label)}</p><table><thead><tr><th>指標</th><th>前回</th><th>今回</th></tr></thead><tbody><tr><th>成功数</th><td>${previous.basic.delivered}</td><td>${b.delivered}</td></tr><tr><th>PERFECT</th><td>${previous.basic.perfect}</td><td>${b.perfect}</td></tr><tr><th>平均入力差 ms</th><td>${number(previous.timing.meanMs)}</td><td>${number(t.meanMs)}</td></tr></tbody></table>`;
      }
      if (report.eventsDropped) html += `<p>イベント明細は4096件まで保持。省略${report.eventsDropped}件。集計値には全件を含みます。</p>`;
      $('dev-analysis-content').innerHTML = html;
    },
  };
  app.devUI = ui;

  async function copy(value) {
    const { text, copied } = await prepareJsonCopy(value, navigator.clipboard);
    $('dev-export-text').value = text; $('dev-export-view').hidden = false;
    if (copied) $('dev-copy-status').textContent = 'JSONをコピーしました。';
    else {
      $('dev-copy-status').textContent = '自動コピーが使えません。下のJSONを選択してコピーしてください。';
      $('dev-export-text').focus(); $('dev-export-text').select();
    }
    $('dev-export-view').scrollIntoView({ block: 'nearest' });
  }
  $('dev-copy-settings').onclick = () => copy(app.dev.exportSettings(app.currentSession));
  $('dev-copy-seed').onclick = () => copy({ nextSeed: app.dev.seed, currentSeed: app.currentSession?.seed ?? null, replaySeed: app.dev.lastRun?.seed ?? null });
  $('dev-copy-analysis').onclick = () => { if (ui.report) copy(ui.report); };
  $('dev-export-close').onclick = () => { $('dev-export-view').hidden = true; };
  $('dev-start').onclick = () => beginPlay(app, app.ui.scene);
  $('dev-replay').onclick = () => beginPlay(app, app.ui.scene, { replay: true });
  $('dev-reset').onclick = () => {
    app.dev.reset();
    for (const field of SETTINGS_FIELDS) {
      $(`dev-${field.key}`).value = app.dev.pending[field.key];
      const slider = $(`dev-${field.key}`).parentElement.querySelector('input[type="range"]'); if (slider) slider.value = app.dev.pending[field.key];
    }
    refreshValidation();
  };
  $('dev-settings-tab').onclick = showSettings;
  $('dev-analysis-tab').onclick = () => ui.showAnalysis();
  $('dev-toggle').onclick = () => {
    const collapsed = document.body.classList.toggle('dev-collapsed');
    $('dev-toggle').textContent = `開発モード v0.7.0 ｜ ${collapsed ? '調整パネルを開く' : 'パネルを閉じる'}`;
    $('dev-toggle').setAttribute('aria-expanded', String(!collapsed));
  };
  function usable() { const s = app.ui.scene; return s?.session && !s.completed ? s : null; }
  function seek(scene, time) {
    const current = scene.counting ? 0 : scene.clock.now();
    if (time < current) { ui.showError('過去の時刻へは移動できません。新しいプレイを開始してください。'); return false; }
    scene.session.markClockManipulated();
    scene.debugTime = time; scene.clock = new GameClock(() => scene.debugTime); scene.clock.origin = 0;
    scene.counting = false; $('countdown').hidden = true; app.ui.hidePause({ restore: false });
    return true;
  }
  const next = (s, offset = 0) => s.session.items.find(i => i.isTarget && !i.judged && i.gateTime + offset >= (s.counting ? 0 : s.clock.now()));
  const buttons = [
    ['次の1秒前', s => { const item = next(s, -1000); if (item) seek(s, item.gateTime - 1000); }],
    ['PERFECT位置', s => { const item = next(s); if (item) seek(s, item.gateTime); }],
    ['GOOD位置', s => { const offset = -(s.session.config.timing.perfectMs + s.session.config.timing.goodMs) / 2; const item = next(s, offset); if (item) seek(s, item.gateTime + offset); }],
    ['10コンボ確認', s => { for (let n = 0; n < 10 && !s.completed; n++) { const item = next(s); if (!item || !seek(s, item.gateTime)) break; s.scan(item.lane); } }],
    ['60秒へ', s => seek(s, s.session.config.durationMs)],
    ['本番をリセット', s => s.startGame()],
  ];
  for (const [label, run] of buttons) {
    const button = document.createElement('button'); button.textContent = label;
    button.onclick = () => { const scene = usable(); if (scene) run(scene); };
    $('dev-clock-actions').append(button);
  }
  refreshValidation();
}
