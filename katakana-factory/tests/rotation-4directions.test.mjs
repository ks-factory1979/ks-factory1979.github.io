import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import crypto from 'node:crypto';
import {FLOOR_ART,ALL_ROOM_ART,facing,artPath} from '../src/staffroom/StaffRoomAssets.js';
import {CONTACT_HINTS} from '../src/staffroom/FurnitureContact.js';
import {furnitureFootprint,furniturePoseLayout,ISO} from '../src/staffroom/IsoRoomGeometry.js';
import {FURNITURE,ROOM_SLOTS,slotOpen,defaultRoom,purchaseAndPlace,ownedAvailable,rotationAt,normalizeRoom,rotateFurniture,removeFurniture} from '../src/staffroom/StaffRoomState.js';
for(const id of Object.keys(FLOOR_ART)){
test(id+' four independent files and contacts within footprint',()=>{
 const hashes=[];
 for(let turn=0;turn<4;turn++){
  const pose=facing(id,turn);assert.deepEqual(pose,{key:id+'-'+turn,mirror:false});
  assert(ALL_ROOM_ART.includes(pose.key));
  const bytes=fs.readFileSync(new URL('../'+artPath(pose.key),import.meta.url));
  assert.equal(bytes.toString('hex',0,8),'89504e470d0a1a0a');
  hashes.push(crypto.createHash('sha256').update(bytes).digest('hex'));
  const f=furnitureFootprint(id,turn),l=furniturePoseLayout(id,turn);
  assert(l.w>0&&l.h>0&&Number.isFinite(l.du)&&Number.isFinite(l.dv));
  if(id==='rug')continue;
  for (const [x,y] of CONTACT_HINTS[pose.key]){
   const dx=l.w*(x-.5),dy=.10+l.h*(y-1);
   const u=(dx+dy/ISO.slope)/2+l.du,v=(-dx+dy/ISO.slope)/2+l.dv;
   assert(u>=f.uMin-.001&&u<=f.uMax+.001&&v>=f.vMin-.001&&v<=f.vMax+.001, pose.key+' contact');
  }
 }
 assert.equal(new Set(hashes).size,4);
});
test(id+' purchase rotate save store and reuse',()=>{
 let room={...defaultRoom(),level:3,wallet:10000};
 const item=FURNITURE.find(i=>i.id===id);assert(item);
 let res,slot;
 for(const s of ROOM_SLOTS.filter(s=>slotOpen(s,3))){
  res=purchaseAndPlace(room,id,s.id,new Date((id.startsWith('season-')?id.slice(7,14):'2027-01')+'-15T12:00:00+09:00'));if(res.ok){slot=s.id;break;}
 }
 assert(slot);room=res.room;const wallet=room.wallet;
 assert(wallet<10000);assert.equal(room.inventory[id],1);
 for(let t=1;t<=4;t++){
  res=rotateFurniture(room,slot);assert(res.ok,id+' '+t);room=res.room;
  assert.equal(rotationAt(room,slot),t%4);
  assert.deepEqual(normalizeRoom(JSON.parse(JSON.stringify(room))),room);
  assert.equal(room.wallet,wallet);assert.equal(room.inventory[id],1);
 }
 res=removeFurniture(room,slot);assert(res.ok);assert.equal(ownedAvailable(res.room,id),1);
 res=purchaseAndPlace(res.room,id,slot,new Date('2027-02-01T00:00:00+09:00'));assert(res.ok);assert.equal(res.room.wallet,wallet);assert.equal(res.room.inventory[id],1);
});
}
test('coffee long axis preserved at opposite poses',()=>{
 assert.deepEqual(furnitureFootprint('coffee',0),furnitureFootprint('coffee',2));
 assert.deepEqual(furnitureFootprint('coffee',1),furnitureFootprint('coffee',3));
});
