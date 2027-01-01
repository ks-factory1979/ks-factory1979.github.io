import { CONFIG } from './config.js';
import { loadProducts } from './data/ProductLoader.js';
import { Storage } from './game/Storage.js';
import { staffRoomEnabled } from './game/BuildMode.js';
import { StaffRoomStorage } from './staffroom/StaffRoomState.js?v=1.4.0';
import { StaffRoomScene } from './scenes/StaffRoomScene.js?v=1.5.0';
import { AudioManager } from './game/AudioManager.js?v=1.2.8';
import { UI, $ } from './UI.js';
import { BootScene } from './scenes/BootScene.js';
import { FactoryAssetsScene } from './scenes/FactoryAssetsScene.js';
import { TitleScene } from './scenes/TitleScene.js?v=1.5.0';
import { GameScene } from './scenes/GameScene.js?v=1.3.1';
import { TutorialScene } from './scenes/TutorialScene.js?v=1.3.1';
import { ResultScene } from './scenes/ResultScene.js?v=1.4.0';
import { installDebug } from './game/DebugTools.js?v=1.3.1';
import { DevSettings } from './game/DevSettings.js?v=1.4.0';

import { applyVisualTheme, PALETTE } from './visuals/visualConfig.js';
import { installLayoutGuide } from './visuals/LayoutGuide.js';
import { installRhythmInspector } from './RhythmInspector.js';

applyVisualTheme();
const ui = new UI();
try {
  const { products, sizes } = await loadProducts();
  const app = { products, sizes, ui, storage: new Storage(), audio: new AudioManager(CONFIG), debug: false };
  if (staffRoomEnabled()) app.staffRoom = new StaffRoomStorage();
  if (app.debug) app.dev = new DevSettings(products, new URLSearchParams(location.search).get('seed') || '20261013');
  ui.bind(app);
  const game = new Phaser.Game({
    type: Phaser.AUTO, parent: 'game', width: CONFIG.width, height: CONFIG.height,
    backgroundColor: PALETTE.cream, pixelArt: true, antialias: false,
    scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
    audio: { noAudio: true }, input: { activePointers: 3 },
    scene: [FactoryAssetsScene, BootScene, TitleScene, TutorialScene, GameScene, ResultScene, StaffRoomScene],
    callbacks: { preBoot: game => game.registry.set('app', app) },
  });
  // Only expose inspection controls when explicitly requested by the URL.
  if (app.debug) { window.factoryDebug = { game, app, get scene() { return ui.scene; } }; installDebug(app); installLayoutGuide(app); installRhythmInspector(app); }
} catch (error) { ui.error(error.message || '工場を開けませんでした。ページを開きなおしてください。'); }
