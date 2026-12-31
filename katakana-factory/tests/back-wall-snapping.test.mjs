import test from 'node:test';
import assert from 'node:assert/strict';
import {FLOOR_ART} from '../src/staffroom/StaffRoomAssets.js';
import {ISO, BACK_WALL_CLEARANCE, furnitureAnchor, furnitureVisualAnchor, alignedFurnitureLayout, slotBox, project, tileHalf} from '../src/staffroom/IsoRoomGeometry.js';
import {roomSize} from '../src/staffroom/RoomDimensions.js';
import {intersects, furnitureRect} from '../src/staffroom/RoomPlacement.js';
import {ROOM_SLOTS,slotOpen,defaultRoom,purchaseAndPlace,normalizeRoom,rotateFurniture,moveFurniture,roomConflicts} from '../src/staffroom/StaffRoomState.js';
const ids=Object.keys(FLOOR_ART).filter(id=>id!=='rug');
const near=(a,b,eps=1e-8)=>assert.ok(Math.abs(a-b)<eps,`${a} != ${b}`);
function rect(level,slot,id,t,visible=true){
 const a=(visible?furnitureVisualAnchor:furnitureAnchor)(level,slot.col,slot.row,id,t),l=alignedFurnitureLayout(id,t);
 let us=l.contacts.map(([x,y])=>a.u+l.du+(x+y/ISO.slope)/2),vs=l.contacts.map(([x,y])=>a.v+l.dv+(-x+y/ISO.slope)/2);
 return {a,u0:Math.min(...us),u1:Math.max(...us),v0:Math.min(...vs),v1:Math.max(...vs)};
}
const slots=level=>ROOM_SLOTS.filter(s=>s.kind==='floor'&&slotOpen(s,level));

test('44 rotations at every level and floor slot: back edge near wall, no out-of-room contact or changes to center slots',()=>{
 let checked=0,wall=0,largest=0;
 for(const level of [1,2,3])for(const s of slots(level))for(const id of ids)for(const t of [0,1,2,3]){
  const old=rect(level,s,id,t,false),shown=rect(level,s,id,t),n=roomSize(level);
  assert(shown.u0>=-1e-8&&shown.v0>=-1e-8&&shown.u1<=n+1e-8&&shown.v1<=n+1e-8);
  if(s.col===0){near(shown.u0,Math.min(old.u0,BACK_WALL_CLEARANCE));wall++;largest=Math.max(largest,old.u0-shown.u0);}
  else near(shown.u0,old.u0);
  if(s.row===0){near(shown.v0,Math.min(old.v0,BACK_WALL_CLEARANCE));wall++;largest=Math.max(largest,old.v0-shown.v0);}
  else near(shown.v0,old.v0);
  near(shown.u1-shown.u0,old.u1-old.u0);near(shown.v1-shown.v0,old.v1-old.v0);
  const l=alignedFurnitureLayout(id,t,tileHalf(level)),p=project(level,shown.a.u+l.du,shown.a.v+l.dv),b=slotBox(s,level,id,false,t);
  near(b.x,p[0]);near(b.y,p[1]+(l.top+l.bottom)*.5);
  checked++;
 }
 assert.equal(checked,ids.length*308);assert.equal(wall,ids.length*120);assert(largest>.40);
});

test('all previously legal furniture pairs across the three room sizes remain visually non-overlapping by measured contact bounds',()=>{
 let pairs=0;
 for(const level of [1,2,3]){
  const entries=[];
  for(const s of slots(level))for(const id of ids)for(const t of [0,1,2,3])entries.push({s,id,t,old:furnitureRect(level,s,id,t),now:rect(level,s,id,t)});
  for(let i=0;i<entries.length;i++)for(let j=i+1;j<entries.length;j++){
   const a=entries[i],b=entries[j];
   if(a.s.id===b.s.id||intersects(a.old,b.old))continue;
   assert(!intersects(a.now,b.now),`${level}/${a.s.id}/${a.id}/${a.t} overlaps ${b.s.id}/${b.id}/${b.t}`);
   pairs++;
  }
 }
 assert(pairs>1000000);
});

test('rug is kept centered and wall fixtures are untouched',()=>{
 for(const level of [1,2,3])for(const s of slots(level))for(let t=0;t<4;t++)
  assert.deepEqual(furnitureVisualAnchor(level,s.col,s.row,'rug',t),furnitureAnchor(level,s.col,s.row,'rug',t));
});

test('purchased wall-side furniture keeps position, ownership, rotation and wallet on saved reload',()=>{
 let r={...defaultRoom(),wallet:9000,level:3};let p=purchaseAndPlace(r,'bookshelf','f0-2');
 assert(p.ok);r=p.room;const wallet=r.wallet;
 for(let t=1;t<=4;t++){
  p=rotateFurniture(r,'f0-2');assert(p.ok);r=p.room;
  assert.equal(r.rotations['f0-2']??0,t%4);
  assert.equal(r.wallet,wallet);assert.equal(r.inventory.bookshelf,1);
  assert.deepEqual(normalizeRoom(JSON.parse(JSON.stringify(r))),r);
 }
 p=moveFurniture(r,'f0-2','f2-0');assert(p.ok);assert.equal(p.room.wallet,wallet);assert.deepEqual(roomConflicts(p.room),[]);
});
