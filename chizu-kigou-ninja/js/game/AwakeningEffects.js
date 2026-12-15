(function () {
  "use strict";
  const app = MapSymbolNinja;
  const cfg = NINJA_CONFIG;
  const gold = 0xffca42, white = 0xfff5b8;
  const TAU = Math.PI*2;

  // 公式サンプルの素材は持ち込まず、粒子とオーラで共用する光点を一度だけ描く。
  class AwakeningEffects {
    static prepare(scene) {
      if (scene.textures.exists("scrollLight")) return;
      const tex = scene.textures.createCanvas("scrollLight",64,64);
      const c = tex.getContext();
      const gradient = c.createRadialGradient(32,32,0,32,32,32);
      for (const [r,a] of [[0,1],[.14,.94],[.38,.46],[.72,.12],[1,0]]) {
        gradient.addColorStop(r,"rgba(255,255,255,"+a+")");
      }
      c.fillStyle=gradient;
      c.fillRect(0,0,64,64);
      tex.refresh();
    }

    constructor(scene) {
      this.s = scene;
      this.items = new Set();
      this.timers = new Set();
    }

    get o() { return this.s.tuning.scroll; }
    get count() { return this.light ? Math.min(6,this.o.particles) : this.o.particles; }
    quality() {
      this.reduced = window.__NINJA_REDUCED_MOTION;
      this.light = this.reduced || app.EffectPreferences.vfx(this.s.tuning.vfx).quality === "low";
    }

    keep(obj) { this.items.add(obj); return obj; }
    release(obj) {
      if (!this.items.delete(obj)) return;
      this.s.tweens.killTweensOf(obj);
      if (obj.scene) obj.destroy();
    }
    later(ms,fn) {
      const timer = this.s.time.delayedCall(ms,()=>{this.timers.delete(timer); fn();});
      this.timers.add(timer);
    }
    clear() {
      for (const timer of this.timers) timer.remove(false);
      this.timers.clear();
      if (this.glow) this.s.tweens.killTweensOf(this.glow);
      for (const obj of this.items) this.release(obj);
      this.glow = this.halo = this.trail = this.gleam = null;
      this.filterMode = "";
    }

    sound(name) {
      try { window.ninjaAudio.playScroll(this.o,name); }
      catch (e) { console.warn("巻物の音を再生できません",e); }
    }

    fade(obj, params) {
      this.keep(obj);
      this.s.tweens.add({targets:obj,alpha:0,ease:"Quad.easeOut",...params,
        onComplete:()=>this.release(obj)});
    }

    lightAt(x,y,width,height,color,depth) {
      return this.keep(this.s.add.image(x,y,"scrollLight").setTint(color)
        .setDisplaySize(width,height).setDepth(depth).setBlendMode("ADD"));
    }

    // Phaser Examples: Fire Effects の wisp、Move To、Explode Emitter。
    particles(x,y,config,depth=48) {
      return this.keep(this.s.add.particles(x,y,"scrollLight",{
        emitting:false, maxParticles:this.count, blendMode:"ADD",
        color:[0xfffeeb,0xffdf67,0xffa61e],colorEase:"quart.out",
        scale:{start:.43,end:0,ease:"sine.in"}, ...config
      }).setDepth(depth));
    }

    rim() {
      const o=this.o;
      const edge=this.keep(this.s.add.graphics().setDepth(830).setAlpha(0));
      const size=this.light ? 32 : 48, step=this.light ? 4 : 2;
      for(let d=0;d<size;d+=step){
        const w=cfg.WIDTH-2*d, h=cfg.HEIGHT-2*d;
        edge.fillStyle(gold,.81*(1-d/size)**2)
          .fillRect(d,d,w,step).fillRect(d,d+h-step,w,step)
          .fillRect(d,d+step,step,h-2*step).fillRect(d+w-step,d+step,step,h-2*step);
      }
      this.s.tweens.add({targets:edge,alpha:o.edge/100*(this.reduced?.58:1),
        duration:o.edgeMs/2,yoyo:true,ease:"Sine.easeInOut",onComplete:()=>this.release(edge)});
    }

    appear(item) {
      this.clear();
      this.quality();
      const s=this.s, o=this.o;
      this.sound("appear");
      this.rim();
      const burst=this.particles(item.x,Math.min(item.y,cfg.HEIGHT-10),
        {angle:{min:198,max:342},speed:{min:140,max:530},lifespan:340});
      burst.explode(this.count);
      this.later(380,()=>this.release(burst));
      const width=item.displayWidth;
      this.halo=this.lightAt(item.x,item.y,width*1.85,width*1.22,gold,48);
      const opacity=.58*o.aura/100;
      this.halo.setAlpha(opacity);
      if(o.pulse && !this.reduced) s.tweens.add({targets:this.halo,alpha:opacity*.52,
        duration:470,yoyo:true,repeat:-1,ease:"Sine.easeInOut"});
      this.filterMode="sprite";
      if(!this.light && s.game.renderer.type===Phaser.WEBGL && item.enableFilters) {
        try {
          item.enableFilters();
          const list=item.filters?.internal;
          if(list?.addGlow) {
            const power=1.7*o.aura/100;
            this.glow=list.addGlow(gold,power,0,1,false,.1,8);
            this.glow.setPaddingOverride(null);
            if(o.pulse) s.tweens.add({targets:this.glow,outerStrength:power*1.65,
              duration:470,yoyo:true,repeat:-1,ease:"Sine.easeInOut"});
            this.filterMode="glow";
          }
          if(list && o.shine && Phaser.Actions.AddEffectShine) {
            Phaser.Actions.AddEffectShine(item,{direction:-.32,radius:.16,
              colorFactor:[.64,.52,.22,1],duration:890,repeatDelay:390,ease:"Quad.inout"});
            this.filterMode+="+shine";
          }
        } catch (_) { /* 発光スプライトだけでも識別できる。 */ }
      }
      if(o.shine && !this.light && !this.filterMode.includes("shine")) {
        this.gleam=this.lightAt(item.x,item.y,16,65,white,55).setRotation(.26);
      }
      if(o.trail) this.trail=this.particles(0,0,{lifespan:this.light?175:310,
        speed:{min:12,max:80},angle:{min:50,max:130},scale:{start:.46,end:0,ease:"sine.in"}});
      this.nextSpark=0;
    }

    follow(item,ms) {
      this.halo?.setPosition(item.x,item.y).setRotation(item.rotation);
      if(this.gleam) {
        const t=(this.s.time.now%1080)/1080;
        this.gleam.setPosition(item.x+(t-.5)*item.displayWidth*.8,item.y).setAlpha(.7*Math.sin(t*Math.PI));
      }
      if(this.trail && (this.nextSpark-=ms)<=0) {
        this.nextSpark=320/this.count;
        this.trail.emitParticleAt(item.x+Phaser.Math.Between(-26,26),item.y,1);
      }
    }

    awaken(x,y,angle) {
      this.clear();
      this.quality();
      const s=this.s, n=this.count;
      this.sound("hit");
      const slash=this.lightAt(x,y,255,19,white,862).setRotation(angle);
      this.fade(slash,{duration:154});
      const core=this.lightAt(x,y,54,54,gold,860);
      s.tweens.add({targets:core,scale:2.5,duration:105,ease:"Quad.easeIn"});
      const radius=this.reduced?65:152;
      const inward=this.particles(x,y,{moveToX:0,moveToY:0,lifespan:110,
        scale:{start:.38,end:.13}},861);
      for(let i=0;i<n;i++) {
        const a=TAU*i/n, r=radius*(.65+.35*Math.random());
        inward.emitParticleAt(r*Math.cos(a),r*Math.sin(a),1);
      }
      this.later(110,()=>{
        this.release(inward);
        this.fade(core,{duration:170,scale:3.6});
        const wave=s.add.circle(x,y,36).setStrokeStyle(2,white,.98).setDepth(861);
        this.fade(this.lightAt(x,y,185,185,gold,858),{scale:6,duration:210});
        this.fade(wave,{scale:this.reduced?2:5.5,duration:210});
        const rays=s.add.graphics().setPosition(x,y).setDepth(859);
        for(let i=0;i<n;i++){
          const a=i*TAU/n, r=radius*(.42+Math.random()*.6);
          const dx=Math.cos(a), dy=Math.sin(a), w=i%3?1.7:3.6;
          rays.fillStyle(i%2?gold:white,.86)
            .fillTriangle(18*dx-w*dy,18*dy+w*dx,18*dx+w*dy,18*dy-w*dx,r*dx,r*dy);
        }
        this.fade(rays,{scale:1.65,duration:168});
        const burst=this.particles(x,y,{speed:{min:320,max:this.reduced?400:975},
          lifespan:240,scale:{start:.58,end:0}},862);
        burst.explode(n);
        this.later(265,()=>this.release(burst));
      });
    }
  }
  app.AwakeningEffects=AwakeningEffects;
})();
