import test from 'node:test';import assert from 'node:assert/strict';
import {SEASONAL_CATALOG,seasonalActive,jstMonth,seasonalSeen,markSeasonalSeen,SEASONAL_SEEN_KEY} from '../src/staffroom/SeasonalCatalog.js?v=1.3.3';
import {defaultRoom,normalizeRoom,forSale,purchaseAndPlace,removeFurniture,rotateFurniture,moveFurniture,ownedAvailable,StaffRoomStorage,STAFFROOM_STORAGE_KEY} from '../src/staffroom/StaffRoomState.js';
import {placeThemeFurniture} from '../src/staffroom/ThemeRoomCatalog.js?v=1.3.0';
import {alignedFurnitureLayout} from '../src/staffroom/IsoRoomGeometry.js';
const id='season-2027-01-kadomatsu', date=s=>new Date(s), jan=date('2027-01-15T12:00:00+09:00'), feb=date('2027-02-01T00:00:00+09:00');
test('January limited price and exact JST purchase boundaries, permanent catalog unchanged',()=>{
 const item=SEASONAL_CATALOG.find(x=>x.id===id);assert.equal(item.price,650);
 for(const [t,valid] of [['2026-12-31T14:59:59.999Z',false],['2026-12-31T15:00:00.000Z',true],['2027-01-31T14:59:59.999Z',true],['2027-01-31T15:00:00.000Z',false]]){
  assert.equal(forSale(id,date(t)),valid);assert.equal(seasonalActive(date(t))?.id===id,valid);assert(forSale('chair',date(t)));
 }
 const r={...defaultRoom(),wallet:1000};assert.strictEqual(purchaseAndPlace(r,id,'f0-0',feb).room,r);assert.strictEqual(purchaseAndPlace({...r,wallet:649},id,'f0-0',jan).ok,false);
});
test('one paid purchase, free reuse after expiration, four height-preserving orientations, saved ownership',()=>{
 let r={...defaultRoom(),wallet:1000,level:3};let q=purchaseAndPlace(r,id,'f0-0',jan);assert(q.ok);r=q.room;assert.equal(r.wallet,350);
 const h=alignedFurnitureLayout(id,0).h;
 for(let i=0;i<4;i++){q=rotateFurniture(r,'f0-0');assert(q.ok);r=q.room;assert(Math.abs(alignedFurnitureLayout(id,i).h/h-1)<.000001);}
 q=moveFurniture(r,'f0-0','f2-0');assert(q.ok);r=q.room;
 assert.strictEqual(purchaseAndPlace(r,id,'f0-0',feb).ok,false);
 r=removeFurniture(r,'f2-0').room;assert.equal(ownedAvailable(r,id),1);q=purchaseAndPlace(r,id,'f0-1',feb);assert(q.ok);assert.equal(q.room.wallet,350);
 assert.deepEqual(normalizeRoom(q.room),q.room);
});
test('all three theme rooms, lifetime and legacy first room are preserved by seasonal purchase and later reads',async()=>{
 let r={...defaultRoom(),wallet:15000,lifetimeEarned:20000,level:2};for(const [room,type] of [['cafe','cafe-bread'],['coast','coast-chair'],['astro','astro-beanbag']]){
  const q=placeThemeFurniture(r,room,{type,key:room,rot:0,u:3,v:3});assert(q.ok);r=q.room;
 }
 r=purchaseAndPlace(r,'clock','w0').room;r=purchaseAndPlace(r,'chair','f2-2').room;
 const before=structuredClone(r), db=new Map([[STAFFROOM_STORAGE_KEY,JSON.stringify(r)]]),store=new StaffRoomStorage(()=>({getItem:k=>db.get(k)??null,setItem:(k,v)=>db.set(k,v)}));
 const q=await store.change(s=>purchaseAndPlace(s,id,'f0-0',jan));assert(q.ok);r=store.read();
 assert.equal(r.wallet,before.wallet-650);assert.equal(r.lifetimeEarned,before.lifetimeEarned);assert.deepEqual(r.themeRooms,before.themeRooms);assert.equal(r.placements.w0,'clock');assert.equal(r.placements['f2-2'],'chair');assert.equal(r.inventory[id],1);
});
test('monthly notice seen once and independent from purchases and currency',()=>{
 const db=new Map(), backend=()=>({getItem:k=>db.get(k)??null,setItem:(k,v)=>db.set(k,v)});
 assert.equal(seasonalSeen(id,backend),false);markSeasonalSeen(id,backend);assert(seasonalSeen(id,backend));assert.deepEqual(JSON.parse(db.get(SEASONAL_SEEN_KEY)),[id]);assert.equal(seasonalSeen('season-2027-02-other',backend),false);assert.equal(db.size,1);
});
