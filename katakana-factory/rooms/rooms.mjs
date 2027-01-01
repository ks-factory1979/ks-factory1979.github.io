import {N,makeModel} from './model.mjs?v=006';
import {makeRoomBgm} from './room-bgm.mjs?v=140';
import {StaffRoomStorage} from '../src/staffroom/StaffRoomState.js?v=1.5.0';
import {THEMES} from '../src/staffroom/ThemeRoomCatalog.js?v=1.3.0';
import {SOUND_KEY,SOUND_DEFAULTS,SFX} from '../src/game/audioAssets.js?v=1.2.7';
import {RoomPanel} from '../src/staffroom/RoomPanel.js?v=1.5.0';
import {RoomEditor} from '../src/staffroom/RoomEditor.js?v=1.5.0';

const $=id=>document.getElementById(id),query=new URLSearchParams(location.search);
const room=Object.hasOwn(THEMES,query.get('room'))?query.get('room'):'cafe';
const asset='assets/'+room+'/';
document.body.dataset.theme=room;
const fail=()=>{$('waiting').hidden=false;$('waiting').querySelector('strong').textContent='よみこめなかったよ。もういちど ためしてね。'};

function roomAudio(){
  const settings={...SOUND_DEFAULTS},bgmButton=document.createElement('button'),sounds=new Map();
  const clamp=n=>Number.isFinite(n)?Math.min(1,Math.max(0,n)):0;
  function load(){
    try{
      const saved=JSON.parse(localStorage.getItem(SOUND_KEY));
      if(saved)for(const k of Object.keys(settings))if(k in saved)settings[k]=k==='muted'?saved[k]===true:clamp(saved[k]);
    }catch{}
  }
  load();
  const gain=k=>settings.muted?0:settings.master*settings[k];
  const bgm=makeRoomBgm({room,button:bgmButton,getGain:()=>clamp(1.5*gain('bgm')),onMuted:()=>{bgmButton.textContent='音量を あげてね'}});
  const stop=()=>{for(const sound of sounds.values())sound.pause()};
  const update=()=>{bgm.updateGain();for(const [key,s] of sounds)s.volume=clamp(gain('sfx')*SFX[key].gain)};
  function save(){update();try{localStorage.setItem(SOUND_KEY,JSON.stringify(settings))}catch{}}
  window.addEventListener('storage',ev=>{if(ev.key===SOUND_KEY){load();update()}});
  window.addEventListener('pagehide',()=>{stop();bgm.disable()});
  document.addEventListener('visibilitychange',()=>{if(document.hidden)stop()});
  return {settings,bgmButton,stop(){stop();bgm.disable()},
    setVolume(k,v){settings[k]=clamp(v);save()},setMuted(m){settings.muted=m;save()},
    playSfx(key){
      if(document.hidden||!gain('sfx'))return;
      if(!sounds.has(key))sounds.set(key,new Audio('../'+SFX[key].path));
      const s=sounds.get(key);s.volume=clamp(gain('sfx')*SFX[key].gain);s.currentTime=0;s.play().catch(()=>{});
    }};
}

