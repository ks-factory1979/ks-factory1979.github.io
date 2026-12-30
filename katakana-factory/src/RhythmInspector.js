export function installRhythmInspector(app) {
  if (!app.debug) return;
  const panel = document.getElementById('dev-panel'), details = document.createElement('details');
  details.id = 'rhythm-inspector';
  details.innerHTML = '<summary>160 BPM・到着の確認</summary><p>描画で中心を通過した最初のフレームを測ります。音の出力遅延とは別です。</p><pre id="rhythm-status">プレイ開始後に表示</pre><button id="rhythm-log-open">到着ログを表示</button><pre id="rhythm-log" hidden></pre>';
  panel.append(details);
  let shownMonitor = null;
  details.querySelector('button').onclick = () => {
    shownMonitor = app.rhythmMonitor;
    const log = details.querySelector('#rhythm-log'); log.hidden = false;
    log.textContent = JSON.stringify(app.rhythmMonitor?.export() ?? { status: 'notStarted' }, null, 2);
  };
  const timer = setInterval(() => {
    if (shownMonitor !== app.rhythmMonitor) {
      shownMonitor = app.rhythmMonitor;
      const log = details.querySelector('#rhythm-log'); log.hidden = true; log.textContent = '';
    }
    if (app.rhythmMonitor) details.querySelector('#rhythm-status').textContent = JSON.stringify(app.rhythmMonitor.snapshot(), null, 2);
  }, 250);
  window.addEventListener('pagehide', () => clearInterval(timer), { once: true });
}
