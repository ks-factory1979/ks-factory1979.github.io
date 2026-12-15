(function () {
  "use strict";
  const defaults = () => ({
    scroll: {...NINJA_CONFIG.SCROLL},
    bomb: { ...NINJA_CONFIG.BOMB },
    activeMs: NINJA_CONFIG.TARGET_ACTIVE_MS,
    noticeMs: NINJA_CONFIG.TARGET_NOTICE_MS,
    waves: NINJA_CONFIG.WAVES.map((wave) => ({ minCards: wave.minCards, maxCards: wave.maxCards })),
    issenChance: NINJA_CONFIG.CLIMAX_ISSEN_CHANCE,
    realtimeSlash: true,
    issenWindowMs: NINJA_CONFIG.ISSEN_WINDOW_MS,
    issenRearmMs: NINJA_CONFIG.ISSEN_REARM_MS,
    criticalCenterRatio: NINJA_CONFIG.CRITICAL_CENTER_RATIO,
    criticalMinSpeed: NINJA_CONFIG.CRITICAL_MIN_SPEED,
    zoneRequiredPoints: NINJA_CONFIG.ZONE_REQUIRED_POINTS,
    zoneDurationMs: NINJA_CONFIG.ZONE_DURATION_MS,
    zoneMaxActive: NINJA_CONFIG.ZONE_MAX_ACTIVE_CARDS,
    zoneVelocityScale: NINJA_CONFIG.ZONE_CARD_SPEED_SCALE,
    zoneIntervalScale: NINJA_CONFIG.ZONE_SPAWN_INTERVAL_SCALE,
    zoneIssenChance: NINJA_CONFIG.ZONE_ISSEN_CHANCE,
    zoneHitStopMs: NINJA_CONFIG.ZONE_HIT_STOP_MS,
    zoneBurstPreset: "standard",
    zoneFlight: {...NinjaCore.ZoneFlight.defaults},
    zoneSpawn: { threeWay: true, bottom: 50, left: 25, right: 25, sideSpeed: 1, angle: 54, height: .90, maxActive: 9 },
    vfx: { mode: "dynamic", quality: "standard", strength: "standard",
      speed: 1, life: 1, gravity: 1, spread: 1, waveDelay: 1 },
    // 演出のみ。公開版ではDEV_PANEL_ENABLED=falseにすると初期値へ戻る。
    special: { criticalTotalMs: 720, criticalHoldMs: 320, criticalEffectAlpha: .51,
      criticalPopScale: 1.08, issenTotalMs: 1000, issenHoldMs: 460,
      issenEffectAlpha: .56, issenEntryDistance: 65, issenExitDistance: 32,
      ringEnabled: true, secondRingEnabled: true, labelScale: 1.05 }
  });
  window.MapSymbolNinja.DevSettings = Object.freeze({ forGame: defaults });
})();
