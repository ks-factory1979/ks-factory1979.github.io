import {N,  ITEMS, WALLS, project, dims, rect, validate, example, normalize, center, floorQuad, wallQuad, candidate, physicalFootprint, wallPosition, wallLevel, WALL_LEVELS, ALCOVE_SLOTS, ALCOVE_ITEMS, platformFootprint} from './model.mjs?v=070';
import {alignmentPlan} from './rigidAlignment.mjs?v=072';
import {startRoom} from '../rooms-link.mjs?v=0.9.2';
const ui=startRoom('second',{ITEMS,validate,example,normalize,candidate,wallLevel,WALL_LEVELS,ALCOVE_ITEMS});
function poly(g,points,fill,alpha,line,la=.9){
 g.beginPath();g.moveTo(...points[0]);for(const p of points.slice(1))g.lineTo(...p);g.closePath();
 if(fill!==null){g.fillStyle(fill,alpha);g.fillPath()}if(line!==null){g.lineStyle(1.5,line,la);g.strokePath()}
}
class Room extends Phaser.Scene{
 constructor(){super('Room');this.objects=[];this.hover=null;this.down=null;this.aligned=new Map()}
 preload(){
  for(const [type,i] of Object.entries(ITEMS)){
   if(i.kind==='floor'){for(let rot=0;rot<4;rot++)this.load.image(type+'-r'+rot,'assets/'+type+'-r'+rot+'.webp')}
   else this.load.image(type,'assets/'+type+'.png')
  }
 }
 create(){
  this.paths=this.add.graphics().setDepth(6);this.highlight=this.add.graphics().setDepth(9);
  this.addWallTextures();this.drawObjects();this.updateGuide(null);
  ui.attach(this);
 }
 addWallTextures(){
  // Wall props are flat source illustrations; shear their texture onto the
  // actual slanted wall plane instead of pasting a flat front-facing icon.
  for(const w of WALLS)for(const [type,d] of Object.entries(ITEMS)){
   if(d.kind!=='wall')continue;
   const k='mount-'+w.id+'-'+type;
   const scale=3, pad=5, extra=Math.abs(w.slope)*d.w;
   const canvas=this.textures.createCanvas(k,Math.ceil((d.w+2*pad)*scale),Math.ceil((d.h+extra+2*pad)*scale));
   const ctx=canvas.getContext(),image=this.textures.get(type).getSourceImage();
   ctx.setTransform(scale,w.slope*scale,0,scale,pad*scale,(pad+(w.slope<0?extra:0))*scale);
   ctx.imageSmoothingEnabled=true;ctx.drawImage(image,0,0,d.w,d.h);canvas.refresh()
  }
 }
 destroyObjects(){for(const o of this.objects)o.destroy();this.objects=[];}
 alignTexture(p,foot){
  const srcKey=p.type+'-r'+p.rot;
  const key='aligned-'+srcKey+'-'+(p.platform||p.u+'-'+p.v);
  if(this.aligned.has(key))return this.aligned.get(key);
  const image=this.textures.get(srcKey).getSourceImage(),srcW=image.width,srcH=image.height,
   plan=alignmentPlan({type:p.type,rot:p.rot,foot,outer:floorQuad(p),item:ITEMS[p.type],srcW,srcH,wallU:!p.platform&&p.u===0,wallV:!p.platform&&p.v===0});
  const texture=this.textures.createCanvas(key,plan.texW,plan.texH),ctx=texture.getContext();
  ctx.imageSmoothingEnabled=true;
  if(plan.rigid){
   // One complete affine projection: no screen-space crease across the
   // stepped trophy, tabletop, chest lid or display accessories.
   ctx.setTransform(1,plan.bl,0,plan.k,4,plan.shift);ctx.drawImage(image,0,0);
  }else{
   // Real two-face vertical corner on the cabinet/andon; retain the tall
   // decorative armor silhouette. Both faces still meet continuously.
   for(const [slope,x0,x1] of [[plan.bl,0,plan.pivot],[plan.br,plan.pivot,srcW]]){
    ctx.save();ctx.beginPath();ctx.rect(4+x0,0,x1-x0+.15,plan.texH);ctx.clip();
    ctx.setTransform(1,slope,0,plan.k,4,plan.shift-slope*plan.pivot);ctx.drawImage(image,0,0);ctx.restore();
   }
  }
  texture.refresh();
  const result={key,width:plan.texW,height:plan.texH,baseX:plan.baseX,baseY:plan.baseY,
   displayW:plan.displayW,displayH:plan.displayH,front:plan.base,groundCenter:plan.center,groundWidth:plan.groundWidth,groundHeight:plan.groundHeight};
  this.aligned.set(key,result);return result
 }
 pruneAligned(){
  const active=new Set(this.objects.filter(o=>o.texture).map(o=>o.texture.key));
  if(this.ghost?.texture)active.add(this.ghost.texture.key);
  for(const key of this.aligned.keys())if(!active.has(key)){this.textures.remove(key);this.aligned.delete(key)}
 }
 addFloor(p,ghost=false){
  const i=ITEMS[p.type], foot=physicalFootprint(p),
   aligned=this.alignTexture(p,foot),[x,y]=aligned.groundCenter??foot.center,width=aligned.displayW??foot.width/i.base*aligned.scaleBase,
   height=aligned.displayH??width*aligned.height/aligned.width,[fx,fy]=aligned.front??foot.front,depth=100+fy;
  if(!ghost){
   const shadow=this.add.ellipse(x,y+1,(aligned.groundWidth??foot.width)*.96,Math.max(7,(aligned.groundHeight??2*(fy-y))*.65),0x1a130c,.18).setDepth(depth-.5);
   this.objects.push(shadow)
  }
  const spr=this.add.image(fx,fy,aligned.key).setOrigin(aligned.baseX,aligned.baseY).setDisplaySize(width,height).setDepth(ghost?1000:depth);
  if(ghost){spr.setAlpha(.48);return spr}
  spr.setData('key',p.key).setInteractive({pixelPerfect:true,alphaTolerance:45});this.objects.push(spr);return spr
 }
 addWall(p,ghost=false){
  const w=WALLS.find(q=>q.id===p.wall),key='mount-'+w.id+'-'+p.type,src=this.textures.get(key).getSourceImage();
  const mount=wallPosition(p);
  const spr=this.add.image(mount.x,mount.y,key).setDisplaySize(src.width/3,src.height/3).setDepth(ghost?1000:4);
  if(ghost){spr.setAlpha(.5);return spr}
  spr.setInteractive({pixelPerfect:true,alphaTolerance:45}).setData('key',p.key);this.objects.push(spr);return spr
 }
 drawObjects(){this.destroyObjects();for(const p of ui.placements){if(ITEMS[p.type].kind==='wall')this.addWall(p);else this.addFloor(p)}this.pruneAligned()}
 updateGuide(point){
  this.paths.clear();this.highlight.clear();if(this.ghost){this.ghost.destroy();this.ghost=null}
  if(!ui.selection){this.pruneAligned();return;}
  const d=ITEMS[ui.selection.type];if(d.kind==='floor'){
   // Faint diamond grid only while editing. Occupied footprint yields exact
   // red/green preview instead of a misleading rectangular hit region.
   for(let i=0;i<=N;i++){
    for(const [p,q] of [[project(i,0),project(i,N)],[project(0,i),project(N,i)]]){
     this.paths.lineStyle(1,0xfce1a3,.38);this.paths.beginPath();this.paths.moveTo(...p);this.paths.lineTo(...q);this.paths.strokePath()
    }
   }
   // Mark the center of every legal footprint as a compact green diamond,
   // including on touch screens where there is no mouse hover.
   if(ALCOVE_ITEMS.includes(ui.selection.type))for(const s of ALCOVE_SLOTS){
    const p={key:ui.selection.key,type:ui.selection.type,rot:ui.selection.rot,platform:s.id};
    const legal=validate(p,ui.placements,ui.selection.key),f=platformFootprint(p);
    poly(this.highlight,f.corners,legal?0x90cf87:0xba5d4e,.50,legal?0xeaffdc:0xf19779,1);
   }
   const [w,h]=dims(ui.selection.type,ui.selection.rot);
   for(let u=0;u<=N-w;u++)for(let v=0;v<=N-h;v++){
    const p={key:ui.selection.key,type:ui.selection.type,rot:ui.selection.rot,u,v};
    if(!validate(p,ui.placements,ui.selection.key))continue;
    const [x,y]=center(p);
    poly(this.paths,[[x,y-4],[x+7,y],[x,y+4],[x-7,y]],0x55865a,.75,0xecffdb,.9)
   }
   if(ui.selection.kind==='move'){const cur=ui.placements.find(p=>p.key===ui.selection.key);if(cur)poly(this.highlight,floorQuad(cur),0xf5c567,.19,0xf5c567,.9)}
  }else{
   for(const w of WALLS){
    const p={key:ui.selection.key,type:ui.selection.type,wall:w.id,rot:0},ok=validate(p,ui.placements,ui.selection.key);
    poly(this.highlight,wallQuad(w),ok?0x91c884:0xba5d4e,.22,ok?0xacda9d:0xf19779,.95)
   }
  }
  if(!point){this.pruneAligned();return;}const p=candidate(ui.selection.type,ui.selection.rot,point.x,point.y,ui.selection.key,ui.selection.elevation);
  if(!p){this.pruneAligned();return;}const legal=validate(p,ui.placements,ui.selection.key);
  if(d.kind==='floor'){
   if(!p.platform){const r=rect(p);if(r.u<0||r.v<0||r.u+r.w>N||r.v+r.h>N){this.pruneAligned();return;}}
   poly(this.highlight,floorQuad(p),legal?0x92cc83:0xb75043,.48,legal?0xe8ffd8:0xffb29c,1);
   if(legal)this.ghost=this.addFloor(p,true)
  }else if(legal){this.ghost=this.addWall(p,true)}
  this.pruneAligned();
 }
 pulse(p){
  const target=ITEMS[p.type].kind==='floor'?center(p):[WALLS.find(w=>w.id===p.wall).x,wallPosition(p).y];
  const ring=this.add.ellipse(target[0],target[1],45,16).setStrokeStyle(2,0xf3db9c,.9).setDepth(900);
  this.tweens.add({targets:ring,scale:1.9,alpha:0,duration:360,ease:'Cubic.easeOut',onComplete:()=>ring.destroy()})
 }
}
new Phaser.Game({type:Phaser.AUTO,width:900,height:507,parent:'game',transparent:true,scene:[Room],scale:{mode:Phaser.Scale.FIT,autoCenter:Phaser.Scale.CENTER_BOTH},render:{antialias:true,pixelArt:false,roundPixels:false},input:{touch:{capture:true}}});
