import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import {FLOOR_ART,facing,artPath} from '../src/staffroom/StaffRoomAssets.js';
import {FURNITURE_EDGES,RUG_AXES} from '../src/staffroom/FurnitureAlignment.js';
import {ISO,tileHalf,project,furnitureFootprint,furnitureAnchor,furnitureVisualAnchor,furniturePoseLayout,alignedFurnitureLayout,slotBox,rugTransform} from '../src/staffroom/IsoRoomGeometry.js';
import {CONTACT_ASPECTS} from '../src/staffroom/FurnitureContact.js';
import {ROOM_SLOTS,roomSize,slotOpen,defaultRoom,purchaseAndPlace,rotationAt,normalizeRoom,rotateFurniture,removeFurniture,moveFurniture} from '../src/staffroom/StaffRoomState.js';
const near=(a,b,eps=1e-9)=>assert(Math.abs(a-b)<eps,`${a} != ${b}`);
const ids=Object.keys(FLOOR_ART),solid=ids.filter(id=>id!=='rug'&&!id.startsWith('season-'));
const fslots=level=>ROOM_SLOTS.filter(s=>s.kind==='floor'&&slotOpen(s,level));
const hash=x=>crypto.createHash('sha256').update(JSON.stringify(x)).digest('hex');
const geometrySnapshot=()=>solid.flatMap(id=>[0,1,2,3].flatMap(t=>[1,2,3].flatMap(level=>fslots(level).map(s=>furnitureAnchor(level,s.col,s.row,id,t)))));
test('same collision geometry as deployed v1.2.7 across every slot, pose and level',()=>{assert.equal(hash(geometrySnapshot()),'aaa7640e865aeec4d5a646144139032442c4b96b413026481b02894276c5cd47');});
for(const id of ids){
test(id+' all rotations: edges align with floor, no distortion, contacts inside every saved footprint',()=>{
 for(let turn=0;turn<4;turn++){
  const pose=facing(id,turn),edge=FURNITURE_EDGES[pose.key],old=furniturePoseLayout(id,turn),l=alignedFurnitureLayout(id,turn);
  assert.equal(pose.mirror,false);assert.equal(l.key,pose.key);
  assert(l.scale<=old.scale+1e-8);
  if(edge){near(edge[0]+l.sl,ISO.slope);near(edge[1]+l.sr,-ISO.slope);near(l.w/l.h,CONTACT_ASPECTS[pose.key]);}
  if(id==='lamp'){assert(!l.aligned);near(l.sl,0);near(l.sr,0);}
  if(id==='rug'){
   const r=RUG_AXES[pose.key];assert(r);const t=rugTransform(turn,old.w);
   assert(t.a*t.d-t.b*t.c>0);
   near(Math.abs(t.majorSlope),ISO.slope);near(Math.abs(t.minorSlope),ISO.slope);
   near((t.b*r.cos+t.d*r.sin)/(t.a*r.cos+t.c*r.sin),t.majorSlope,1e-6);
   near((-t.b*r.sin+t.d*r.cos)/(-t.a*r.sin+t.c*r.cos),t.minorSlope,1e-6);
   continue;
  }
  const f=furnitureFootprint(id,turn);
  for(let level=1;level<=3;level++)for(const s of fslots(level)){
   const a=furnitureAnchor(level,s.col,s.row,id,turn),half=tileHalf(level),m=alignedFurnitureLayout(id,turn,half);
   const visible=furnitureVisualAnchor(level,s.col,s.row,id,turn);
   const q=project(level,visible.u+m.du,visible.v+m.dv),b=slotBox(s,level,id,false,turn);
   assert(b.w>=m.w-1e-7&&b.h>=m.bottom-m.top-1e-7);near(b.x,q[0]);near(b.y,q[1]+(m.top+m.bottom)/2);
   for(const [x,y] of m.contacts){
    const U=a.u+m.du+(x+y/ISO.slope)/(2*half),V=a.v+m.dv+(-x+y/ISO.slope)/(2*half);
    assert(U>=a.u+f.uMin-.001&&U<=a.u+f.uMax+.001&&V>=a.v+f.vMin-.001&&V<=a.v+f.vMax+.001,`${pose.key} contact ${level}/${s.id}`);
    assert(U>=.129&&V>=.129&&U<=roomSize(level)-.049&&V<=roomSize(level)-.049);
   }
  }
 }
});
}
test('unchanged save and purchase/rotation/storage semantics at three levels',()=>{
 for(let level=1;level<=3;level++)for(const id of ids){
  let r={...defaultRoom(),level,wallet:10000},slot;
  for(const s of ROOM_SLOTS.filter(s=>slotOpen(s,level))){const q=purchaseAndPlace(r,id,s.id,new Date((id.startsWith('season-')?id.slice(7,14):'2027-01')+'-15T12:00:00+09:00'));if(q.ok){r=q.room;slot=s.id;break;}}
  assert(slot);const wallet=r.wallet;
  for(let t=1;t<=4;t++){const q=rotateFurniture(r,slot);assert(q.ok);r=q.room;assert.equal(rotationAt(r,slot),t%4);assert.deepEqual(normalizeRoom(JSON.parse(JSON.stringify(r))),r);assert.equal(r.wallet,wallet);assert.equal(r.inventory[id],1);}
  const q=removeFurniture(r,slot);assert(q.ok);const x=purchaseAndPlace(q.room,id,slot,new Date('2027-02-01T00:00:00+09:00'));assert(x.ok);assert.equal(x.room.wallet,wallet);assert.equal(x.room.inventory[id],1);
 }
});
