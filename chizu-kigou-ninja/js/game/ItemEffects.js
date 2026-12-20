// Phase2-D.0 adopted presets only. Times are relative to the confirmed game event.
MapSymbolNinja.ItemFX={items:{"tB": {"id": "time_seal"}, "sA": {"id": "substitution"}, "bB": {"id": "bomb_seal"}, "vA": {"id": "true_sight"}, "aC": {"id": "awakening"}},cues(k,p){
 const h=p.pre,m=p.offset;
 let peak,notes,end;
 switch(k[0]){
 case "t":peak=h+34; notes=[["frost",0,1],["wave",peak+m,1],["chips",3000,.95]];end=3000;break;
 case "s":peak=h+28;notes=[["puff",0,1],["knock",peak+m+p.wood,1.08],["leaf",peak+355,.82]];end=peak+p.release+260;break;
 case "b":peak=h+Math.round(43000/p.pull);notes=[["catch",0,1],["vortex",Math.max(0,peak-430),1],["seal",peak+m,1.16]];end=peak+p.release;break;
 case "v":peak=h+Math.round(60*100/p.scan);notes=[["ting",peak+m,1.13]];end=Infinity;break;
 case "a":peak=h+p.appear+p.gather+85;notes=[["Ccut",0,.86],["veil",h,1],["rise",peak-396,.62],["drum",peak+m+p.drum,.97],["Crelease",peak+m,1.17],["stars",peak+126,.77]];end=peak+12000;break;
 }
 notes.forEach(n=>n[1]=Math.max(0,n[1]));
 return {peak,notes,end,finish:end+p.tail};
}};
(function(D){
"use strict";
const TAU=Math.PI*2,clamp=t=>Math.min(1,Math.max(0,t)),out=t=>1-(1-clamp(t))**3;
const gold=0xffdd78,ice=0x7be6ff,jade=0x67ffcd,purple=0xc693ff,white=0xfff9df;
const palette={t:ice,s:0xff9465,b:purple,v:gold,a:jade};
class ItemEffectManager {
 constructor(scene){
  const s=this.s=scene;
  MapSymbolNinja.AwakeningEffects.prepare(s);
  this.bg=s.add.rectangle(683,384,1366,768,0).setDepth(1).setAlpha(0);
  this.back=s.add.graphics().setDepth(4);
  this.g=s.add.graphics().setDepth(62);
  this.objects=[];this.emitters=[];this.trails=new Map();
  this.flash=s.add.image(683,384,"scrollLight").setDepth(8).setBlendMode("ADD").setAlpha(0);
  this.aura=s.add.image(683,384,"zone_world_zone_edge_aura").setDisplaySize(1366,768).setDepth(5).setBlendMode("ADD").setAlpha(0);
  this.lines=s.add.image(683,384,"zone_world_zone_speed_lines").setDisplaySize(1366,768).setDepth(6).setBlendMode("ADD").setAlpha(0);
  this.label=scene.add.text(683,176,"",{fontFamily:MapSymbolNinja.UI.fontFamily,fontSize:"44px",fontStyle:"bold",color:"#fff4c7",stroke:"#071023",strokeThickness:7}).setOrigin(.5).setDepth(120).setAlpha(0);
 }
 image(x,y,k,w,z=65,add=false){
  const im=this.s.add.image(x,y,k).setDepth(z);im.setScale(w/im.width);
  if(add)im.setBlendMode("ADD");
  this.objects.push(im);return im
 }
 text(x,y,msg,a=1,c="#fff2bc",size=44){
  const t=this.label;
  if(t.text!==msg)t.setText(msg);
  if(t.style.color!==c)t.setColor(c);
  t.setPosition(Math.max(169,Math.min(1197,x)),Math.max(143,Math.min(633,y))).setAlpha(clamp(a)).setScale(size/44);
 }
 reset(){
  for(const e of this.emitters)e.destroy();
  this.emitters.length=0;this.trails.clear();
  for(const im of this.objects)im.destroy();
  this.objects.length=0;this.orbit=null;
  this.bg.setAlpha(0);this.flash.setAlpha(0);this.aura.setAlpha(0);this.lines.setAlpha(0);this.label.setAlpha(0);
  this.g.clear();this.back.clear();this.started=false;
  this.colorTween?.remove();this.colorTween=null;
 }
 start(key,x,y,p,cue,normal){
  this.reset();
  const s=this.s;
  Object.assign(this,{key,x,y,p,cue,normal,started:true,t:0,prev:-1,kind:key[0],a:key[1]==="A",b:key[1]==="B",color:palette[key[0]],reduced:s.itemRun.reduced,light:s.itemRun.light});
  this.intensity=p.power/100*(s.itemRun.light?.69:s.itemRun.clear?.8:1);
  this.n=Math.max(3,Math.round(p.count*(s.itemRun.light?.32:s.itemRun.clear?.6:1)));
  this.fade=1;this.tint=0;
  const C=Phaser.Display.Color,from=C.ValueToColor(0x061221),to=C.ValueToColor(this.color);
  this.colorTween=s.tweens.addCounter({from:0,to:100,duration:p.pre,ease:"Sine.easeInOut",onUpdate:tw=>{
    const c=C.Interpolate.ColorWithColor(from,to,100,tw.getValue());this.tint=C.GetColor(c.r,c.g,c.b);
  }});
  if(!normal){
   this.emblem=this.image(x,y,D.items[key].id,140,74).setAlpha(0);
   if(this.kind==="a"||this.kind==="t")this.shine(this.emblem);
   this.burst=this.particles({speed:{min:75,max:435*p.speed/100},gravityY:170,lifespan:p.trail+160},this.n);
  }
  D.effects[this.kind].begin(this);this.draw(0)
 }
 shine(im){
  if(this.s.game.renderer.type!==Phaser.WEBGL||this.light)return;
  try{
   im.enableFilters();
   let glow=im.filters.internal.addGlow(this.color,1.4*this.p.light/100,0,1,false,.1,7);
   glow.setPaddingOverride(null);
   const v=(this.p.shine??80)/100;
   if(v>0)Phaser.Actions.AddEffectShine(im,{direction:-.52,radius:.13,colorFactor:[v,.79*v,.32*v,1],ease:"Quad.inout",duration:420,repeatDelay:620});
  }catch(_){/* 光点も同時に描く */}
 }
 particles(options,n=this.n,z=67){
  const p=this.p;
  const e=this.s.add.particles(0,0,"scrollLight",{
   emitting:false,blendMode:"ADD",color:[white,this.color],colorEase:"quart.out",
   scale:{start:.45*p.size/100,end:0,ease:"sine.in"},alpha:{start:clamp(this.intensity),end:0},
   ...options,maxParticles:n,maxAliveParticles:n
  }).setDepth(z);
  e.timeScale=1;this.emitters.push(e);return e
 }
 converge(target,x,y,r,life,n=this.n){
  const op=k=>({onEmit:()=>target[k],onUpdate:()=>target[k]});
  const e=this.particles({moveToX:op("x"),moveToY:op("y"),lifespan:life,scale:{start:.32*this.p.size/100,end:.15}},n,57);
  for(let i=0;i<n;i++){const a=TAU*i/n,R=r*(.65+.35*Math.sin(8*i));e.emitParticleAt(x+R*Math.cos(a),y+R*Math.sin(a),1)}
  return e
 }
 follow(im,n){
  const e=this.particles({follow:im,emitting:true,frequency:Math.max(20,this.p.trail/n),lifespan:this.p.trail,speed:80*this.p.speed/100,
   angle:{onEmit:()=>Phaser.Math.RadToDeg(im.rotation+Math.PI)+16*Math.sin(this.t*.08)}},n,45);
  this.trails.set(im,e)
 }
 ring(n,r,x=this.x,y=this.y){
  const orbs=Array.from({length:n},()=>this.image(x,y,"scrollLight",56,68,true).setTint(gold));
  Phaser.Actions.PlaceOnCircle(orbs,new Phaser.Geom.Circle(x,y,r));
  this.orbit={orbs,x,y};
 }
 rotate(x,y,r,speed,a){
  const o=this.orbit;
  Phaser.Actions.IncXY(o.orbs,x-o.x,y-o.y);o.x=x;o.y=y;
  Phaser.Actions.RotateAroundDistance(o.orbs,o,speed*this.dt*(this.reduced?.12:1),Math.max(.5,r));
  for(const im of o.orbs){im.setAlpha(clamp(a));this.star(im.x,im.y,8*this.p.size/100,white,a)}
 }
 star(x,y,r,c=white,a=1){
  const g=this.g;g.fillStyle(c,clamp(a)).fillTriangle(x-r,y,x,y-r*.22,x+r,y).fillTriangle(x-r,y,x,y+r*.22,x+r,y)
   .fillTriangle(x,y-r*1.5,x-r*.21,y,x,y+r*1.5).fillTriangle(x,y-r*1.5,x+r*.21,y,x,y+r*1.5);
 }
 poly(x,y,r,n,angle,c,a,w=2,fill=0){
  const g=this.g;g.beginPath();
  for(let i=0;i<n;i++){let theta=angle+TAU*i/n;g[i?"lineTo":"moveTo"](x+r*Math.cos(theta),y+r*Math.sin(theta))}
  g.closePath();if(fill)g.fillStyle(c,clamp(fill)).fillPath();
  g.lineStyle(w,c,clamp(a)).strokePath()
 }
 wave(x,y,r,t,c,w=4,alpha=1){
  if(t<0||t>=1)return;
  const a=(1-t)**1.35*alpha,R=(.12+.88*out(t))*r*this.p.radius/100;
  this.g.lineStyle(w*4,c,.16*clamp(a)).strokeCircle(x,y,R).lineStyle(w,c,clamp(a)).strokeCircle(x,y,R)
 }
 halo(x,y,w,a,c=this.color){
  this.flash.setPosition(x,y).setDisplaySize(w,w).setTint(c).setAlpha(clamp(a*this.p.light/100*this.intensity));
 }
 emblemAt(x,y,w,a,rotation=0){
  let im=this.emblem;im.setPosition(x,y).setRotation(rotation).setScale(Math.max(0,w)/im.width).setAlpha(clamp(a))
 }
 once(at){return this.prev<at&&this.t>=at}
 draw(t){
  if(!this.started)return;
  const {cue,p,x,y}=this;
  this.t=t;this.dt=t-Math.max(this.prev,0);
  const f=this.fade=this.kind==="v"?1:clamp((cue.finish-t)/p.tail);
  this.g.clear().setAlpha(clamp(this.intensity*f));this.back.clear().setAlpha(f);this.label.setAlpha(0);
  this.flash.setAlpha(0);this.emblem?.active&&this.emblem.setAlpha(0);
  this.bg.setFillStyle(this.normal?0x15213c:this.tint).setAlpha(p.dark/100*.43*f*clamp(t/p.pre));
  const z=(t-cue.peak)/p.release;
  if(!this.normal&&this.once(cue.peak)&&this.kind!=="b")this.burst.explode(this.n,this.kind==="a"?683:x,this.kind==="a"?362:y);
  const v=this.light?0:clamp(1-z*2)*(z>=0?p.shake*.026:0);
  if(v>0&&this.once(cue.peak)) this.s.cameras.main.shake(Math.round(p.release/2),v/1366,false);
  D.effects[this.kind].paint(this,t,z);
  this.prev=t;
 }
}
Object.assign(D,{ItemEffectManager,clamp,out,TAU,gold,ice,jade,purple,white});
})(MapSymbolNinja.ItemFX);
(function(D){
"use strict";
const {TAU,clamp:C,out:E,gold,ice,jade,purple,white}=D,{sin,cos,PI}=Math;
const ramp=(t,d)=>C(t/d);
function corners(f,c,r,color,v,w,full){
 const g=f.g;
 // 局所座標で縁と四隅を描く。記号の内側は塗らない。
 const a=cos(c.rotation),b=sin(c.rotation);
 const line=(x,y,u,h)=>g.lineBetween(c.x+a*x-b*y,c.y+b*x+a*y,c.x+a*u-b*h,c.y+b*u+a*h);
 for(const i of [-1,1])for(const j of [-1,1]){
  if(full){
   g.lineStyle(w*3,color,.22*C(v));line(i*r,0,i*r,j*r);line(0,j*r,i*r,j*r);
   g.lineStyle(w,color,C(.87*v));line(i*r,0,i*r,j*r);line(0,j*r,i*r,j*r)
  }
  g.lineStyle(w+2,white,C(v));line(i*r,j*r*.68,i*r,j*r);line(i*r*.68,j*r,i*r,j*r);
 }
}
function smoke(f,n){
 f.cloud=Array.from({length:n},(_,i)=>f.image(f.x,f.y,"smoke_puff_0"+(i%3+1),115,60).setAlpha(0));
}
function plume(f,t,d,spread,side=false){
 const {x,y,cloud}=f;
 cloud.forEach((im,i)=>{
  const u=C((t-17*(i%4))/d),theta=TAU*i/cloud.length;
  const dx=(side?(i%2?1:-1)*(.5+.5*Math.abs(cos(theta))):cos(theta))*spread;
  im.setPosition(x+dx*E(u),y+sin(theta)*spread*E(u)*(side?.27:.72)-65*u)
    .setScale((55+(i%3)*25+113*u)/im.width).setRotation(theta+.5*u)
    .setAlpha(C(6*u)*C((1-u)*2)*.87).setBlendMode(f.kind==='s'&&f.a?'ADD':'NORMAL');
 })
}
function fire(f,x,y,r,u){
 if(u>=1||r<=0)return;
 // BombEffects C の3色の炎と時間差のある破片を、内壁に収まる極座標で再描画。
 const g=f.g,colors=u<.38?[0xff7020,0xffce28,0xfffbd7]:[0xcf3712,0xff8422,0xffdf45];
 for(let j=0;j<3;j++){
  g.fillStyle(colors[j],C((1-u)*2)).beginPath();
  for(let i=0;i<32;i++){
   const a=i*TAU/32,R=r*(1-j*.28)*(i%2?.61:.91+.09*cos(i*7+u*8));
   g[i?"lineTo":"moveTo"](x+R*cos(a),y+R*sin(a));
  }
  g.closePath().fillPath()
 }
}
function seal(f,x,y,r,t,a,c){
 f.poly(x,y,r,8,PI/8-t,c,a,3,.06*a);
 f.poly(x,y,r*.92,8,PI/8+t,c,a*.7,1.5);
 f.g.lineStyle(2,c,a*.8).strokeCircle(x,y,r*.77);
 for(let i=0;i<8;i++){
  const v=i*PI/4-t,cs=cos(v),sn=sin(v);
  f.poly(x+cs*r*.84,y+sn*r*.84,r*.05,4,v,gold,a,2);
 }
}
const time={
 begin(f){},
 paint(f,t,z){
  const {p,a,x,y,s,g}=f,enter=E(t/p.pre),off=C((t-3000)/p.tail),opacity=f.fade*p.still/100;
  f.bg.setFillStyle(f.tint).setAlpha((.03+p.blue*.0013)*f.fade*enter);
  f.halo(x,y,440,opacity*.63*(1-C(z)));
  const u=E((t-f.cue.peak)/p.release),ix=x+(683-x)*u,iy=y+(168-y)*u;
  f.emblemAt(ix,iy,enter*(200-106*u),f.fade);
  f.wave(x,y,a?280:876,t/(a?540:750)*p.wave/100,ice,a?3:7);
  if(!a)f.wave(x,y,690,(t-155)*p.wave/71000,white,2);
  if(!off)g.lineStyle(5,ice,.96).beginPath().arc(ix,iy,55+46*(1-u),-PI/2,TAU*(1-t/3000)-PI/2,false).strokePath();
  for(const c of s.spawnSystem.getActive()){
   if(!c.symbolData&&!c.__bomb)continue;
   const r=c.__bomb?c.displayWidth*.39:c.displayWidth*.54;
   if(c.__bomb)g.lineStyle(3,ice,opacity).strokeCircle(c.x,c.y,r);
   else corners(f,c,r,ice,opacity,a?2:4,!a);
   const n=f.light?3:a?5:9;
   for(let i=0;i<n;i++){
    const b=i*TAU/n+t*(f.reduced?0:.00029),d=r+10+sin(i+3*t*.001)*6+off*97*p.thaw/100;
    f.star(c.x+d*cos(b),c.y+d*sin(b),(a?3:6)*(1+off)*p.size/100,white,opacity);
   }
  }
  if(off)f.wave(683,168,224,off,ice,4,p.thaw/100);
  f.text(683,241,off?"解除！":"時封じ　"+((3000-t)/1000).toFixed(1)+" 秒",u*f.fade,"#c3f5ff",30)
 }
};
const sub={
 begin(f){smoke(f,f.light?Math.min(4,f.p.smoke):f.p.smoke);f.log=f.image(f.x,f.y,"itemLog",160,71).setAlpha(0)},
 paint(f,t,z){
  const {p,x,y,a,g}=f,u=C((t-f.cue.peak)/(p.release+340)),r=E(t/p.pre);
  plume(f,t,a?528:686,a?149:229,!a);
  const l=1-C((t-210)/450);
  f.halo(x,y,414,l*.7,0xffad68);
  f.wave(x,y,a?185:281,t/494,a?white:0xff6342,4);
  const theta=TAU*u,dx=a?90*u:43*u,dy=-p.jump*sin(PI*u)+u*u*124;
  f.log.setPosition(x+dx,y+dy).setScale(p.log*1.97/f.log.width*(.54+.46*E(u*4)))
    .setRotation((f.reduced?0:u*p.spin*PI/180)-.31).setAlpha(C((t-f.cue.peak+49)/89)*(1-u**4));
  f.emblemAt(x-96,y-82,110*r,l,-.4);
  for(let i=0;i<7;i++){
   const b=theta*.29+i*.92,ix=x+cos(b)*206*E(u),iy=y+sin(b)*121+u*82;
   g.fillStyle(i%2?0xbdd947:0x67a94d,sin(PI*u)).fillTriangle(ix,iy,ix+19*cos(b),iy+15*sin(b),ix-7*sin(b),iy+7*cos(b))
  }
  f.text(x,y-169,"身代わり！",r*f.fade,"#ffefb4",42)
 }
};
const bomb={
 begin(f){
  const {p,a,x,y}=f;

  f.ring(f.light?4:p.orbs,p.shield);
  f.sigil=f.image(x,y,"zone_world_zone_ninjutsu_seal",225,51,true).setTint(0xaa65ff);
  if(!a)f.converge(f,x,y,p.shield,f.cue.peak);
 },
 paint(f,t,z){
  const {p,x,y,a,g,normal}=f;
  const on=E(t/p.pre),collapse=a?1:1-C((t-p.pre)/(f.cue.peak-p.pre))**1.65;
  const k=t*.00145*p.turn/100*(f.reduced?.12:1),bounce=a?.075*sin(PI*C(z)):0;
  const r=p.shield*(.38+.62*on)*(.18+.82*collapse)*(1+bounce);
  const l=C(1-Math.max(0,z-.64)),alpha=l*f.fade;
  f.halo(x,y,4*r,.83*alpha);
  f.sigil.setDisplaySize(1.7*r,1.7*r).setAlpha(.68*alpha).setRotation(-k*1.6);
  f.poly(x,y,r,8,PI/8,0x7631de,.8*l,10,.22*l);
  for(let i=0;i<p.layers;i++)seal(f,x,y,r*(1-i*.115),i?k*(i%2?-1:1):0,l/(i+1),i?gold:0xead7ff);
  f.rotate(x,y,r*.93,.0026*p.turn/100,l);
  const u=C((t-24)/(f.cue.peak+105)),impact=C(t/f.cue.peak);
  const R=Math.min(.866,.81*p.fire/100)*r;
  fire(f,x,y,R*(a?E(impact):E(t/140)*.72),u);
  for(let i=0;i<f.n;i++){
   const q=i*TAU/f.n+k*(a?.5:2+3*impact),d=R*(.68+.31*sin(19*i)**2)*E(t*.007*p.speed/100);
   const len=Math.min(.45,p.trail/1180),b=a?.012:len;
   const m=a?d*(1-.3*p.pull/180):d*.82;
   g.lineStyle(2.4,0xffcb65,l).lineBetween(x+cos(q)*d,y+sin(q)*d,x+cos(q-b)*m,y+sin(q-b)*m);
   f.star(x+cos(q)*d,y+sin(q)*d,5*p.size/100,white,l);
  }
  if(z>=0){
   f.wave(x,y,a?r*.68:123,z,purple,4);
   const appear=E(z*2);f.emblemAt(x,y,138*appear,appear*f.fade,-.08*(1-appear));
   f.text(x,y-Math.max(166,p.shield+22),a?"封印！":"吸収封印！",appear*f.fade,"#fff3ae",46+10*(1-appear));
  }
 }
};
const sight={
 begin(){},
 paint(f,t,z){
  const {s,p,a,g}=f,open=E(t/f.cue.peak),wave=C((t-f.cue.peak)/p.release),c=gold;
  const x=683,y=207,u=1-wave;
  f.emblemAt(x,y,(a?126:173)*open,u);
  f.halo(x,y,411,.79*u);f.wave(x,y,365,t/(f.cue.peak+p.release),gold,3);
  for(const [im,e] of f.trails)if(!im.active||im.__cut||!s.spawnSystem.activeObjects.has(im)){e.stop();f.trails.delete(im);s.itemRun.marked.delete(im)}
  for(const im of s.spawnSystem.getActive()){
   if(!s.itemRun.correct(im))continue;
   if(!s.itemRun.marked.has(im)){
    s.itemRun.marked.add(im);
    if(!a&&t<100)f.converge(im,x,y,122,f.cue.peak,Math.max(3,f.n>>1));
    if(p.follow)f.follow(im,f.light?2:p.follow)
   }
   const v=(.78+.22*sin(t*TAU/p.pulse))*p.rim/100;
   const r=im.displayWidth*.55;
   corners(f,im,r,c,v,p.width,true);
   for(let i=0;i<4;i++){
    let b=PI*.25+i*PI*.5+im.rotation;
    f.star(im.x+cos(b)*r*1.46,im.y+sin(b)*r*1.46,9*v,c,.98);
   }
  }
  f.text(683,153,wave<.5?"":"見破り　正解は金のわく",wave*f.fade,"#ffe690",30);
 }
};
const awaken={
 begin(f){
  const {s,normal,p}=f;
  f.stamp=f.image(683,345,"zone_world_zone_ninjutsu_seal",416,20,true).setTint(normal?gold:jade);

  f.ring(f.light?5:12,195,683,350);
  f.aim={x:683,y:350};
  if(!f.light)f.follow(f.emblem,9)
 },
 paint(f,t,z){
  const {s,p,normal,g,a,b,cue}=f,X=683,Y=353,h=cue.peak;
  const c=normal?gold:jade,active=C((cue.end-t)/480),phase=C(t/h),entry=E(phase*2);
  const build=C((t-p.pre-p.appear)/p.gather),leave=C(z),k=f.reduced?0:t*.001;
  const pulse=.83+.17*sin(k*(cue.end-t<1500?7:2.8));
  f.aura.setTint(c).setAlpha(active*(normal?.39:.63*p.aura/100)*pulse*entry*f.intensity);
  f.lines.setAlpha(active*(normal?.22:(b?.48:.31)*p.sky/100)*entry*(f.light?.5:1)).setTint(c);
  f.bg.setFillStyle(phase<1?0x050928:normal?0x332556:0x06383a).setAlpha((phase<1?p.dark/100:normal?.23:p.sky*.0028)*entry*active);
  const open=E((t-p.pre)/p.appear);
  const R=normal?195:((b?264:222)-build*(b?155:62))*(.3+open*.7);
  const grow=1+E(z)*(b?1.8:1);
  f.stamp.setScale(2.25*R*grow/f.stamp.width).setRotation(k*(b?-1.6:-.61)).setAlpha(.73*entry*(1-leave));
  if(f.once(p.pre+p.appear-30))f.converge(f.aim,X,Y,370*p.speed/100,p.gather+30);
  const ix=Phaser.Math.Linear(f.x,X,entry),iy=Phaser.Math.Linear(f.y,Y,entry)-37*sin(open*PI);
  f.aim.x=ix;f.aim.y=iy;
  const fall=C((t-h)/p.tail),scale=(b?1.19-.39*build:.8+.19*open)*(1+.43*E(z));
  if(leave<1||f.once(h+p.release))f.rotate(ix,iy,R*grow,.002*(b?2:1),open*(1-leave));
  if(t<h+p.release){
   f.halo(ix,iy,580*scale,.86*open*(1-leave));
   seal(f,ix,iy,R*grow,-k*.55,open*(1-leave),c);
   const size=302*p.jewel/100*open*scale;
   f.emblemAt(ix,iy,size,(1-leave)*open,(1-open)*-.72);
   const u=C((phase-.24)*1.65);
   f.star(ix+size*(u-.5)*.51,iy+size*(.11-.39*u),23*p.shine/100,white,sin(u*PI)*(1-leave));
   if(!b)for(let i=0;i<f.n;i++){
    const v=i*2.4+k,r=R*1.3+80*sin(i+k),w=cos(v)*r;
    f.star(X+w,Y+sin(v)*r*.78,(2+3*sin(i+k)**2)*p.size/100,c,(1-leave)*entry);
   }
  }
  if(z>=0){
   const blast=p.blast/100;
   f.halo(X,Y,350+840*E(z),blast*C(1-z)*.93,white);
   f.wave(X,Y,657,z,c,p.shock,blast);
   f.wave(X,Y,b?545:434,z-(b?.32:.18),white,p.shock*.67,blast);
   if(!a&&z<1.8){
    for(let i=0;i<f.n;i++){
     const theta=i*TAU/f.n,d=cos(theta),e=sin(theta),r=(60+245*E(z))*(1+.33*sin(23*i)),u=r+240*blast;
     f.back.lineStyle(i%2?2:5,i%3?c:white,C(1-z/1.8)*blast).lineBetween(X+d*r,Y+e*r,X+d*u,Y+e*u)
    }
   }
   if(!b&&t<h+1880)for(let i=0;i<f.n;i++){
    const u=C((t-h-110-i*9)/1230);
    f.star(41+(i*181)%1292,30+(i*53)%280+u*280,7*p.size/100,i%2?gold:jade,sin(u*PI))
   }
   if(f.trails.size&&f.once(h+p.release))f.trails.get(f.emblem).stop();
   if(t<h+p.release+p.tail)f.text(X,284-45*E(z),"大 覚 醒",C(z*4)*C(1-(t-h-p.release)/p.tail),"#fff9db",64+18*(1-E(z)));
   if(cue.end-t<1500&&active>0)f.text(340,152,"あと "+((cue.end-t)/1000).toFixed(1)+" 秒",active,"#a8ffe1",32);
   if(t>=cue.end)f.wave(683,100,248,(t-cue.end)/p.tail,jade,4)
  }
 }
};
D.effects={t:time,s:sub,b:bomb,v:sight,a:awaken};
})(MapSymbolNinja.ItemFX);
