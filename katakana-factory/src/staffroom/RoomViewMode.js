import {Visitors,landscape} from './RoomAmbience.js';
import {Reactions,react,spot,steam,hot} from './FurnitureReactions.js';

const preference='katakana-factory-room-motion-v1';
const valid=value=>['off','quiet','full'].includes(value);

// Only these transparent planes are repainted. The room and the aligned
// furniture textures remain static until the editor changes the layout.
function plane(scene,key,w,h,depth){
  const tex=scene.textures.createCanvas(key,w,h),ctx=tex.getContext();
  const image=scene.add.image(0,0,key).setOrigin(0).setDepth(depth).setVisible(false);
  ctx.imageSmoothingEnabled=false;
  return {
    image,
    paint(fn){
      ctx.clearRect(0,0,w,h);ctx.save();fn(ctx);ctx.restore();
      tex.refresh();image.setVisible(true);
    },
    destroy(){
      image.destroy();
      if(scene.textures.exists(key))scene.textures.remove(key);
    }
  };
}

export class RoomViewMode{
  constructor(panel,on){
    const {e,view}=panel;
    this.panel=panel;
    this.visitors=new Visitors(e.id);
    this.responses=new Reactions();
    this.reduce=matchMedia('(prefers-reduced-motion: reduce)');
    this.portrait=matchMedia('(orientation: portrait) and (max-width: 900px)');
    this.time=this.elapsed=0;
    this.away=false;
    this.readMotion();
    on(this.reduce,'change',()=>this.readMotion());
    on(window,'storage',ev=>{if(!ev.key||ev.key===preference)this.readMotion()});
    on(window,'pagehide',()=>{this.away=true;this.reset()});
    on(window,'pageshow',()=>{this.away=false;this.elapsed=0});
    on(document,'visibilitychange',()=>{this.elapsed=0});
    this.back=plane(view.scene,'room-landscape',e.home?1280:900,e.home?720:507,e.home?-9:1);
    view.scene.events.on('update',this.update,this);
  }
  readMotion(){
    let choice;
    try{choice=localStorage.getItem(preference)}catch{}
    this.mode=valid(choice)?choice:this.reduce.matches?'off':'full';
    this.reset();
  }
  setMotion(value){
    if(!valid(value))return;
    this.mode=value;this.reset();
    try{localStorage.setItem(preference,value)}catch{/* current visit only */}
  }
  align(){
    for(const layer of [this.back,this.front])if(layer)this.panel.view.align?.(layer.image);
  }
  reset(){
    this.responses.reset();this.visitors.reset();this.elapsed=0;
    this.back?.image.setVisible(false);this.front?.image.setVisible(false);
  }
  destroy(){
    this.panel.view.scene.events.off('update',this.update,this);
    this.back.destroy();this.front?.destroy();this.responses.reset();
  }
  tap(p){
    if(!this.panel.e.viewing||!this.responses.tap(p,this.mode))return;
    if(p.type==='astro-telescope'&&this.mode!=='off')this.visitors.shoot();
    if(p.type==='locker'&&this.time>=(this.soundAt||0)){
      this.panel.audio.playSfx('empty_tap');this.soundAt=this.time+.65;
    }
    this.paintFront();
  }
  update(_,ms){
    const {e,drawer,dialog,fx}=this.panel;
    if(this.away||document.hidden||this.portrait.matches||e.disposed||dialog.open||!drawer.hidden)return;
    if(this.mode==='off'&&!this.responses.items.size)return;
    // The existing editor owns the frame budget during a drag or delivery.
    if(e.selection||e.busy||fx.frame){
      this.front?.image.setVisible(false);return;
    }
    const quiet=this.mode==='quiet'||!e.viewing;
    this.elapsed+=Math.min(ms,100)/1000;
    const rate=this.responses.items.size?24:quiet?9:20;
    if(this.elapsed<1/rate)return;
    const dt=this.elapsed;this.elapsed=0;this.time+=dt;
    this.responses.advance(dt);
    if(this.mode!=='off'){
      const event=this.visitors.advance(dt,quiet);
      this.back.paint(c=>{
        c.globalAlpha=e.viewing?(quiet ? .64:1):.46;
        landscape(c,e.id,this.time,event,this.panel.view.fixtures?.(),quiet);
      });
    }
    this.paintFront();
  }
  paintFront(){
    const {view,e}=this.panel;
    const cups=e.id==='cafe'&&this.mode!=='off'?e.objects().filter(p=>hot.has(p.type)).slice(0,this.mode==='full'&&e.viewing?6:2):[];
    if(!cups.length&&!this.responses.items.size){this.front?.image.setVisible(false);return}
    if(!this.front){
      this.front=plane(view.scene,'room-details',e.home?1280:900,e.home?720:507,1100);
      this.align();
    }
    this.front.paint(c=>{
      const at=(p,fn)=>{
        const a=view.anchor(p,...spot(p));
        if(!a)return;
        c.save();c.translate(a.x,a.y);c.scale(a.scale||1,a.scale||1);fn();c.restore();
      };
      cups.forEach((p,i)=>{
        if(!this.responses.items.has(p.key))at(p,()=>steam(c,this.time+i*.47,e.viewing&&this.mode==='full'?2:1,e.viewing ? .72:.4));
      });
      for(const {p,age,duration} of this.responses.items.values()){
        at(p,()=>react(c,p,age/duration,this.time,this.mode));
      }
    });
  }
}