async function boot(){
  const r=await fetch(asset+'manifest.json?v=006');
  if(!r.ok)throw Error('manifest');
  const model=makeModel(await r.json()),{ITEMS,center,floorQuad,candidate,plan}=model;
  const e=new RoomEditor(new StaffRoomStorage(),room,model),audio=roomAudio();
  function poly(g,ps,fill,a,line){g.beginPath();g.moveTo(...ps[0]);for(const p of ps.slice(1))g.lineTo(...p);g.closePath();if(fill!==null){g.fillStyle(fill,a);g.fillPath()}if(line!==null){g.lineStyle(1,line,.8);g.strokePath()}}
  class Room extends Phaser.Scene{
    constructor(){super('Room');this.objects=[];this.texturesUsed=new Set()}
    preload(){
      this.load.on('loaderror',()=>{this.failed=true;fail()});
      this.load.image('room',asset+'room.webp');
      for(const id of Object.keys(ITEMS))for(let rot=0;rot<4;rot++)this.load.image(id+'-r'+rot,asset+id+'-r'+rot+'.webp?v=006');
    }
    create(){
      if(this.failed)return;
      this.add.image(450,253.5,'room').setDisplaySize(900,507);this.paths=this.add.graphics().setDepth(5);
      this.highlight=this.add.graphics().setDepth(8);this.marker=this.add.graphics().setDepth(1010);
      const rect=()=>this.game.canvas.getBoundingClientRect();
      const view={
        scene:this,resize:()=>this.scale.refresh(),
        anchor:(p,u,v)=>{
          const s=this.parts.get(p.key)?.s;
          if(!s)return null;
          const a=plan(p),im=this.textures.get(p.type+'-r'+p.rot).getSourceImage();
          let x=u*im.width,y=v*im.height;
          if(a.rigid){
            const face=a.faceWarp;
            y=a.k*y+a.shift+(face?(x-face.pivot)*(x<face.pivot?face.left:face.right):a.b*x);
            x=(face?a.xFactor||1:1)*x+3;
          }
          return {x:s.x+(x-s.displayOriginX)*s.scaleX,y:s.y+(y-s.displayOriginY)*s.scaleY};
        },
        icon:id=>asset+id+'-r0.webp?v=006',
        point(ev){const b=rect();return {x:(ev.clientX-b.left)*900/b.width,y:(ev.clientY-b.top)*507/b.height}},
        center(p){const [x,y]=center(p);return {x,y}},
        percent(p){
          const b=rect(),[x,y]=center(p);
          return {x:(b.left+b.width*x/900)*100/innerWidth,y:(b.top+b.height*y/507)*100/innerHeight};
        },
        hit:pt=>{
          const sprite=this.objects.filter(o=>o.texture).sort((a,b)=>b.depth-a.depth).find(o=>this.touches(o,pt));
          return sprite&&e.objects().find(o=>o.key===sprite.getData('key'));
        },
        onGhost:pt=>this.ghost&&this.touches(this.ghost,pt),
        candidate:(p,x,y)=>candidate(p.type,p.rot,x,y,p.key),
        paint:(_,fx)=>this.paint(fx)
      };
      const panel=new RoomPanel($('panel'),e,view,audio,to=>{
        audio.stop();location.assign(to==='work'?'../?work=1':to==='title'?'../':to);
      },{sample:query.get('sample')==='1'});
      this.events.once('shutdown',()=>{audio.stop();panel.destroy()});
      $('waiting').hidden=true;
      if(!query.has('room'))panel.rooms();
    }
    touches(o,pt){
      const x=(pt.x-o.x)/o.scaleX+o.displayOriginX,y=(pt.y-o.y)/o.scaleY+o.displayOriginY;
      return x>=0&&y>=0&&x<o.width&&y<o.height&&this.textures.getPixel(Math.floor(x),Math.floor(y),o.texture.key)?.alpha>45;
    }
    // Retain calibrated anchors, two-face alignment and depth sorting.
    drawProp(p,ghost=false){const a=plan(p);let key=p.type+'-r'+p.rot,ax=a.sourceAnchorX,ay=a.sourceAnchorY,w=a.sourceW,h=a.sourceH;const depth=100+a.depth;
    if(a.rigid){const original=key;key='aligned-'+key+'-'+p.u+'-'+p.v;ax=a.anchorX;ay=a.anchorY;w=a.displayW;h=a.displayH;if(!this.texturesUsed.has(key)){const tx=this.textures.createCanvas(key,a.tw,a.th),ctx=tx.getContext();const image=this.textures.get(original).getSourceImage();if(a.faceWarp){
    const {pivot,left,right}=a.faceWarp,sw=image.width,sh=image.height;
    ctx.setTransform(a.xFactor||1,left,0,a.k,3,a.shift-left*pivot);ctx.drawImage(image,0,0,pivot,sh,0,0,pivot,sh);
    ctx.setTransform(a.xFactor||1,right,0,a.k,3,a.shift-right*pivot);ctx.drawImage(image,pivot,0,sw-pivot,sh,pivot,0,sw-pivot,sh);
    }else{ctx.setTransform(1,a.b,0,a.k,3,a.shift);ctx.drawImage(image,0,0)}tx.refresh();this.texturesUsed.add(key)}}
    if(!ghost)this.objects.push(this.add.ellipse(a.center[0],a.center[1]+1,a.width*.9,Math.max(3,a.height*.75),0x17272c,.11).setDepth(depth-.2));
    const s=this.add.image(...a.base,key).setOrigin(ax,ay).setDisplaySize(w,h).setDepth(ghost?1000:depth);
    if(ghost){s.setAlpha(.5);return s}s.setData('key',p.key);this.objects.push(s);return s}
    prune(){const active=new Set(this.objects.filter(x=>x.texture).map(x=>x.texture.key));if(this.ghost?.texture)active.add(this.ghost.texture.key);for(const k of this.texturesUsed)if(!active.has(k)){this.textures.remove(k);this.texturesUsed.delete(k)}}
    paint(fx){
      const p=e.selection,q=e.target;
      this.paths.clear();this.highlight.clear();this.marker.clear();this.ghost?.destroy();this.ghost=null;
      // Keep unchanged sprites and their aligned textures while dragging or animating.
      const old=this.parts??new Map();this.parts=new Map();this.objects=[];

      for(const obj of fx?.type==='store'?[...e.room,fx.object]:e.room){
        const cached=old.get(obj.key);
        let pair=cached;
        if(!cached||cached.obj!==obj){
          const s=this.drawProp(obj);
          pair={obj,s,shadow:this.objects.at(-2),x:s.x,y:s.y,sx:s.scaleX,sy:s.scaleY};
        }else{
          old.delete(obj.key);
          const {s,shadow,x,y,sx,sy}=pair;
          s.setPosition(x,y).setAlpha(1).setScale(sx,sy);
          shadow.setPosition(...center(obj)).setScale(1).setAlpha(.11);shadow.y++;
          this.objects.push(shadow,s);
        }
        this.parts.set(obj.key,pair);
        const {s,shadow}=pair;
        if(fx?.object.key===obj.key){
          s.x+=fx.dx;s.y+=fx.dy;s.setAlpha(fx.alpha);s.setScale(s.scaleX*fx.scale,s.scaleY*fx.scale);
          shadow.x+=fx.dx;shadow.setAlpha(.11*fx.alpha);
        }else if(obj.key===p?.key){s.y-=3;shadow.setScale(1.15)}
      }
      for(const {s,shadow} of old.values()){s.destroy();shadow.destroy()}
      if(p){
        for(const {p:pos,valid} of e.positions){
          const [x,y]=center(pos);
          if(valid)poly(this.paths,[[x,y-6],[x+11,y],[x,y+6],[x-11,y]],0x89ffd2,.68,0xe4ffee);
          else{
            this.paths.lineStyle(3,0xff9084,.85);
            this.paths.lineBetween(x-5,y-4,x+5,y+4);this.paths.lineBetween(x+5,y-4,x-5,y+4);
          }
        }
        const active=q||(p.kind==='move'?p:null);
        if(active){
          const valid=e.can(active),{u,v,w,h}=model.rect(active);
          poly(this.highlight,floorQuad(active),valid?0x8affc7:0xff685b,.48,0xffeb79);
          this.highlight.lineStyle(3,0xffef90,1);
          const corners=floorQuad(active);
          corners.forEach(([x,y],i)=>this.highlight.lineBetween(x,y,...corners[(i+1)%4]));
          if(u>=0&&v>=0&&u+w<=N&&v+h<=N){
            const moving=p.kind==='move'&&q&&(p.u!==q.u||p.v!==q.v);
            if(moving||p.kind==='new')this.ghost=this.drawProp(active,true);
            const s=this.ghost||this.objects.find(o=>o.texture&&o.getData('key')===p.key);
            const [x,y]=center(active),top=Math.max(18,Math.min(y-18,s?s.y-s.displayOriginY*s.scaleY:y-40));
            poly(this.marker,[[x-10,top-13],[x+10,top-13],[x,top]],0xffea76,1,0x70342b);
          }
        }
      }
      this.prune();
    }
  }
  new Phaser.Game({type:Phaser.AUTO,width:900,height:507,parent:'game',backgroundColor:'#18282c',scene:[Room],
    scale:{mode:Phaser.Scale.FIT,autoCenter:Phaser.Scale.CENTER_BOTH},render:{antialias:true,pixelArt:false,roundPixels:false},
    input:{mouse:false,touch:false},audio:{noAudio:true}});
}
boot().catch(fail);
