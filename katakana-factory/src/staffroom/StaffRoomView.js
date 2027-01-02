import { ROOM_SLOTS, slotOpen, roomSize, furniture as furnitureInfo } from './StaffRoomState.js?v=1.5.0';
import { slotBox, project, tileHalf, ISO, furnitureVisualAnchor, alignedFurnitureLayout, rugTransform } from './IsoRoomGeometry.js?v=1.3.3';
import { wallFixtures, wallMount, wallItemRect } from './WallPlacement.js?v=1.3.3';
import { orderFurnitureParts } from './FurnitureGeometry.js';
import { ALL_ROOM_ART, WALL_ART, FLOOR_ART, facing, furnitureBounds, artPath, iconPath } from './StaffRoomAssets.js?v=1.3.3';
// Original, tiny isometric diorama painter. A low-resolution canvas texture is
// magnified with nearest-neighbor by Phaser; a true 2D scene with depth sorting,
// not a 3D model or a flat placement board.
const SCALE=1; // preserve the dedicated detailed pixel-art sprites at the full scene resolution
const C={bg:'#454252',edge:'#44373e',dark:'#5e4647',wood:'#b98757',floor:'#dab27a',light:'#fff0bf',side:'#af8263',cream:'#e6d2a5',teal:'#67938b',gold:'#d9b574'};
const color=(x)=>x;
export class StaffRoomView {
  constructor(scene){
    this.scene=scene; this.key='staffroom-diorama-v2';
    if(scene.textures.exists(this.key))scene.textures.remove(this.key);
    this.tex=scene.textures.createCanvas(this.key,Math.ceil(1280/SCALE),Math.ceil(720/SCALE));
    this.ctx=this.tex.getContext(); this.ctx.imageSmoothingEnabled=false;
    if(this.tex.setFilter)this.tex.setFilter(Phaser.Textures.FilterMode.NEAREST);
    this.image=scene.add.image(0,0,this.key).setOrigin(0,0).setDisplaySize(1280,720).setDepth(-10);
    this.foreKey=this.key+'-furniture';
    this.foreTex=scene.textures.createCanvas(this.foreKey,this.tex.width,this.tex.height);
    this.foreTex.getContext().imageSmoothingEnabled=false;
    this.foreTex.setFilter(Phaser.Textures.FilterMode.NEAREST);
    this.foreImage=scene.add.image(0,0,this.foreKey).setOrigin(0,0).setDepth(-8);
    this.assets=new Map();this.dead=false;this.pending=false;
    this.failedArt=new Set();
    this.loadArt=key=>{
      const im=new Image();
      im.onerror=()=>{if(!this.dead){this.failedArt.add(key);this.onFailure?.()}};
      im.onload=()=>{if(this.dead)return;this.failedArt.delete(key);this.assets.set(key,im);if(!this.pending){this.pending=true;requestAnimationFrame(()=>{this.pending=false;if(!this.dead&&this.lastRoom)this.render(this.lastRoom,this.lastSelection,this.lastTargets);});}};im.src=artPath(key);
    };
    for(const key of ALL_ROOM_ART)this.loadArt(key);
    scene.events.once('shutdown',()=>{this.dead=true;this.image.destroy();this.foreImage.destroy();scene.textures.remove(this.foreKey);if(scene.textures.exists(this.key))scene.textures.remove(this.key);});
  }
  point(u,v,z=0){return project(this.level,u,v,z).map(x=>Math.round(x/SCALE));}
  poly(points,fill,outline=null){
    const ctx=this.ctx;ctx.beginPath();ctx.moveTo(points[0][0],points[0][1]);for(const p of points.slice(1))ctx.lineTo(p[0],p[1]);ctx.closePath();
    if(fill){ctx.fillStyle=color(fill);ctx.fill();}
    if(outline){ctx.strokeStyle=color(outline);ctx.lineWidth=1;ctx.stroke();}
  }
  rect(x,y,w,h,fill){this.ctx.fillStyle=fill;this.ctx.fillRect(Math.round(x/SCALE),Math.round(y/SCALE),Math.ceil(w/SCALE),Math.ceil(h/SCALE));}
  line(a,b,fill,width=1){const ctx=this.ctx;ctx.beginPath();ctx.moveTo(a[0],a[1]);ctx.lineTo(b[0],b[1]);ctx.strokeStyle=fill;ctx.lineWidth=width;ctx.stroke();}
  quad(u,v,w,d,z,fill,outline){this.poly([this.point(u,v,z),this.point(u+w,v,z),this.point(u+w,v+d,z),this.point(u,v+d,z)],fill,outline);}
  box(u,v,z,w,d,h,p){
    const a=this.point(u,v,z),b=this.point(u+w,v,z),c=this.point(u+w,v+d,z),d0=this.point(u,v+d,z),
      A=this.point(u,v,z+h),B=this.point(u+w,v,z+h),C0=this.point(u+w,v+d,z+h),D=this.point(u,v+d,z+h);
    this.poly([D,C0,c,d0],p[1],p.length>3?p[3]:C.edge);this.poly([B,C0,c,b],p[2],p.length>3?p[3]:C.edge);
    this.poly([A,B,C0,D],p[0],p.length>3?p[3]:C.edge);
  }
  wall(side,s,w,z,h,fill,outline){
    const p=(s,z)=>side==='left'?this.point(0,s,z):this.point(s,0,z);
    this.poly([p(s,z),p(s+w,z),p(s+w,z+h),p(s,z+h)],fill,outline);
  }
  wallPolygon(side,points,fill,outline){
    const p=(s,z)=>side==='left'?this.point(0,s,z):this.point(s,0,z);
    this.poly(points.map(([s,z])=>p(s,z)),fill,outline);
  }
  wallDecor(side,col,id){
    const x=col+.16;
    if(id==='clock'){
      const cx=x+.34,cz=.83,oct=(r,t)=>[[cx-r*.42,cz+t],[cx+r*.42,cz+t],[cx+r*.82,cz+t*.63],[cx+r,cz+t*.27],[cx+r,cz-t*.27],[cx+r*.82,cz-t*.63],[cx+r*.42,cz-t],[cx-r*.42,cz-t],[cx-r*.82,cz-t*.63],[cx-r,cz-t*.27],[cx-r,cz+t*.27],[cx-r*.82,cz+t*.63]];
      this.wallPolygon(side,oct(.35,.32),'#684a3d',C.edge);
      this.wallPolygon(side,oct(.30,.27),'#c69d5d');
      this.wallPolygon(side,oct(.25,.23),'#f8edc9');
      for(const [dx,dz]of [[0,.18],[.18,0],[0,-.18],[-.18,0]])this.wall(side,cx+dx-.018,.036,cz+dz-.018,.036,'#8b6d4c');
      this.wall(side,cx-.012,.027,cz,.138,'#463943');this.wall(side,cx,.12,cz-.012,.028,'#463943');
      this.wall(side,cx-.025,.05,cz-.025,.05,'#be7655');
    }else{
      this.wall(side,x,.70,.48,.67,'#714e39',C.edge);
      this.wall(side,x+.035,.63,.515,.60,'#d8a566');
      this.wall(side,x+.08,.54,.56,.51,'#a9c5be');
      this.wall(side,x+.09,.52,.56,.12,'#6f9c80');
      this.wall(side,x+.43,.105,.87,.105,'#f4d383');
      this.wallPolygon(side,[[x+.10,.65],[x+.23,.83],[x+.37,.70],[x+.53,.83],[x+.61,.67]],'#7c9e8c');
      this.wallPolygon(side,[[x+.10,.60],[x+.24,.68],[x+.40,.64],[x+.61,.70],[x+.61,.56],[x+.10,.56]],'#d7b27b');
      this.wall(side,x+.17,.34,.57,.035,'#f9e6b2');
    }
  }
  furniture(id,u,v,turn=0){
    const wood=['#e4b77d','#b88351','#986447'],edgeWood=['#d6a46b','#8c5a3b','#734c37'],
      darkWood=['#b99161','#8c674b','#684c3a'],lightWood=['#efcf94','#c89d6a','#b1855c'],
      blue=['#b6cdd3','#7799a9','#567b8e'],blueShadow=['#8daebc','#607c90','#486274'],
      sofa=['#b5d5c1','#82b2a0','#63988b'],sofaShadow=['#87ad9e','#649588','#547f78'],
      red=['#e8a491','#be7363','#9e5b55'],redShadow=['#d68e7b','#a95c54','#884a49'],
      paper=['#f4e7bf','#cdb986','#ad966e'],gold=['#efca84','#c79d60','#a47b4e'];
    const detail=(c)=>[c,c,c,null];
    const parts=[];
    const b=(x,y,z,w,d,h,p,layer=0)=>parts.push({x,y,z,w,d,h,p,layer});
    // Natural contact shadow, textured shadow edge under each base.
    this.quad(u+.13,v+.13,.73,.72,.002,'#bc966e');
    this.quad(u+.23,v+.23,.58,.55,.003,'#aa825e');
    switch(id){
      case 'chair':
        // Four legs and braces, backrest with inset wooden rails, seat cushion.
        for(const x of [.17,.70])for(const y of [.18,.70]){
          b(x,y,0,.105,.105,.39,darkWood,-2);b(x+.02,y+.02,.025,.06,.06,.025,detail('#674a3b'),-2);
        }
        b(.19,.20,.16,.58,.075,.055,darkWood,-1);b(.20,.19,.16,.075,.58,.055,darkWood,-1);
        b(.13,.13,.36,.76,.73,.085,edgeWood,1);
        b(.16,.16,.44,.69,.67,.025,lightWood,1);
        b(.19,.20,.465,.62,.59,.085,red,2);
        b(.22,.23,.55,.56,.53,.014,detail('#efb7a0'),2);
        b(.19,.20,.47,.62,.025,.025,detail('#d78371'),2);
        b(.17,.095,.42,.105,.125,.57,darkWood,0);b(.70,.095,.42,.105,.125,.57,darkWood,0);
        b(.19,.09,.84,.59,.16,.16,edgeWood,0);b(.26,.11,.73,.07,.11,.13,wood,0);b(.45,.11,.73,.07,.11,.13,wood,0);b(.64,.11,.73,.07,.11,.13,wood,0);
        b(.22,.10,.96,.54,.10,.04,lightWood,0);
        break;
      case 'desk':
        // Wooden writing desk, drawers, chamfered edge, two books and mug.
        for(const x of [.09,.78])for(const y of [.12,.74]){
          b(x,y,0,.11,.11,.59,darkWood,-2);b(x+.02,y+.02,.04,.06,.07,.03,detail('#785442'),-2);
        }
        b(.57,.13,.08,.32,.64,.49,edgeWood,-1);
        for(let k=0;k<3;k++){
          b(.60,.76,.12+k*.145,.26,.035,.12,wood,-1);
          b(.69,.80,.16+k*.145,.08,.02,.025,detail('#72523b'),-1);
        }
        b(.065,.055,.59,.87,.87,.095,edgeWood,1);b(.08,.07,.685,.84,.84,.027,lightWood,1);
        for(let y=.16;y<.86;y+=.18)b(.10,y,.714,.80,.017,.006,detail('#ca9b65'),1);
        b(.12,.19,.716,.26,.28,.035,paper,2);b(.13,.20,.75,.24,.25,.025,blue,2);
        b(.16,.23,.776,.17,.018,.006,detail('#d6e5d8'),3);
        b(.41,.28,.716,.20,.28,.032,red,2);b(.43,.29,.75,.16,.24,.012,paper,2);
        b(.69,.21,.716,.12,.14,.13,red,2);b(.69,.21,.845,.12,.14,.018,detail('#f5d0a9'),2);b(.79,.27,.77,.055,.04,.04,red,2);
        break;
      case 'sofa':
        for(const x of [.13,.78])for(const y of [.16,.73])b(x,y,0,.10,.10,.12,darkWood,-2);
        b(.065,.11,.10,.88,.76,.16,sofaShadow,-1);
        b(.09,.13,.25,.82,.68,.12,sofa,0);
        b(.08,.065,.24,.84,.20,.50,sofaShadow,0);
        b(.13,.09,.49,.36,.17,.26,sofa,0);b(.51,.09,.49,.36,.17,.26,sofa,0);
        b(.14,.10,.75,.72,.13,.025,detail('#c8e3cb'),0);
        b(.045,.14,.26,.16,.70,.27,sofaShadow,1);b(.79,.14,.26,.16,.70,.27,sofaShadow,1);
        b(.055,.16,.53,.14,.66,.035,sofa,1);b(.80,.16,.53,.14,.66,.035,sofa,1);
        b(.22,.31,.37,.27,.48,.105,sofa,2);b(.51,.31,.37,.27,.48,.105,sofa,2);
        b(.24,.33,.475,.23,.44,.012,detail('#c3dec3'),2);b(.53,.33,.475,.23,.44,.012,detail('#c3dec3'),2);
        b(.55,.24,.49,.20,.20,.18,gold,3);b(.56,.25,.67,.18,.18,.012,detail('#fbe1a2'),3);
        break;
      case 'locker':
        b(.14,.17,0,.67,.62,1.18,blueShadow);
        b(.15,.18,1.18,.65,.60,.035,blue);
        b(.18,.22,0,.12,.12,.06,darkWood,-1);b(.64,.22,0,.12,.12,.06,darkWood,-1);
        b(.16,.765,.035,.63,.035,1.11,blueShadow);
        for(const x of [.19,.48]){
          b(x,.805,.08,.27,.04,1.05,blue);
          b(x+.015,.85,.09,.24,.014,1.02,detail('#7898a5'));
          b(x+.025,.865,.11,.22,.010,.99,detail('#95b1bd'));
          for(let j=0;j<4;j++)b(x+.06,.88,.93-j*.048,.16,.009,.019,detail('#526d80'));
          b(x+.045,.88,.57,.20,.01,.11,detail('#d7d7b8'));
          b(x+.065,.895,.59,.14,.008,.023,detail('#838c86'));
          b(x+.205,.895,.40,.028,.02,.065,gold);
          b(x+.025,.895,.14,.025,.012,.13,detail('#557184'));
        }
        break;
      case 'vending':
        b(.11,.14,0,.76,.69,1.22,redShadow);
        b(.13,.15,1.22,.72,.66,.028,red);
        b(.15,.815,.045,.68,.04,1.14,red);
        b(.18,.86,.83,.47,.035,.31,blueShadow);
        b(.18,.86,.48,.47,.035,.33,blueShadow);
        b(.19,.90,.83,.45,.020,.30,detail('#9cb4ae'));
        b(.19,.90,.49,.45,.020,.31,detail('#9cb4ae'));
        for(let j=0;j<2;j++)for(let i=0;i<4;i++){
          const pal=[gold,blue,sofa,red][(i+j)%4],x=.22+i*.105,z=.52+j*.35;
          b(x,.925,z,.073,.025,.19,pal);b(x+.012,.94,z+.13,.05,.007,.025,detail('#f9ecd0'));
          b(x+.012,.94,z+.04,.05,.007,.029,detail('#e4d6b8'));
        }
        b(.19,.94,.80,.45,.025,.025,detail('#516d74'));
        b(.19,.94,.46,.45,.025,.025,detail('#516d74'));
        b(.24,.86,.14,.35,.035,.18,blueShadow);
        b(.26,.90,.18,.31,.018,.10,detail('#45454e'));
        b(.71,.86,.71,.08,.025,.15,paper);b(.726,.90,.75,.046,.009,.052,detail('#67615c'));
        b(.71,.86,.55,.08,.025,.065,blue);b(.72,.86,.41,.065,.025,.055,gold);
        break;
      case 'plant':
        b(.26,.26,0,.47,.47,.025,darkWood,-2);
        b(.29,.29,.03,.41,.41,.22,redShadow,-1);
        b(.245,.245,.25,.50,.50,.075,red,0);
        b(.30,.30,.325,.39,.39,.022,detail('#654b39'),1);
        b(.46,.46,.34,.075,.075,.76,darkWood,0);
        // Layered foliage clusters, each with separate dark underside and leaf tips.
        for(const [x,y,z,w,d,h]of [[.15,.41,.59,.32,.28,.19],[.46,.12,.72,.29,.33,.23],[.48,.52,.78,.29,.29,.25],[.28,.24,.91,.29,.30,.21],[.37,.37,1.04,.25,.25,.18],[.61,.30,.52,.20,.23,.18]]){
          const leaf=['#95c58b','#61966c','#507e63'],deep=['#76ac79','#4e8764','#3f6e55'];
          b(x+.04,y+.04,z,w-.08,d-.06,h*.47,deep);
          b(x,y,z+h*.38,w,d,h*.45,leaf);
          b(x+.07,y+.05,z+h*.83,w-.11,d-.11,h*.17,leaf);
          b(x+.09,y+.09,z+h,w*.31,d*.30,.009,detail('#b0d29b'));
        }
        break;
    }
    for(const p of orderFurnitureParts(parts,turn))this.box(u+p.x,v+p.y,p.z,p.w,p.d,p.h,p.p);
  }
  // Orthographic image warp onto either wall plane. Top and bottom rails
  // therefore keep exactly the same projection as the actual floor cells.
  wallImage(side,key,s,w,z,h){
    const img=this.assets.get(key);
    if(!img)return false;
    const start=side==='left'?s+w:s,end=side==='left'?s:s+w;
    const p=(x,z)=>side==='left'?this.point(0,x,z):this.point(x,0,z);
    const A=p(start,z+h),B=p(end,z+h),D=p(start,z),ctx=this.ctx;
    ctx.save();ctx.transform((B[0]-A[0])/img.width,(B[1]-A[1])/img.width,(D[0]-A[0])/img.height,(D[1]-A[1])/img.height,A[0],A[1]);
    if(key==='window'){
      const m=ctx.getTransform();
      this.fixtures.window=[m.a,m.b,m.c,m.d,m.e,m.f];
    }
    if(key==='pendant')this.fixtures.lamps.push(ctx.getTransform().transformPoint({x:92,y:330}));
    ctx.imageSmoothingEnabled=false;ctx.drawImage(img,0,0);ctx.restore();return true;
  }
  // Keep shadows on the same floor plane as the rug. All contact points
  // use the image's real bottom alpha silhouette, not a generic floating oval.
  groundShadow(id,u,v,turn=0,selected=false){
    const pose=facing(id,turn),img=this.assets.get(pose.key),b=alignedFurnitureLayout(id,turn,tileHalf(this.level));
    if(!img||!b||!b.contacts.length)return;
    const anchor=furnitureVisualAnchor(this.level,u,v,id,turn);
    const [x,y]=this.point(anchor.u+b.du,anchor.v+b.dv),half=tileHalf(this.level),ctx=this.ctx;
    const W=b.w/SCALE;
    const feet=b.contacts.map(([dx,dy])=>[x+dx/SCALE,y+dy/SCALE]);
    const xs=feet.map(p=>p[0]),ys=feet.map(p=>p[1]);
    const midX=(Math.min(...xs)+Math.max(...xs))/2,midY=(Math.min(...ys)+Math.max(...ys))/2;
    // Soft ambient shadow, visible just outside the contact footprint.
    const rx=Math.max(W*.13,(Math.max(...xs)-Math.min(...xs))*.55+W*.045);
    const ry=Math.max(W*.045,(Math.max(...ys)-Math.min(...ys))*.55+W*.025);
    ctx.save();ctx.translate(midX,midY+W*.012);ctx.scale(rx*(selected?1.15:1),ry*(selected?1.15:1));
    const gradient=ctx.createRadialGradient(0,0,0,0,0,1);
    gradient.addColorStop(0,'#4a302c58');gradient.addColorStop(.58,'#4a302c30');gradient.addColorStop(1,'#4a302c00');
    ctx.fillStyle=gradient;ctx.beginPath();ctx.arc(0,0,1,0,Math.PI*2);ctx.fill();ctx.restore();
    // Tight contact at each low edge, underneath the actual feet/base.
    // Layering it before every furniture sprite prevents darkening objects.
    ctx.fillStyle='#55362630';
    for(const [fx,fy] of feet){
      ctx.beginPath();ctx.ellipse(fx,fy+W*.012,Math.max(2,W*.047),Math.max(1.5,W*.020),0,0,Math.PI*2);ctx.fill();
    }
  }
  // Test one source pixel only on tap. Empty corners of a chair or
  // lamp must not intercept a tap on an object visible behind it.
  covers(p,pt){
    const slot=ROOM_SLOTS.find(s=>s.id===p.slot);
    const wall=slot.kind==='wall';
    if(!this.assets.has(wall?p.type:facing(p.type,p.rot).key))return false;
    if(!this.probe){
      const surface=document.createElement('canvas');
      surface.width=surface.height=1;
      this.probe=surface.getContext('2d',{willReadFrequently:true});
      this.probe.imageSmoothingEnabled=false;
    }
    const original=this.ctx,c=this.probe;
    c.clearRect(0,0,1,1);c.save();c.translate(-Math.floor(pt.x),-Math.floor(pt.y));
    this.ctx=c;
    try{
      if(wall){
        const a=wallItemRect(slot,this.level,p.type);
        if(a)this.wallImage(a.side,p.type,a.s,a.w,a.z,a.h);
      }else this.sprite(p.type,slot.col,slot.row,p.rot);
      return c.getImageData(0,0,1,1).data[3]>45;
    }finally{
      this.ctx=original;c.restore();
    }
  }
  // Project the same point through each face as in sprite(), including the foot offset.
  effectPoint(p,u,v){
    const slot=ROOM_SLOTS.find(s=>s.id===p.slot);
    if(furnitureInfo(p.type).kind!=='floor'){
      const {x,y}=slotBox(slot,this.level,p.type,false,p.rot);
      return {x,y,scale:tileHalf(this.level)/58};
    }
    const b=alignedFurnitureLayout(p.type,p.rot,tileHalf(this.level));
    if(!b)return null;
    const a=furnitureVisualAnchor(this.level,slot.col,slot.row,p.type,p.rot);
    const [x,y]=this.point(a.u+b.du,a.v+b.dv);
    const dx=(u-.5)*b.w,dy=(v-1)*b.h+b.baseline;
    const shear=b.aligned?(dx-b.pivot)*(dx<b.pivot?b.sl:b.sr):0;
    return {x:x+dx,y:y+dy+shear,scale:tileHalf(this.level)/58};
  }
  sprite(id,u,v,turn=0){
    const pose=facing(id,turn),img=this.assets.get(pose.key),b=alignedFurnitureLayout(id,turn,tileHalf(this.level));
    const anchor=furnitureVisualAnchor(this.level,u,v,id,turn);
    if(!img||!b){this.furniture(id,anchor.centerU-.5,anchor.centerV-.5,turn);return;}
    const point=this.point(anchor.u+b.du,anchor.v+b.dv),ctx=this.ctx;
    const W=b.w/SCALE,H=b.h/SCALE;
    ctx.save();
    if(id==='rug'){
      const m=rugTransform(turn,W);
      ctx.translate(point[0],point[1]);
      if(m){ctx.transform(m.a,m.b,m.c,m.d,m.e,m.f);ctx.drawImage(img,0,0);}
    }else{
      ctx.translate(point[0],point[1]+b.baseline/SCALE);
      if(!b.aligned){ctx.drawImage(img,-W/2,-H,W,H);}
      else{
        // Faces meet continuously at the measured front corner. Clip in
        // screen X before the shear so the two independently aligned faces
        // neither expose a gap nor double-draw transparent pixels.
        const p=b.pivot/SCALE,top=b.top/SCALE-b.baseline/SCALE-2,bottom=b.bottom/SCALE-b.baseline/SCALE+2;
        for(const [shift,x0,x1] of [[b.sl,-W/2,p],[b.sr,p,W/2]]){
          ctx.save();ctx.beginPath();ctx.rect(x0,top,x1-x0+.01,bottom-top);ctx.clip();
          ctx.transform(1,shift,0,1,0,-shift*p);
          ctx.drawImage(img,-W/2,-H,W,H);ctx.restore();
        }
      }
    }
    ctx.restore();
  }
  render(room,selection,targets={}){
    this.lastRoom=room;this.lastSelection=selection;this.lastTargets=targets;this.level=room.level;const n=roomSize(room.level);let ctx=this.ctx;
    const W=this.tex.width,H=this.tex.height;ctx.clearRect(0,0,W,H);
    this.rect(0,0,1280,720,C.bg);
    // Ambient backdrop with muted dotted texture and stepped inner frame.
    for(let y=86;y<641;y+=18)for(let x=27;x<1254;x+=18)if(((x+y)/18|0)%2===0)this.rect(x,y,3,3,'#514a59');
    this.rect(31,87,1218,554,'#393442');this.rect(38,94,1204,540,'#5a4b52');this.rect(44,100,1192,528,'#756061');
    this.rect(47,104,1186,521,'#9a7970');
    // Floor volume, two cut-away rear walls, no near walls to block furniture.
    const P=(u,v,z=0)=>this.point(u,v,z);
    this.poly([P(0,0,-.13),P(n,0,-.13),P(n,n,-.13),P(0,n,-.13)],'#59454a',C.edge);
    this.poly([P(0,n),P(n,n),P(n,n,-.13),P(0,n,-.13)],'#997250',C.edge);
    this.poly([P(n,0),P(n,n),P(n,n,-.13),P(n,0,-.13)],'#805c49',C.edge);
    // Tall rear walls, dark timber mounting rails, mint wainscoting and
    // wallpaper cut from the independently generated approved artwork.
    for(const side of ['left','right']){
      this.wall(side,0,n,0,1.97,side==='left'?'#d6bca0':'#f2dab3',C.edge);
      this.wallImage(side,'wall-panel',0,n,0,1.97);
      this.wall(side,0,n,1.95,.08,'#654737',C.edge);
      this.wall(side,0,n,.00,.07,'#76492f',C.edge);
    }
    // Wood flooring. Individual board seams and glints, not a grid.
    this.quad(0,0,n,n,0,'#bd8e61',C.edge);
    for(let v=0;v<n;v+=.21){
      const idx=Math.round(v/.21),strip=Math.min(.21,n-v);
      this.quad(0,v,n,strip,0,['#cf9a6b','#c18b5d','#d4a477','#bc8555','#d0a176'][idx%5]);
      for(let u=(idx%7)*.19+.23;u<n-.28;u+=1.21){
        this.line(P(u,v+strip*.27,.0005),P(u+.24,v+strip*.27,.0005),'#b78559');
        this.line(P(u+.12,v+strip*.67,.0005),P(u+.33,v+strip*.67,.0005),'#e0b486');
        if(idx%3===0)this.line(P(u+.08,v+strip*.48,.0005),P(u+.14,v+strip*.54,.0005),'#af794f');
      }
      this.line(P(0,v),P(n,v),'#a8744e');
      for(let u=(idx%3)*.58+.74;u<n;u+=1.52)this.line(P(u,v),P(u,v+strip),'#a6744d');
    }
    // Large sunset window, copper pipe from the concept, and hanging brass
    // pendants. Individually textured and mapped into the room's two walls.
    this.fixtures={lamps:[]};
    for(const f of wallFixtures(room.level))this.wallImage(f.side,f.key,f.s,f.w,f.z,f.h);
    // Warm sun spilling onto the left end of the wooden floor.
    this.quad(.13,.20,Math.min(n-.26,2.10),Math.min(n-.35,2.80),.002,'#ffd99216');
    this.tex.refresh();
    ctx=this.ctx=this.foreTex.getContext();ctx.clearRect(0,0,W,H);
    const {ghost,fx}=targets;
    const paint=(slot,draw)=>{
      ctx.save();
      if(slot.id===fx?.object.slot){
        const a=slotBox(slot,room.level,room.placements[slot.id],false,room.rotations[slot.id]);
        ctx.translate(a.x+fx.dx,a.y+fx.dy);ctx.scale(fx.scale,fx.scale);ctx.translate(-a.x,-a.y);
        ctx.globalAlpha=fx.alpha;
      }else if(selection?.kind==='move'&&slot.id===selection.slot)ctx.translate(0,-3);
      draw();ctx.restore();
    };
    // Each wall decoration is a separate placing/moving item.
    for(const slot of ROOM_SLOTS.filter(s=>s.kind==='wall'&&slotOpen(s,room.level))){
      const id=room.placements[slot.id];if(!id)continue;
      const a=wallItemRect(slot,room.level,id);if(a)paint(slot,()=>{
        if(!this.wallImage(a.side,id,a.s,a.w,a.z,a.h)){
          // Fallback remains at the same mount rather than jumping to the lower row.
          this.wall(a.side,a.s,a.w,a.z,a.h,'#e6d2a5',C.edge);
        }
      });
    }
    if(ghost&&furnitureInfo(ghost.type).kind==='wall'){
      const slot=ROOM_SLOTS.find(s=>s.id===ghost.slot);
      const a=wallItemRect(slot,room.level,ghost.type);
      ctx.save();ctx.globalAlpha=targets.validTargets.has(slot.id) ? .66 : .32;
      if(a)this.wallImage(a.side,ghost.type,a.s,a.w,a.z,a.h);
      ctx.restore();
    }
    // Rugs and all floor shadows are rendered on (and clipped to) the floor
    // before any furniture is drawn. This avoids shadows on neighbouring
    // furniture, and a carpet visibly floating off an exposed room edge.
    ctx.save();ctx.beginPath();const floorCorners=[P(0,0),P(n,0),P(n,n),P(0,n)];
    ctx.moveTo(...floorCorners[0]);for(const p of floorCorners.slice(1))ctx.lineTo(...p);ctx.closePath();ctx.clip();
    for(const slot of ROOM_SLOTS.filter(s=>s.kind==='rug'&&slotOpen(s,room.level)&&room.placements[s.id]==='rug'))
      paint(slot,()=>this.sprite('rug',slot.col,slot.row,room.rotations?.[slot.id]??0));
    for(const slot of ROOM_SLOTS.filter(s=>s.kind==='floor'&&slotOpen(s,room.level)&&room.placements[s.id]&&room.placements[s.id]!=='rug'))
      this.groundShadow(room.placements[slot.id],slot.col,slot.row,room.rotations?.[slot.id]??0,selection?.slot===slot.id);
    if(ghost?.type==='rug'){
      const slot=ROOM_SLOTS.find(s=>s.id===ghost.slot);
      ctx.globalAlpha=targets.validTargets.has(slot.id) ? .7 : .35;
      this.sprite('rug',slot.col,slot.row,ghost.rot);
    }
    ctx.restore();
    // Only show editable placement guides when an item is picked. In browsing
    // mode the room looks like a miniature living space rather than a grid.
    if(selection){
      const item=selection.type;
      const kind=furnitureInfo(item)?.kind;
      for(const slot of ROOM_SLOTS.filter(s=>slotOpen(s,room.level)&&s.kind===kind)){
        const picked=(ghost?.slot||selection.slot)===slot.id,valid=targets?.validTargets?.has(slot.id),blocked=targets?.blockedTargets?.has(slot.id);
        if(slot.kind!=='wall'){
          const u=slot.col,v=slot.row;
          if(picked||valid||blocked)this.quad(u+.06,v+.06,.88,.88,.006,blocked?'#ff746c88':picked?'#f4d38d80':'#81f6cb77',picked?'#ffed80':valid?'#357961':'#ac654a');
        }else if(picked||valid||blocked){const m=wallMount(slot,room.level);if(m)this.wall(m.side,m.s,m.w,m.z,m.h,null,picked?'#fff48a':valid?'#95ffd0':'#ec8065');}
        const b=slotBox(slot,room.level,false,true);
        if(blocked){
          this.line([b.x-6,b.y-6],[b.x+6,b.y+6],'#a22d2d',3);
          this.line([b.x+6,b.y-6],[b.x-6,b.y+6],'#a22d2d',3);
        }
        if(picked){
          ctx.save();ctx.lineWidth=4;ctx.strokeStyle='#fff4a1';ctx.beginPath();
          ctx.ellipse(b.x,b.y,b.w*.46,b.h*.46,0,0,Math.PI*2);ctx.stroke();ctx.restore();
        }
      }
    }
    // Painter's algorithm: far objects first. Each object has proper visible
    // top and side planes, shadow and front details, with no label on the art.
    const floor=ROOM_SLOTS.filter(s=>s.kind==='floor'&&slotOpen(s,room.level)&&room.placements[s.id])
      .sort((a,b)=>{
        const pose=s=>furnitureVisualAnchor(room.level,s.col,s.row,room.placements[s.id],room.rotations?.[s.id]??0);
        const pa=pose(a),pb=pose(b);
        return pa.centerU+pa.centerV-pb.centerU-pb.centerV||a.row-b.row;
      });
    for(const s of floor)if(room.placements[s.id]!=='rug')paint(s,()=>this.sprite(room.placements[s.id],s.col,s.row,room.rotations?.[s.id]??0));
    if(ghost&&furnitureInfo(ghost.type).kind==='floor'){
      const slot=ROOM_SLOTS.find(s=>s.id===ghost.slot);
      ctx.save();ctx.globalAlpha=targets.validTargets.has(slot.id) ? .66 : .32;
      this.sprite(ghost.type,slot.col,slot.row,ghost.rot);ctx.restore();
    }
    const chosen=ghost||selection;
    if(chosen?.slot){
      const b=slotBox(ROOM_SLOTS.find(s=>s.id===chosen.slot),room.level,chosen.type,false,chosen.rot);
      const x=b.x,y=Math.max(114,b.y-b.h/2-10);
      this.poly([[x-13,y-14],[x+13,y-14],[x,y]],'#ffed79','#673922');
    }
    this.foreTex.refresh();this.ctx=this.tex.getContext();
  }
}

export function isoFurnitureIcon(id){return iconPath(id);}
