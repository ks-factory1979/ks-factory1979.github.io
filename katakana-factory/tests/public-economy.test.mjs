import test from 'node:test';import assert from 'node:assert/strict';
import { STAFFROOM_STORAGE_KEY, StaffRoomStorage, defaultRoom, roomSize, FURNITURE, purchaseAndPlace, removeFurniture, ownedAvailable, buyExpansion, creditRun, normalizeRoom, roomConflicts } from '../src/staffroom/StaffRoomState.js';
import { OWNER_TRIAL_PREVIEW, staffRoomEnabled } from '../src/game/BuildMode.js';
import { Storage } from '../src/game/Storage.js';
import { GameSession } from '../src/game/GameSession.js';
import { CONFIG } from '../src/config.js';
import fs from 'node:fs';
const products=JSON.parse(fs.readFileSync(new URL('../data/products240.json',import.meta.url))).products;
const completed=(attempted=true)=>{const s=new GameSession(products,CONFIG);s.attempted=attempted;s.advance(60000);s.realElapsed=60000;return s;};
test('public release enables room, disables bypass, all prices exact and first purchase affordable',()=>{
 assert.equal(OWNER_TRIAL_PREVIEW,false);assert.equal(staffRoomEnabled(),true);assert.equal(defaultRoom().wallet,0);assert.equal(FURNITURE.filter(i=>!i.month).length,15);
 assert.equal(FURNITURE.filter(i=>!i.month).reduce((n,item)=>n+item.price,0),11800);assert.equal(new Storage(()=>({getItem:()=>null})).canAccessAdvanced(),false);
 let room=creditRun(defaultRoom(),completed()).room;assert.equal(room.wallet,200);
 const bought=purchaseAndPlace(room,'poster','w0');assert.equal(bought.ok,true);assert.equal(bought.room.wallet,0);
});
test('genuine finish only, one receipt per run, no other credits',()=>{
 const room=defaultRoom(),s=completed(),result=creditRun(room,s);
 assert.equal(result.room.wallet,200);assert.equal(creditRun(result.room,s).room.wallet,200);
 assert.equal(creditRun(room,completed(false)).ok,false);
 assert.equal(creditRun(room,new GameSession(products,CONFIG)).ok,false);
 for(const patch of [{realElapsed:599},{clockManipulated:true},{mode:'tutorial'},{recordEligible:false},{seed:1}])assert.equal(creditRun(room,Object.assign(completed(),patch)).ok,false);
});
test('purchase only when eligible, storage/reuse free, failed geometry no charge and paid expansion',()=>{
 let room={...defaultRoom(),level:1,wallet:6000}; // legacy paid expansion prices
 const wrong=purchaseAndPlace(room,'poster','f0-0');assert.equal(wrong.ok,false);assert.equal(wrong.room.wallet,6000);
 room=purchaseAndPlace(room,'poster','w0').room;assert.equal(room.wallet,5800);assert.equal(room.inventory.poster,1);
 room=removeFurniture(room,'w0').room;assert.equal(ownedAvailable(room,'poster'),1);
 room=purchaseAndPlace(room,'poster','w1').room;assert.equal(room.wallet,5800);assert.equal(ownedAvailable(room,'poster'),0);
 room=purchaseAndPlace(room,'poster','w2').room;assert.equal(room.wallet,5600);assert.equal(room.inventory.poster,2);
 room=buyExpansion(room).room;assert.equal(room.wallet,4000);assert.equal(room.level,2);
 room=buyExpansion(room).room;assert.equal(room.wallet,1000);assert.equal(room.level,3);assert.equal(buyExpansion(room).ok,false);
 assert.equal(roomConflicts(room).length,0);
});
test('wallet, placement, inventory and receipts persist atomically in public key only',async()=>{
 const data=new Map([['katakana-factory-staffroom-owner-trial-v1','untouched']]);const backend=()=>({getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v)});
 const storage=new StaffRoomStorage(backend),s=completed();
 await storage.change(room=>creditRun(room,s));await storage.change(room=>creditRun(room,s));
 await storage.change(room=>purchaseAndPlace(room,'poster','w0'));
 const after=new StaffRoomStorage(backend).read();assert.equal(after.wallet,0);assert.equal(after.placements.w0,'poster');assert.equal(after.inventory.poster,1);
 assert.equal(data.get('katakana-factory-staffroom-owner-trial-v1'),'untouched');assert.ok(data.has(STAFFROOM_STORAGE_KEY));
});

test('new staff room starts at 6 by 6 without paying or unlocking any other room',async()=>{
 let raw=null;
 const store=new StaffRoomStorage(()=>({getItem:()=>raw,setItem:(_,s)=>{raw=s}}));
 const room=store.read();
 assert.equal(room.level,3);assert.equal(roomSize(room.level),6);
 assert.equal(room.wallet,0);assert.equal(room.lifetimeEarned,0);
 assert.equal(raw,null);assert.equal(buyExpansion(room).ok,false);
 const result=await store.change(s=>creditRun(s,completed()));
 assert.equal(result.room.level,3);assert.equal(result.room.wallet,200);
 assert.equal(result.room.lifetimeEarned,200);assert.deepEqual(result.unlocked,[]);
 await store.change(s=>creditRun(s,completed()));
 const placed=await store.change(s=>purchaseAndPlace(s,'chair','f5-5'));
 assert(placed.ok);assert.equal(store.read().placements['f5-5'],'chair');
 assert.equal(store.read().wallet,50);assert.equal(store.read().lifetimeEarned,400);
});
