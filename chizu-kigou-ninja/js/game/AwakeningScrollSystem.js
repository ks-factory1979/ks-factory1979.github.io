(function(){
  "use strict";
  const app=MapSymbolNinja, cfg=NINJA_CONFIG;
  class AwakeningScrollSystem {
    static choose(o,field,value) {
      if(field==="preset") {
        for(const k of ["appear","cut","charge","release"]) o[k+"Sound"]=value;
      } else o[field]=value;
    }

    static controls(game,o) {
      const labels={O:"現行音",A:"神秘・和風",B:"重厚・覚醒",C:"神秘・重厚融合"};
      const keys=Object.keys(labels);
      const same=["cut","charge","release"].every(k=>o[k+"Sound"]===o.appearSound);
      function select(label,field,value) {
        return '<label class="dev-row"><span>'+label+'</span><select data-scroll-choice="'+field+'">'+
          (value?'':'<option selected disabled>個別設定</option>')+
          keys.map(k=>'<option value="'+k+'" '+(value===k?'selected':'')+'>'+k+'　'+labels[k]+'</option>').join("")+'</select></label>';
      }
      const buttons=[["appear","出現通知テスト"],["awaken","覚醒演出テスト"],
        ["sound-appear","出現音を試聴"],["sound-cut","巻物斬撃音を試聴"],["sound-charge","収束音を試聴"],["sound-release","解放音を試聴"],["sound-hit","斬撃から解放"],["sound-all","出現から連続試聴"]];
      const row=list=>'<div class="dev-preview-grid">'+list.map(([id,label])=>
        '<button type="button" data-scroll-test="'+id+'">'+label+'</button>').join("")+'</div>';
      return '<h3>覚醒の巻物</h3>'+(game ?
        '<p class="dev-hint" data-scroll-state>'+game.scrolls.status()+'</p>'+
        row([["fill","内部ゲージを満タンにする"],["spawn","覚醒の巻物を1個出現させる"],["reset","内部ゲージ・巻物状態をリセット"]]) :
        '<p class="dev-hint">強制出現と状態確認は修行中の左下「⚙ 斬撃・音・爆弾・巻物」から。</p>')+
        '<p class="dev-hint">演出・音だけを確認（時間・記録・ゲージは変わりません）</p>'+select("音響プリセット","preset",same?o.appearSound:null)+
        row(keys.map(k=>["sound-"+k,k+" "+labels[k]+"を試聴"]))+
        select("出現","appearSound",o.appearSound)+select("斬撃","cutSound",o.cutSound)+
        select("収束","chargeSound",o.chargeSound)+select("解放","releaseSound",o.releaseSound)+
        row(buttons);
    }

    static async preview(scene,panel,settings,id) {
      if(!cfg.DEV_PANEL_ENABLED) return;
      if(id.startsWith("sound-")){
        await window.ninjaAudio.unlock().catch(()=>false);
        await window.ninjaAudio.scrollReady;
        if (!panel.isConnected) return;
        const name=id.slice(6);
        if(name.length===1) window.ninjaAudio.playScroll(settings.scroll,"all",name);
        else window.ninjaAudio.playScroll(settings.scroll,name);
      } else await app.BombEffects.preview(scene,panel,settings,"show",id);
    }

    constructor(scene) {
      this.s=scene;
      this.fx=new app.AwakeningEffects(scene);
      this.count=0;
      this.current=null;
      this.pending=null;
      this.waitMs=0;
      this.firstMs=this.retryMs=null;
    }

    get state() {
      const zone=this.s.zoneSystem;
      if(zone.isPaused()) return zone.state==="entering" ? "AWAKENING" : "ZONE_"+zone.state.toUpperCase();
      return this.current ? "SCROLL_ACTIVE" : this.pending==="first" ? "READY_WAIT" :
        this.pending==="retry" ? "RETRY_WAIT" : "CHARGING";
    }

    schedule(kind="first") {
      if(this.current || this.pending || !this.s.zoneSystem.ready()) return;
      const o=this.s.tuning.scroll;
      this.pending=kind;
      this.waitMs=Phaser.Math.Between(o[kind+"Min"]*1000,o[kind+"Max"]*1000);
      this[kind+"Ms"]=this.waitMs;
    }

    blocked() {
      const s=this.s;
      if(s.ending || s.scoringLocked || s.gamePhase!==app.GamePhase.PLAYING) return "プレイ時間外";
      if(s.zoneSystem.isPaused()) return "ZONE中・切替中";
      if(s.targetPhase!=="active" || s.tuning.activeMs-s.targetActiveElapsedMs<1500) return "お題切替前後";
      if(s.roundSystem.remainingMs<=cfg.SCROLL_LAST_MS) return "残り5秒以内";
      if(s.bombs.current?.active) return "爆弾飛翔中";
      if(s.spawnSystem.getActive().length>=cfg.MAX_ACTIVE_OBJECTS) return "表示上限";
      if(s.hitStopActive) return "ヒットストップ";
      return "";
    }

    update(ms) {
      if(this.current) {
        if(!this.current.active || (this.current.y>cfg.HEIGHT+this.current.displayHeight*.6 && this.current.__flight?.vy>0)) {
          this.miss();
        } else this.fx.follow(this.current,ms);
        return;
      }
      this.schedule();
      if(!this.pending) return;
      this.waitMs=Math.max(0,this.waitMs-ms);
      if(!this.waitMs && !this.blocked() && !this.s.scene.isPaused()) this.launch();
    }

    launch() {
      const s=this.s, o=s.tuning.scroll;
      if(this.current || !s.zoneSystem.ready() || this.blocked() || s.scene.isPaused()) return;
      const width=cfg.SYMBOL_BASE_SIZE*o.size/100;
      const item=s.add.image(0,0,"awakening_scroll").setDepth(53);
      item.setScale(width/item.width);
      item.__scroll=true;
      item.__testScroll=!!this.forced;
      // 下端が空いている候補から選ぶ。札と同じ放物線で、高さに合わせて重力だけ個別に設定。
      const cards=s.spawnSystem.getActive();
      const lanes=Phaser.Utils.Array.Shuffle([.1,.27,.44,.61,.765]);
      const y=cfg.HEIGHT+width*.3;
      const vy=-((cfg.LAUNCH_VELOCITY_Y_MIN+cfg.LAUNCH_VELOCITY_Y_MAX)/2)*o.speed/100;
      const gravity=vy*vy/(2*(o.height+y-cfg.HEIGHT));
      const speed=Phaser.Math.Between(90,156)*o.speed/100;
      // 既に飛んでいる札との間隔を上昇中の3点で見積もる。
      const free=lane=>cards.every(c=>[.15,.44,.77].every(t=>{
        const dx=lane*cfg.WIDTH-c.x+((lane<.5?speed:-speed)-c.__flight.vx)*t;
        const dy=y-c.y+(vy-c.__flight.vy)*t+.5*(gravity-s.spawnSystem.gravity)*t*t;
        return Math.abs(dx)>width/2+88 || Math.abs(dy)>120;
      }));
      const lane=lanes.find(free) ?? lanes[0];
      const dir=lane<.5 ? 1 : -1;
      const x=cfg.WIDTH*lane, vx=dir*speed;
      const angularVelocity=window.__NINJA_REDUCED_MOTION ? 0 : dir*o.turn*Math.PI/180;
      item.rotation=angularVelocity*vy/gravity;
      this.current=s.spawnSystem.launch(item,{x,y,vx,vy,angularVelocity});
      item.__flight.gravity=gravity;
      this.pending=null;
      this.waitMs=0;
      this.fx.appear(item);
    }

    clear() {
      this.fx.clear();
      if(this.current) this.s.spawnSystem.remove(this.current,true);
      this.current=this.pending=null;
      this.waitMs=0;
    }
    miss() {
      if(!this.current) return;
      this.clear();
      this.schedule("retry");
    }
    hit(item,slash) {
      const s=this.s;
      if(item!==this.current || item.__cut || !s.zoneSystem.ready() || s.roundSystem.ended) return;
      const {x,y}=item,run=s.itemRun;
      const valid=()=>item===this.current && item.active && !item.__cut && s.spawnSystem.activeObjects.has(item)
        && s.zoneSystem.ready() && !s.roundSystem.ended && !s.ending;
      if(!valid())return;
      const enter=great=>{
        if(!valid())return;
        item.__cut=true;
        this.count++;
        this.forced=false;
        s._enterZone(true,great);
        if(great){
          run.display("大覚醒　発動中");
          run.present(x,y);
        } else this.fx.awaken(x,y,slash.angle);
      };
      if(run?.can("awakening") && !item.__testScroll && run.request(item,valid,enter))return;
      enter(false);
    }

    adjust(settings) {
      const s=this.s;
      if(!cfg.DEV_PANEL_ENABLED) return;
      const z=s.zoneSystem;
      const full=z.ready();
      s.tuning.scroll=settings.scroll;
      z.required=s.tuning.zoneRequiredPoints=settings.zoneRequiredPoints;
      z.points=full ? z.required : Math.min(z.points,z.required);
      this.schedule();
    }

    test(action) {
      const s=this.s;
      if(!cfg.DEV_PANEL_ENABLED || s.ending || s.scoringLocked || s.zoneSystem.isPaused()) return false;
      if(action==="reset") {
        this.forced=false;
        this.clear();
        this.firstMs=this.retryMs=null;
        s.zoneSystem.points=0;
        return true;
      }
      if(this.current || (action==="spawn" && this.blocked())) return false;
      this.forced=true;
      s.zoneSystem.points=s.zoneSystem.required;
      this.schedule();
      if(action==="spawn") this.waitMs=0; // パネルを閉じた次の通常更新で1個だけ出す。
      return true;
    }
    status() {
      const z=this.s.zoneSystem;
      const sec=n=>n===null?"―":(n/1000).toFixed(2)+"秒";
      return "内部ゲージ "+z.points+" / "+z.required+"　"+this.state+"　獲得 "+this.count+"個<br>"+
        "初回 "+sec(this.firstMs)+"　再出現 "+sec(this.retryMs)+"　待ち "+sec(this.waitMs)+"<br>"+
        "巻物 "+(this.current?"飛翔中":"なし")+"　延期理由 "+(this.pending ? this.blocked() || "なし":"―");
    }
  }
  app.AwakeningScrollSystem=AwakeningScrollSystem;
})();
