// Role balance is baked into the supplied WAVs. These small mix trims are NOT
// the source manifest's processing gainDb/gainLinear (already applied).
export const SOUND_KEY = 'katakana-factory-sound-v05';
export const SOUND_DEFAULTS = Object.freeze({ muted: false, master: .8, bgm: .30, sfx: .65 });
export const STAFFROOM_MUSIC=Object.freeze({path:'assets/bgm/staffroom_yuugure_loop.flac',duration:64,gain:.88});
export const MUSIC = Object.freeze({ bpm: 160, beatSeconds: .375, barSeconds: 1.5, firstDownbeatSeconds: 0,
  duration: 60, layerLoop: 6, attack: .012, release: .180, layerRatio: 1.5 });
export const SFX = Object.freeze(Object.fromEntries([
  ['perfect', 1, 80], ['good', .95, 70], ['mistake', .9, 60], ['empty_tap', .8, 20],
  ['combo_milestone', .85, 50], ['fever_start', 1, 90], ['fever_end', .9, 80],
  ['order_change', .8, 40], ['game_start', 1, 95], ['game_end', 1, 100],
].map(([id, gain, priority]) => [id, Object.freeze({ path: `assets/sfx/${id}.wav`, gain, priority })])));
export const AUDIO_FILES = Object.freeze({
  title: 'assets/bgm/factory_bgm_160bpm_loop.flac', normal: 'assets/bgm/factory_bgm_160bpm_60s.flac', layer: 'assets/bgm/factory_fever_layer_160bpm.flac',
  ...Object.fromEntries(Object.entries(SFX).map(([id, value]) => [id, value.path])),
});

// Read-only explanation of an existing timing failure, matching ScanJudge's
// development analysis. Never creates a judgement or changes the score.
export function inputSound(event, session) {
  if (event.kind === 'success') return event.grade;
  if (event.kind !== 'failure' || event.reason === 'missed') return null;
  if (event.reason !== 'timing') return 'mistake';
  if (event.analysisReason) return event.analysisReason === 'empty' ? 'empty_tap' : 'mistake';
  const C = session.config;
  const width = C.product.opaqueSize * C.product.scale * Math.max(1, ...Object.values(C.product.overrides));
  const vicinity = Math.max(C.timing.goodMs, (65 + width / 2) / C.belt.speed * 1000);
  return session.items.some(i => i.lane === event.lane && event.time >= i.spawnTime &&
    (!i.judged || i.outcome === 'passed') && Math.abs(event.time - i.gateTime) <= vicinity) ? 'mistake' : 'empty_tap';
}

export const BGM_PARTS=Object.freeze({"assets/bgm/factory_bgm_160bpm_60s.flac":["assets/bgm/factory_bgm_160bpm_60s.flac.part00","assets/bgm/factory_bgm_160bpm_60s.flac.part01","assets/bgm/factory_bgm_160bpm_60s.flac.part02","assets/bgm/factory_bgm_160bpm_60s.flac.part03","assets/bgm/factory_bgm_160bpm_60s.flac.part04","assets/bgm/factory_bgm_160bpm_60s.flac.part05","assets/bgm/factory_bgm_160bpm_60s.flac.part06","assets/bgm/factory_bgm_160bpm_60s.flac.part07","assets/bgm/factory_bgm_160bpm_60s.flac.part08","assets/bgm/factory_bgm_160bpm_60s.flac.part09","assets/bgm/factory_bgm_160bpm_60s.flac.part10"],"assets/bgm/factory_bgm_160bpm_loop.flac":["assets/bgm/factory_bgm_160bpm_loop.flac.part00","assets/bgm/factory_bgm_160bpm_loop.flac.part01","assets/bgm/factory_bgm_160bpm_loop.flac.part02","assets/bgm/factory_bgm_160bpm_loop.flac.part03"],"assets/bgm/factory_fever_layer_160bpm.flac":["assets/bgm/factory_fever_layer_160bpm.flac.part00","assets/bgm/factory_fever_layer_160bpm.flac.part01"],"assets/bgm/staffroom_yuugure_loop.flac":["assets/bgm/staffroom_yuugure_loop.flac.part00","assets/bgm/staffroom_yuugure_loop.flac.part01","assets/bgm/staffroom_yuugure_loop.flac.part02","assets/bgm/staffroom_yuugure_loop.flac.part03"]});
