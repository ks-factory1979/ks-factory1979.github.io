import {N,ITEMS,BLOCKED,project,dims,rect,validate,example,normalize,center,floorQuad,candidate} from './model.mjs?v=082';
import {plan} from './alignment.mjs?v=082';
const ALCOVE_ITEMS=[];const WALL_LEVELS=[];const wallLevel=()=>0;
import {startRoom} from '../rooms-link.mjs?v=0.9.0';
const ui=startRoom('garden',{ITEMS,validate,example,normalize,candidate,wallLevel,WALL_LEVELS,ALCOVE_ITEMS});
function poly(g,ps,fill,a,line,la=.85){g.beginPath();g.moveTo(...ps[0]);for(const p of ps.slice(1))g.lineTo(...p);g.closePath();if(fill!==null){g.fillStyle(fill,a);g.fillPath()}if(line!==null){g.lineStyle(1,line,la);g.strokePath()}}
class Garden extends Phaser.Scene{
 constructor(){super('Garden');this.objects=[];this.dataTextures=new Map();this.hover=null;this.down=null}
 preload(){for(const type of Object.keys(ITEMS))for(let rot=0;rot<4;rot++)this.load.image(type+'-r'+rot,'assets/'+type+'-r'+rot+'.webp')}
 pulse(){}
 create(){this.paths=this.add.graphics().setDepth(5);this.highlight=this.add.graphics().setDepth(8);this.drawObjects();this.updateGuide(null);
 ui.attach(this);
 }
 drawObjects(){for(const o of this.objects)o.destroy();this.objects=[];for(const p of ui.placements)this.drawProp(p);this.prune()}
 drawProp(p,ghost=false){const a=plan(p);let key=p.type+'-r'+p.rot;const depth=100+a.depth;
 if(a.rigid){const original=key;key='rigid-'+key+'-'+p.u+'-'+p.v;if(!this.dataTextures.has(key)){const tx=this.textures.createCanvas(key,a.tw,a.th),ctx=tx.getContext();ctx.setTransform(1,a.b,0,a.k,4,a.shift);ctx.drawImage(this.textures.get(original).getSourceImage(),0,0);tx.refresh();this.dataTextures.set(key,true)}}
 if(!ghost){let shadow=this.add.ellipse(a.center[0],a.center[1]+1,a.width*.82,Math.max(4,a.height*.72),0x1c3a1c,.20).setDepth(depth-.2);this.objects.push(shadow)}
 const s=this.add.image(...a.base,key).setOrigin(a.anchorX,a.anchorY).setDisplaySize(a.displayW,a.displayH).setDepth(ghost?1000:depth);
 if(ghost){s.setAlpha(.5);return s}s.setData('key',p.key).setInteractive({pixelPerfect:true,alphaTolerance:45});this.objects.push(s);return s}
 prune(){const active=new Set(this.objects.filter(o=>o.texture).map(o=>o.texture.key));if(this.ghost?.texture)active.add(this.ghost.texture.key);for(const k of this.dataTextures.keys())if(!active.has(k)){this.textures.remove(k);this.dataTextures.delete(k)}}
 updateGuide(point){this.paths.clear();this.highlight.clear();if(this.ghost){this.ghost.destroy();this.ghost=null}
 if(!ui.selection){this.prune();return}
 for(let i=0;i<=N;i++)for(const [a,b] of [[project(i,0),project(i,N)],[project(0,i),project(N,i)]]){this.paths.lineStyle(1,0xffecc0,.26);this.paths.beginPath();this.paths.moveTo(...a);this.paths.lineTo(...b);this.paths.strokePath()}
 for(const [u,v] of BLOCKED){const dummy={type:'g-stone',rot:0,u,v};poly(this.paths,floorQuad(dummy),0x253c48,.30,null)}
 const [w,h]=dims(ui.selection.type,ui.selection.rot);for(let u=0;u<=N-w;u++)for(let v=0;v<=N-h;v++){const q={key:ui.selection.key,type:ui.selection.type,rot:ui.selection.rot,u,v};if(!validate(q,ui.placements,ui.selection.key))continue;const[x,y]=center(q);poly(this.paths,[[x,y-3.5],[x+6,y],[x,y+3.5],[x-6,y]],0x649a60,.85,0xeaffd1)}
 if(ui.selection.kind==='move'){const p=ui.placements.find(q=>q.key===ui.selection.key);if(p)poly(this.highlight,floorQuad(p),0xffd974,.16,0xffe3a0)}
 if(point){const p=candidate(ui.selection.type,ui.selection.rot,point.x,point.y,ui.selection.key);if(p){const r=rect(p);if(r.u>=0&&r.v>=0&&r.u+r.w<=N&&r.v+r.h<=N){const ok=validate(p,ui.placements,ui.selection.key);poly(this.highlight,floorQuad(p),ok?0x94cc7b:0xbe7251,.40,ok?0xeaffce:0xffb39a);if(ok)this.ghost=this.drawProp(p,true)}}}
 this.prune();
 }
}
new Phaser.Game({type:Phaser.AUTO,width:900,height:507,parent:'game',transparent:true,scene:[Garden],scale:{mode:Phaser.Scale.FIT,autoCenter:Phaser.Scale.CENTER_BOTH},render:{antialias:true,pixelArt:false,roundPixels:false},input:{touch:{capture:true}}});
