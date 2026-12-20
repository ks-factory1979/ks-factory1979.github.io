(function () {
  "use strict";
  const app = MapSymbolNinja;
  const cfg = NINJA_CONFIG;
  // 透過画像内の球の中心と直径。導火線・火花を円判定に含めない。
  const sprite = { x: .484, y: .59, diameter: .72 };

  class BombSystem {
    constructor(scene) {
      this.scene = scene;
      this.rank = scene.rank;
      this.count = 0;
      this.current = null;
      this.configure(scene.tuning.bomb);
      this.waitMs = this.interval();
    }

    configure(settings) {
      const previous = this.settings;
      this.settings = this.scene.tuning.bomb = settings;
      const rank = this.rank;
      const wasEnabled = this.limit > 0;
      this.limit = settings.enabled && ["chunin", "jonin"].includes(rank) ? settings[rank+"Limit"] : 0;
      this.seconds = settings[rank+"Seconds"];
      if (!this.limit) this.clear();
      if (previous && (previous[rank+"Min"] !== settings[rank+"Min"] ||
          previous[rank+"Max"] !== settings[rank+"Max"] || wasEnabled !== (this.limit > 0))) {
        this.waitMs = this.interval();
      }
    }

    interval() {
      if (!this.limit) return Infinity;
      const min = this.settings[this.rank+"Min"];
      return 1000 * (min + Math.random() * (this.settings[this.rank+"Max"] - min));
    }

    showRule() {
      if (!this.limit) return;
      const s = this.scene;
      const panel = s.add.container(683, 563).setDepth(app.Depth.TRANSITION);
      const plate = s.add.graphics().fillStyle(0x08182b, .95).fillRoundedRect(-308,-56,616,112,24);
      plate.lineStyle(3,0xe9b85b).strokeRoundedRect(-308,-56,616,112,24);
      const label = (y, text, size, color) => s.add.text(47, y, text, {
        fontFamily: app.UI.fontFamily, fontSize: size+"px", fontStyle: "bold", color
      }).setOrigin(.5);
      const title = "ばくだんは よけよう！";
      const message = "きると のこりじかんが " + this.seconds + "びょう へるよ";
      panel.add([plate, s.add.image(-242,0,"karakuri_bomb").setDisplaySize(100,100),
        label(-21,title,32,"#ffda78"), label(21,message,25,"#ffffff")]);
      app.UI.announce(title + message);
      return panel;
    }

    // 通常お題の操作時間だけを進める。予約キューや実時間タイマーを持たない。
    update(ms) {
      if (this.current && !this.current.active) this.current = null;
      if (this.count >= this.limit) return;
      // 巻物と同時に期限を迎えた場合も、解消直後の連続放出を避ける。
      if (this.scene.scrolls?.current) {
        this.waitMs = Math.max(700,this.waitMs-ms);
        return;
      }
      this.waitMs -= ms;
      if (this.waitMs <= 0 && !this.spawn(false)) this.waitMs = 180;
    }

    spawn(manual) {
      const s = this.scene;
      if (s.scrolls?.current || (s.scrolls?.pending && !s.scrolls.waitMs)) return false;
      if (manual ? !cfg.DEV_PANEL_ENABLED : this.waitMs > 0) return false;
      if (this.count >= this.limit || this.current?.active || s.ending || s.scoringLocked ||
          s.gamePhase !== app.GamePhase.PLAYING || s.targetPhase !== "active" ||
          s.zoneSystem.isPaused() || s.roundSystem.playedMs < cfg.BOMB_GRACE_MS ||
          s.roundSystem.remainingMs <= cfg.BOMB_LAST_MS || s.hitStopActive ||
          s.tuning.activeMs - s.targetActiveElapsedMs < 1600) return false;
      const cards = s.spawnSystem.getActive();
      if (cards.length >= cfg.MAX_ACTIVE_OBJECTS) return false;
      const launch = this.findLaunch(cards);
      if (!launch) return false;
      const size = this.settings.diameter / sprite.diameter;
      const item = s.add.image(0,0,"karakuri_bomb").setOrigin(sprite.x,sprite.y)
        .setDisplaySize(size,size).setDepth(49);
      item.__bomb = true;
      item.__testBomb = !!manual;
      item.bodyDiameter = this.settings.diameter;
      this.current = s.spawnSystem.launch(item, launch);
      this.count++;
      this.waitMs = this.interval();
      if (!manual && s.economyRun) app.economy.registerBomb(s.economyRun, item);
      return true;
    }

    findLaunch(cards) {
      const s = this.scene;
      const y = cfg.HEIGHT + 82;
      const vy = -Math.sqrt(2 * cfg.GRAVITY * (82 + this.settings.height));
      const gap = (this.settings.diameter + cfg.SYMBOL_BASE_SIZE) / 2 + 24;
      // 同じ重力なら相対速度は一定。飛行中の札に最接近する時点で余白を確認。
      const lanes = [.13,.31,.48,.67,.87];
      const first = Math.floor(Math.random() * lanes.length);
      for (let i = 0; i < lanes.length; i++) {
        const laneRatio = lanes[(first+i) % lanes.length];
        const x = cfg.WIDTH * laneRatio;
        const vx = (.5 - laneRatio) * (220 + Math.random() * 160);
        const near = cards.some(card => {
          if (!card.__flight) return false;
          const dx = card.x - x, dy = card.y - y;
          const ax = card.__flight.vx - vx, ay = card.__flight.vy - vy;
          const t = Math.max(0, Math.min(2.6, -(dx*ax + dy*ay) / (ax*ax + ay*ay || 1)));
          return Math.hypot(dx + ax*t, dy + ay*t) < gap;
        });
        if (!near && !s.waveSystem.queue.some(entry =>
          entry.atMs - s.targetActiveElapsedMs < 350 && Math.abs(entry.launch.laneRatio - laneRatio) < .14)) {
          return { laneRatio, vx, vy, angularVelocity: window.__NINJA_REDUCED_MOTION ? 0 : vx * .003 };
        }
      }
      return null;
    }

    clear() {
      if (this.current?.active) this.scene.spawnSystem.remove(this.current, true);
      this.current = null;
    }

    hit(target) {
      const s = this.scene;
      if (target !== this.current || !target.active || target.__cut || s.zoneSystem.isPaused()) return;
      const run=s.itemRun;
      if(!target.__testBomb && run?.can("bomb_seal") && this.seconds>0 && !s.roundSystem.ended &&
          run.request(target,()=>this.current===target&&target.active&&!target.__cut&&!s.zoneSystem.isPaused()&&
            s.spawnSystem.activeObjects.has(target)&&s.roundSystem.remainingMs>0,
            ok=>this.resolveHit(target,ok)))return;
      this.resolveHit(target,false);
    }

    resolveHit(target,protectedHit) {
      const s=this.scene;
      const { x, y } = target;
      target.__cut = true;
      if(protectedHit){
        app.economy.dismissBomb(s.economyRun,target);
        this.clear();
        s.itemRun.present(x,y);
        s.itemRun.display("封印！　時間とコンボを守った");
        return;
      }
      const state = s.roundSystem.applyPenalty(this.seconds * 1000);
      if (s.economyRun) app.economy.recordBombHit(s.economyRun, target, state.penaltyMs);
      this.clear();
      if (this.settings.resetCombo) {
        s.comboSystem.combo = 0;
        s.comboSystem.lastCorrectAt = -Infinity;
        s._updateComboHud();
      }
      try {
        this.explode(x, y, state.penaltyMs);
      } finally {
        s._applyRoundState(state);
      }
    }

    explode(x, y, ms) {
      const s = this.scene;
      app.BombEffects.play(s, x, y, this.settings, s.tuning.vfx);
      const reduced = window.__NINJA_REDUCED_MOTION;
      const amount = ms < 1 ? "1ミリ秒未満" : Number((ms/1000).toFixed(3))+"秒";
      const label = s.add.text(147,143,"−"+amount,{
        fontFamily:app.UI.fontFamily, fontSize:"36px", fontStyle:"bold",
        color:"#ffcf73", stroke:"#431b13", strokeThickness:7
      }).setOrigin(.5).setDepth(app.Depth.HUD+12);
      s.tweens.add({ targets:label, y:reduced ? 143 : 124, alpha:0, delay:360,
        duration:290, onComplete:()=>label.destroy() });
    }
  }
  app.BombSystem = BombSystem;
})();
