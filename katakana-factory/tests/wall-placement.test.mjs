import test from 'node:test';
import assert from 'node:assert/strict';
import {ROOM_SLOTS,slotInfo,slotOpen,defaultRoom,addFurniture,moveFurniture,purchaseAndPlace,removeFurniture,ownedAvailable,normalizeRoom,expandRoom,rotateFurniture,StaffRoomStorage,STAFFROOM_STORAGE_KEY} from '../src/staffroom/StaffRoomState.js';
import {wallMount,wallItemRect,canHang,wallFixtures,wallOverlap} from '../src/staffroom/WallPlacement.js';
import {slotBox,nearestSlot} from '../src/staffroom/IsoRoomGeometry.js';
function room(level=1,wallet=1000){return {...defaultRoom(),level,wallet}}
test('window-side upper clock available at all 3 room levels and fixtures excluded',()=>{
 for(let level=1;level<=3;level++){
  const slots=ROOM_SLOTS.filter(s=>s.kind==='wall'&&slotOpen(s,level));
  assert.equal(slots.filter(s=>s.tier==='upper'&&s.side==='left').length,level);
  assert.equal(canHang(slotInfo('wu3'),level,'clock'),true);
  assert.equal(canHang(slotInfo('wu3'),level,'poster'),false);
  assert.equal(canHang(slotInfo('wu3'),level,'notice'),false);
  for(const s of slots)for(const id of ['clock','poster','notice']){
   const r=wallItemRect(s,level,id);
   if(canHang(s,level,id))assert(!wallFixtures(level).some(f=>wallOverlap(r,f)),s.id+':'+id);
  }
 }
});
test('purchase placed clock then moves free, saves, stores and replaces free',async()=>{
 let r=purchaseAndPlace(room(),'clock','w2');
 assert(r.ok);assert.equal(r.room.wallet,700);
 r=moveFurniture(r.room,'w2','wu3');assert(r.ok);assert.equal(r.room.wallet,700);
 assert.equal(r.room.inventory.clock,1);assert.equal(r.room.placements.wu3,'clock');
 assert.equal(rotateFurniture(r.room,'wu3').ok,false);
 const m=new Map;const storage=new StaffRoomStorage(()=>({getItem:k=>m.get(k),setItem:(k,v)=>m.set(k,v)}));
 await storage.change(()=>r);r={room:storage.read()};
 assert.equal(r.room.placements.wu3,'clock');
 r=removeFurniture(r.room,'wu3');assert(r.ok);assert.equal(ownedAvailable(r.room,'clock'),1);
 r=purchaseAndPlace(r.room,'clock','wu3');assert(r.ok);assert.equal(r.room.wallet,700);
 assert.equal(r.room.inventory.clock,1);
});
test('window and fixture collision/blocked expansion never charge, invalid swaps are atomic',()=>{
 let r=room();
 for(const id of ['poster','notice']){const a=purchaseAndPlace(r,id,'wu3');assert(!a.ok);assert.deepEqual(a.room,r)}
 assert(!purchaseAndPlace(r,'clock','wu4').ok);
 r={...r,level:2,placements:{wu3:'clock',wu4:'poster'},inventory:{clock:1,poster:1}};
 let res=moveFurniture(r,'wu3','wu4');assert(!res.ok);assert.deepEqual(res.room,r);
 const b=moveFurniture(r,'wu4','w4');assert(b.ok);
 const c=moveFurniture(b.room,'wu3','wu4');assert(c.ok);assert.equal(c.room.inventory.clock,1);
});
test('all legacy wall positions and new clock survive normalization and expansion',()=>{
 let r=room(1,2500);
 r={...r,placements:{w0:'poster',w1:'notice',w2:'clock',wr0:'poster',wu3:'clock'},inventory:{clock:2,poster:2,notice:1}};
 assert.deepEqual(normalizeRoom(r),r);
 const expanded=expandRoom(r);assert(expanded.ok);assert.deepEqual(expanded.room.placements,r.placements);
 assert.deepEqual(normalizeRoom(expanded.room),expanded.room);
 for(let level=1;level<=3;level++)for(const s of ROOM_SLOTS.filter(s=>s.kind==='wall'&&slotOpen(s,level))){
  const b=slotBox(s,level,false,true);
  assert(b.w>0&&b.h>0&&b.clip.startsWith('polygon('));
  assert.equal(nearestSlot(ROOM_SLOTS.filter(q=>slotOpen(q,level)),level,b.x,b.y,'wall'),s.id);
 }
});

test('upper lamp-side slots are entirely clear of both pendants & the pipe for all 3 decorations',()=>{
 for(let level=1;level<=3;level++){
  const mounts=ROOM_SLOTS.filter(s=>s.side==='right'&&s.tier==='upper'&&slotOpen(s,level));
  assert.equal(mounts.length,level+1);
  for(const slot of mounts)for(const id of ['clock','poster','notice']){
   assert(canHang(slot,level,id),slot.id+':'+id);
   assert(!wallFixtures(level).some(f=>wallOverlap(wallItemRect(slot,level,id),f)),slot.id+':'+id);
   assert(!wallFixtures(level).some(f=>wallOverlap(wallMount(slot,level),f)),slot.id+':guide');
  }
  if(level<3)assert(!slotOpen(slotInfo('wru'+(level+2)),level));
 }
});
test('existing clock moves to either lamp-side slot without purchase, persists and remains when expanding',()=>{
 const r={...room(1,700),placements:{wu3:'clock'},inventory:{clock:1}};
 const a=moveFurniture(r,'wu3','wru1');assert(a.ok);
 const b=moveFurniture(a.room,'wru1','wru2');assert(b.ok);
 assert.equal(b.room.wallet,700);assert.equal(b.room.inventory.clock,1);
 assert.deepEqual(normalizeRoom(b.room),b.room);
 const c=expandRoom(b.room);assert(c.ok);assert.deepEqual(normalizeRoom(c.room).placements,b.room.placements);
 assert(canHang(slotInfo('wru2'),2,'clock'));
 assert(!purchaseAndPlace(b.room,'clock','wru3').ok);
});
