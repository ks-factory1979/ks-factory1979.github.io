(function () {
  "use strict";
  const app = MapSymbolNinja;
  const tau = Math.PI * 2;
  const clamp = n => Math.max(0, Math.min(1, n));
  const out = t => 1 - (1-t)**3;
  const random = (a,b) => a + Math.random()*(b-a);

  function legacy(s,x,y,options,reduced,light,strength,opacity) {
      const fade = (obj, tween) => {
        obj.setDepth(65).setAlpha(opacity);
        s.tweens.add({ targets: obj, ease: "Quad.easeOut", alpha: 0,
          ...tween, onComplete: () => obj.destroy() });
      };
      if (!light && options.shake) s.cameras.main.shake(75, .0016 * strength * opacity);
      const radius = 42 * strength;
      fade(s.add.circle(x,y,radius,0xffd779,.94), {duration:105, scale:reduced ? 1 : 1.4});
      const ring = s.add.circle(x,y,radius).setStrokeStyle(6,0xffae45,.95);
      fade(ring, {duration:235, scale:reduced ? 1 : 2.25});
      const count = light ? 4 : 12;
      for (let i=0; i<count; i++) {
        const a = (i + Math.random() * .44) * Math.PI * 2 / count;
        const dx = Math.cos(a), dy = Math.sin(a);
        const reach = radius * (reduced ? 1 : 2.2 + Math.random());
        const spark = s.add.rectangle(x+dx*17,y+dy*17,24,7,i%2 ? 0xff7821 : 0xffec8a).setRotation(a);
        fade(spark, { x:x+dx*reach, y:y+dy*reach, scale:.38, duration:190 });
        if (i % 2) continue;
        const smoke = s.add.circle(x+dx*12,y+dy*12,18,i%4 ? 0x606575 : 0x24212c,.83);
        fade(smoke, { x:x+dx*reach*.52, y:y+dy*reach*.52-24, scale:1.65, duration:330 });
      }

  }

  // 放射状の輪郭を炸裂時にだけ作成。Bは尖った火舌、Cは丸い炎の塊。
  function silhouette(s,x,y,spikes,round) {
    const shape = s.add.graphics().setPosition(x,y).setDepth(47);
    const points = [];
    for (let i=0; i<spikes; i++) {
      const a = (i + random(-.12,.12))*tau/spikes;
      const r = random(.72,1.17);
      if (round) {
        for (let j=-4;j<5;j++) {
          const angle=a+j*tau/(spikes*10);
          const dist=r*(.6+.4*Math.sqrt(1-j*j/17));
          points.push({x:dist*Math.cos(angle),y:dist*Math.sin(angle)});
        }
      } else {
        points.push({x:r*Math.cos(a),y:r*Math.sin(a)},
          {x:.36*Math.cos(a+Math.PI/spikes),y:.36*Math.sin(a+Math.PI/spikes)});
      }
    }
    return {shape,points};
  }

  function burst(s,x,y,o,reduced,light,strength,opacity) {
    const heavy = o.visual === "C";
    const scale = strength * (reduced ? .66 : 1);
    const life = Math.min(light ? 520 : 850, heavy ? o.smokeLife : o.smokeLife*.80);
    const count = Math.min(light ? 4 : 12, heavy ? o.smokeCount : Math.ceil(o.smokeCount*.8));
    const cloud = Array.from({length:count}, (_,i) => {
      const a = (i+random(-.32,.32))*tau/count;
      const reach = random(65,123)*scale*o.smokeSpread/100;
      const outer = i%3===2;
      const image = s.add.image(x,y,"smoke_puff_0"+(1+i%3)).setDepth(46).setAlpha(0);
      return {image, a, angle:random(-.72,.72), turn:light ? 0 : random(-.55,.55),
        dx:Math.cos(a)*reach, dy:Math.sin(a)*reach*.76,
        rise:random(35,95)*(heavy ? 1 : .44)*(reduced ? .2 : 1),
        size:random(.48,.82)*scale*o.smokeSize/100*(heavy ? 1 : .72),
        start:random(72,120)+(outer ? 38 : 0), life:life*random(.82,1)};
    });
    const flash = silhouette(s,x,y,12,false);
    const flame = silhouette(s,x,y,heavy ? 9 : 14,heavy);
    const wave = s.add.graphics().setPosition(x,y).setDepth(48);
    const shards = Array.from({length:light ? 4 : heavy ? 9 : 12},(_,i)=>{
      const a=(i+Math.random()*.6)*tau/(light ? 4 : heavy ? 9 : 12);
      const r=random(105,heavy ? 165 : 214)*scale;
      return {dx:Math.cos(a)*r,dy:Math.sin(a)*r,delay:random(26,65),life:random(140,245)};
    });
    if (!light && o.shake) s.cameras.main.shake(heavy ? 98 : 78,.0016*strength*opacity);

    function paint(layer,radius,colors,alpha) {
      const g=layer.shape.clear().setAlpha(alpha*opacity);
      if (alpha<=0) return;
      colors.forEach((color,i)=>{
        const r=radius*(1-i*.27);
        g.fillStyle(color).fillPoints(layer.points.map(p=>({x:p.x*r,y:p.y*r})),true);
      });
    }
    function draw(ms) {
      const f=clamp(ms/85), t=clamp((ms-24)/(heavy ? 205 : 156));
      paint(flash,scale*(heavy ? 98 : 144)*(.6+.4*out(f)),[0xff7b18,0xffdf54,0xfffee0],1-f*f);
      const colors=t<.4 ? [0xff7020,0xffce28,0xfffbd7] :
        t<.72 ? [0xcf3712,0xff8422,0xffdf45] : [0x83271b,0xe7430c,0xff9221];
      paint(flame,scale*o.fireSize*(.2+.88*out(t)),colors,t>0 ? 1-t**3 : 0);

      wave.clear();
      const w=clamp((ms-42)/(heavy ? 195 : 155));
      if (w>0 && w<1 && o.shock) {
        wave.lineStyle(4-2*w,0xffce76,Math.min(1,(1-w)**1.5*opacity*o.shock/100))
          .strokeCircle(0,0,(34+142*out(w))*scale);
      }
      for(const p of shards) {
        const u=clamp((ms-p.delay)/p.life);
        if (!u || u===1) continue;
        const d=out(u), a=d-.24*(1-u);
        wave.lineStyle(5*(1-u)+1,0xff7916,(1-u)*opacity)
          .lineBetween(p.dx*a,p.dy*a,p.dx*d,p.dy*d+10*u*u);
        wave.fillStyle(0xffed9c,(1-u)*opacity).fillCircle(p.dx*d,p.dy*d+10*u*u,3*(1-u));
      }
      for (const p of cloud) {
        const u=clamp((ms-p.start)/p.life);
        const spread=heavy ? .48*out(clamp(u*2.5))+.52*u : out(u);
        const shade=Math.round(150+105*out(u));
        p.image.setPosition(x+p.dx*spread,y+p.dy*spread-p.rise*u)
          .setRotation(p.angle+p.turn*u).setScale(p.size*(.16+.78*out(clamp(u*2.8))+.28*u))
          .setTint(shade*0x010101)
          .setAlpha(opacity*o.smokeAlpha/100*clamp(u*7)*(1-clamp((u-.28)/.72)**1.3));
      }
    }
    draw(0);
    s.tweens.addCounter({from:0,to:life+160,duration:life+160,
      onUpdate:tw=>draw(tw.getValue()),onComplete:()=>{
        for (const p of cloud) p.image.destroy();
        flash.shape.destroy(); flame.shape.destroy(); wave.destroy();
      }});
  }

  function play(s,x,y,o,vfxOptions) {
    try { window.ninjaAudio.play("bomb",o); } catch (error) { console.warn("爆発音",error); }
    const reduced=window.__NINJA_REDUCED_MOTION;
    const vfx=app.EffectPreferences.vfx(vfxOptions);
    const render=o.visual==="A" ? legacy : burst;
    render(s,x,y,o,reduced,reduced || vfx.quality==="low",o.effect/100,vfx.effectOpacity);
  }

  // 調整パネルの背後は停止したまま、独立シーンだけで再生する。
  const key="BombPreview";
  class Preview extends Phaser.Scene {
    constructor(){super({key});}
    create({panel,settings,title,scrollDemo}) {
      this.events.once("shutdown",()=>{panel.style.visibility="";});
      if(title) app.UI.drawBackground(this,{dim:0});
      if (scrollDemo) {
        this.tuning=settings;
        const fx=new app.AwakeningEffects(this);
        this.events.once("shutdown",()=>fx.clear());
        const item=this.add.image(683,440,"awakening_scroll").setDepth(53);
        item.setScale(NINJA_CONFIG.SYMBOL_BASE_SIZE*settings.scroll.size/100/item.width);
        if(scrollDemo==="appear"){
          fx.appear(item);
          this.tweens.add({targets:item,y:310,duration:980,ease:"Quad.easeOut",onUpdate:()=>fx.follow(item,16)});
        } else this.time.delayedCall(250,()=>{item.destroy();fx.awaken(683,440,-.32);});
        this.time.delayedCall(1150,()=>this.scene.stop());
        return;
      }
      this.add.text(683,title ? 88 : 205,settings.bomb.visual+" 型　／　音 "+settings.bomb.sound,{
        fontFamily:app.UI.fontFamily,fontSize:"28px",color:"#ffdf97",stroke:"#08152b",strokeThickness:6
      }).setOrigin(.5).setDepth(90);
      app.BombEffects.play(this,683,400,settings.bomb,settings.vfx);
      this.time.delayedCall(1170,()=>this.scene.stop());
    }
  }

  const buttons='<div class="dev-preview-grid"><button data-test-fx="show">爆発演出テスト</button>'+
    ["A","B","C"].map(k=>'<button data-test-fx="'+k+'">爆発音'+k+'を試聴</button>').join("")+
    '</div><p class="dev-hint">A 現行　B 炸裂　C 爆煙　｜　煙・炎・衝撃波の調整はB・C用</p>';
  async function preview(scene,panel,settings,id,scrollDemo){
    if(!NINJA_CONFIG.DEV_PANEL_ENABLED || panel.style.visibility==="hidden")return;
    const audio=window.ninjaAudio;
    await audio.unlock().catch(()=>false);
    await audio.bombReady;
    if(!panel.isConnected || panel.style.visibility==="hidden")return;
    if(id!=="show")return audio.play("bomb",{...settings.bomb,sound:id});
    if(!scene.scene.get(key))scene.scene.add(key,Preview,false);
    panel.style.visibility="hidden";
    scene.scene.launch(key,{panel,settings,scrollDemo,title:scene.sys.settings.key!=="GameScene"});
    scene.scene.bringToTop(key);
  }
  app.BombEffects={play,buttons,preview};
})();

