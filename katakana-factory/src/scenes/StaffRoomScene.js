import { transitionOnce } from '../game/Transitions.js';
import { staffRoomEnabled } from '../game/BuildMode.js';
import { beginPlay } from '../game/DevSettings.js?v=1.4.0';
import { ROOM_SLOTS, slotOpen, slotInfo, furniture } from '../staffroom/StaffRoomState.js?v=1.5.0';
import { StaffRoomView, isoFurnitureIcon } from '../staffroom/StaffRoomView.js?v=1.5.0';
import { slotBox, nearestSlot } from '../staffroom/IsoRoomGeometry.js?v=1.3.3';
import { RoomEditor } from '../staffroom/RoomEditor.js?v=1.5.0';
import { RoomPanel } from '../staffroom/RoomPanel.js?v=1.5.0';
import { resumeMode } from '../staffroom/RoomRoute.js';

function homeAdapter(scene,e){
  const painter=new StaffRoomView(scene),canvas=scene.game.canvas;
  const box=p=>slotBox(slotInfo(p.slot),e.room.level,p.type,false,p.rot);
  const center=p=>p?slotBox(slotInfo(p.slot),e.room.level,false,true):{x:640,y:360};
  const hit=(pt,p)=>{
    const b=box(p),dx=Math.abs(pt.x-b.x)/b.w,dy=Math.abs(pt.y-b.y)/b.h;
    return b.shape==='rug'?dx+dy<=.52:dx<=.5&&dy<=.5;
  };
  let scale=1,top=0;
  return {
    scene,fixtures:()=>painter.fixtures?.window?painter.fixtures:null,
    anchor:(p,u,v)=>painter.effectPoint(p,u,v),
    align:image=>image.setPosition(640*(1-scale),top).setDisplaySize(1280*scale,720*scale),
    icon:isoFurnitureIcon,center,onGhost:hit,
    monitorArt(callback){painter.onFailure=callback},
    retryArt(){for(const key of painter.failedArt)painter.loadArt(key)},
    resize(field){
      const r=field.getBoundingClientRect(),c=canvas.getBoundingClientRect();
      scale=Math.min(1.24,r.height/c.height*720/550);
      top=(r.top+r.height/2-c.top)*720/c.height-365*scale;
      if(e.viewing)top=Math.max(-88*scale,Math.min(720-631*scale,top));
      this.align(painter.image);this.align(painter.foreImage);
    },
    point(ev){
      const c=canvas.getBoundingClientRect();
      return {x:640+((ev.clientX-c.left)*1280/c.width-640)/scale,y:((ev.clientY-c.top)*720/c.height-top)/scale};
    },
    percent(p){
      const c=canvas.getBoundingClientRect(),b=box(p);
      return {x:(c.left+c.width*(.5+(b.x-640)*scale/1280))*100/innerWidth,y:(c.top+c.height*(top+b.y*scale)/720)*100/innerHeight};
    },
    hit(pt){
      if(e.viewing){
        const depth=p=>({wall:-2,rug:-1}[slotInfo(p.slot).kind]??box(p).depth);
        return e.objects().sort((a,b)=>depth(b)-depth(a)||slotInfo(b.slot).row-slotInfo(a.slot).row)
          .find(p=>painter.covers(p,pt));
      }
      const priority=p=>furniture(p.type).kind==='rug'?-10:box(p).depth??0;
      return e.objects().filter(p=>!e.rug||p.type==='rug').sort((a,b)=>priority(b)-priority(a)).find(p=>hit(pt,p));
    },
    candidate(p,x,y){
      const slot=nearestSlot(ROOM_SLOTS.filter(s=>slotOpen(s,e.state.level)),e.state.level,x,y,furniture(p.type).kind);
      return slot?{slot,type:p.type,key:p.key,rot:p.rot}:null;
    },
    paint(editor,fx){
      let room=editor.room;
      if(fx?.type==='store'){
        const {slot,type,rot}=fx.object;
        room={...room,placements:{...room.placements,[slot]:type},rotations:{...room.rotations,[slot]:rot}};
      }
      const validTargets=new Set(),blockedTargets=new Set();
      for(const {valid,p} of editor.positions)(valid?validTargets:blockedTargets).add(p.slot);
      const ghost=editor.target?.slot!==editor.selection?.slot?editor.target:null;
      painter.render(room,editor.selection,{validTargets,blockedTargets,ghost,fx});
    }
  };
}

export class StaffRoomScene extends Phaser.Scene{
  constructor(){super('StaffRoom')}
  create(options){
    this.app=this.registry.get('app');
    if(!staffRoomEnabled()||!this.app.staffRoom){this.scene.start('Title');return}
    const audio=this.app.audio;
    audio.stop();this.app.ui.use(this,'staffroom-screen');
    const e=new RoomEditor(this.app.staffRoom,'home'),root=document.body.appendChild(document.createElement('div'));
    this.leaving=false;
    const panel=new RoomPanel(root,e,homeAdapter(this,e),audio,to=>{
      if(this.leaving)return;
      audio.stopStaffRoom();
      if(to==='work')beginPlay(this.app,this,{gameMode:resumeMode(this.app)});
      else if(to==='title')this.returnTitle();
      else {this.leaving=true;location.assign(to)}
    },options);
    const stop=ev=>{if(document.hidden||ev.type==='pagehide')audio.stopStaffRoom()};
    const restore=()=>{this.leaving=false};
    window.addEventListener('pageshow',restore);
    document.addEventListener('visibilitychange',stop);
    window.addEventListener('pagehide',stop);
    this.events.once('shutdown',()=>{
      document.removeEventListener('visibilitychange',stop);window.removeEventListener('pagehide',stop);
      window.removeEventListener('pageshow',restore);panel.destroy();audio.stopStaffRoom();
    });
    void audio.unlock();
  }
  update(){if(!document.hidden&&!this.leaving)this.app?.audio.startStaffRoom()}
  returnTitle(){transitionOnce(this,()=>this.scene.start('Title'))}
}
