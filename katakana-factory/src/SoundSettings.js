export function installSoundSettings(app, ui) {
  const $ = id => document.getElementById(id), dialog = $('sound-settings');
  let opener;
  const refresh = () => {
    $('sound-enabled').checked = !app.audio.muted;
    for (const key of ['bgm', 'sfx']) {
      $(`volume-${key}`).value = Math.round(app.audio.settings[key] * 100);
      $(`value-${key}`).textContent = `${$(`volume-${key}`).value}%`;
    }
    ui.sound(app.audio.muted);
  };
  for (const id of ['title-sound-settings', 'pause-sound-settings', 'staff-sound-settings']) $(id).onclick = () => {
    opener = $(id); ui.scene?.pausePlay?.(); refresh(); dialog.showModal();
  };
  $('close-sound-settings').onclick = () => dialog.close();
  dialog.addEventListener('close', () => opener?.focus());
  $('sound-enabled').onchange = () => { void app.audio.unlock(); app.audio.setMuted(!$('sound-enabled').checked); refresh(); };
  for (const key of ['bgm', 'sfx']) $(`volume-${key}`).oninput = () => {
    void app.audio.unlock(); app.audio.setVolume(key, Number($(`volume-${key}`).value) / 100); refresh();
  };
  if (app.debug) {
    const status = document.createElement('details'); status.id = 'audio-inspector';
    status.innerHTML = '<summary>音響の動作確認</summary><pre id="audio-status"></pre>';
    document.getElementById('dev-panel').append(status);
    // Reattach once installDebug has filled its panel. Diagnostics are DOM-visible
    // for manual/browser QA; they do not expose normal record data.
    const timer = setInterval(() => {
      if (!status.isConnected) document.getElementById('dev-panel').append(status);
      status.querySelector('pre').textContent = JSON.stringify(app.audio.diagnostics(), null, 2);
    }, 250);
    window.addEventListener('pagehide', () => clearInterval(timer), { once: true });
  }
  refresh();
}
