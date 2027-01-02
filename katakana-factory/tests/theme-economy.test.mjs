import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';
import {STAFFROOM_STORAGE_KEY,StaffRoomStorage,defaultRoom,normalizeRoom,creditRun,purchaseAndPlace,removeFurniture,buyExpansion} from '../src/staffroom/StaffRoomState.js';
import {THEMES,unlockedTheme,unlockedSince,themeAvailable,validThemeLayout,placeThemeFurniture,removeThemeFurniture,clearThemeLayout,restoreThemeLayout} from '../src/staffroom/ThemeRoomCatalog.js?v=1.3.0';
import {makeModel} from '../rooms/model.mjs';
const funded=(wallet=20000,lifetimeEarned=15000)=>({...defaultRoom(),wallet,lifetimeEarned});
const p=(type,key='one',rot=0,u=3,v=3)=>({type,key,rot,u,v});
test('schema1 migration preserves every original wallet, inventory, placement, rotation and receipt; schema2 stable',()=>{
 const old={schemaVersion:1,level:2,wallet:3400,inventory:{clock:1,chair:1},placements:{wr2:'clock','f1-1':'chair'},rotations:{'f1-1':3},receipts:{a:1700,b:1700,c:1700}};
 const s=normalizeRoom(old);assert.equal(s.schemaVersion,2);for(const k of ['level','wallet','inventory','placements','rotations','receipts'])assert.deepEqual(s[k],old[k]);
 assert.equal(s.lifetimeEarned,5650);assert.deepEqual(s.themeRooms,defaultRoom().themeRooms);assert.deepEqual(normalizeRoom(s),s);
 const noReceipts=normalizeRoom({...old,receipts:{}});assert.equal(noReceipts.wallet,3400);assert.equal(noReceipts.lifetimeEarned,5650);
});
test('cumulative unlock gates are exact and unaffected by spending',()=>{
 for(const [id,t] of Object.entries(THEMES)){assert.equal(unlockedTheme(funded(99999,t.unlockAt-1),id),false);assert(unlockedTheme(funded(0,t.unlockAt),id));}
 assert.deepEqual(unlockedSince(funded(0,2499),funded(0,2500)),['cafe']);
 const s=placeThemeFurniture(funded(1000,2500),'cafe',p('cafe-trolley'));assert(s.ok);assert.equal(s.room.wallet,300);assert.equal(s.room.lifetimeEarned,2500);assert(unlockedTheme(s.room,'cafe'));
});
test('locked room, wrong room item, lack of money and bad geometry all refuse without charging',()=>{
 const locked=funded(10000,2499);assert.strictEqual(placeThemeFurniture(locked,'cafe',p('cafe-bread')).room,locked);
 const s=funded(15000);assert(!placeThemeFurniture(s,'cafe',p('astro-sofa')).ok);assert(!placeThemeFurniture(funded(699,2500),'cafe',p('cafe-trolley')).ok);
 assert(!placeThemeFurniture(s,'coast',p('coast-chair','x',0,0,3)).ok);
 const a=placeThemeFurniture(s,'cafe',p('cafe-bread'));assert(a.ok);const collision=placeThemeFurniture(a.room,'cafe',p('cafe-cake','two'));assert(!collision.ok);assert.strictEqual(collision.room,a.room);
});
test('shared wallet across all rooms and first room; rotation, move, storage and reuse free',()=>{
 let s=funded(10000);s=placeThemeFurniture(s,'cafe',p('cafe-bread')).room;assert.equal(s.wallet,9000);
 s=placeThemeFurniture(s,'coast',p('coast-chair','two')).room;assert.equal(s.wallet,7900);
 s=placeThemeFurniture(s,'astro',p('astro-beanbag','three')).room;assert.equal(s.wallet,7000);
 s=purchaseAndPlace(s,'poster','w0').room;assert.equal(s.wallet,6800);
 for(let i=1;i<=4;i++){const a=placeThemeFurniture(s,'cafe',p('cafe-bread','one',i%4),{existing:true});assert(a.ok);s=a.room;assert.equal(s.wallet,6800)}
 s=removeThemeFurniture(s,'cafe','one').room;assert.equal(themeAvailable(s,'cafe','cafe-bread'),1);
 s=placeThemeFurniture(s,'cafe',p('cafe-bread','new',2,4,4)).room;assert.equal(s.wallet,6800);assert.equal(themeAvailable(s,'cafe','cafe-bread'),0);
 assert.equal(s.placements.w0,'poster');assert.equal(s.themeRooms.coast.placements.length,1);assert.equal(s.themeRooms.astro.placements.length,1);
 assert.deepEqual(normalizeRoom(s),s);
});
test('undo clears layout only, never refunds purchases; saved ownership stays',()=>{
 let s=funded(3000,2500);const prev=s.themeRooms.cafe.placements;
 s=placeThemeFurniture(s,'cafe',p('cafe-bread')).room;const placed=s.themeRooms.cafe.placements;
 s=restoreThemeLayout(s,'cafe',placed,prev).room;assert.equal(s.wallet,2000);assert.equal(themeAvailable(s,'cafe','cafe-bread'),1);
 s=placeThemeFurniture(s,'cafe',p('cafe-bread','again')).room;assert.equal(s.wallet,2000);
 assert(!restoreThemeLayout(s,'cafe',[],placed).ok);s=clearThemeLayout(s,'cafe').room;assert.equal(s.wallet,2000);assert.equal(s.themeRooms.cafe.inventory['cafe-bread'],1);
});
test('once-only real credit advances earned total and triggers unlock at threshold',()=>{
 const session={runId:'abc',mode:'normal',recordEligible:true,clockManipulated:false,seed:null,ended:true,config:{durationMs:60000},attempted:true,realElapsed:60000,score:{summary:()=>({money:30})}};
 let s=funded(100,2300);const r=creditRun(s,session);assert(r.ok);assert.equal(r.room.lifetimeEarned,2530);assert.equal(r.room.wallet,330);assert.deepEqual(r.unlocked,['cafe']);assert.equal(creditRun(r.room,session).room.lifetimeEarned,2530);
});
test('two stores share one same-origin save, old first-room mutations keep new room data; corrupted future schema untouched',async()=>{
 const db=new Map([[STAFFROOM_STORAGE_KEY,JSON.stringify({...funded(8000),level:1})],['katakana-factory-theme-trial-v1-cafe','untouched']]);const backend=()=>({getItem:k=>db.get(k)??null,setItem:(k,v)=>db.set(k,v)});
 const a=new StaffRoomStorage(backend),b=new StaffRoomStorage(backend);
 await a.change(s=>placeThemeFurniture(s,'cafe',p('cafe-counter')));await b.change(s=>purchaseAndPlace(s,'poster','w0'));assert.equal(a.read().wallet,5400);assert.equal(a.read().themeRooms.cafe.inventory['cafe-counter'],1);
 const expanded=b.read();assert.equal(expanded.level,3);
 const purchase=await a.change(s=>buyExpansion(s));assert.equal(purchase.ok,false);
 assert.deepEqual(b.read(),expanded);assert.equal(b.read().wallet,5400);assert.equal(b.read().placements.w0,'poster');assert.equal(db.get('katakana-factory-theme-trial-v1-cafe'),'untouched');
 const invalid={...b.read(),schemaVersion:99};db.set(STAFFROOM_STORAGE_KEY,JSON.stringify(invalid));const c=new StaffRoomStorage(backend);c.read();assert(c.warning);await c.change(s=>({ok:true,room:s}));assert.equal(JSON.parse(db.get(STAFFROOM_STORAGE_KEY)).schemaVersion,99);
});
test('persistent geometry and visual manifest agree for every legal tile and orientation; all 18 prices positive',()=>{
 let count=0;
 for(const [id,t] of Object.entries(THEMES)){const manifest=JSON.parse(fs.readFileSync(new URL('../rooms/assets/'+id+'/manifest.json',import.meta.url))),m=makeModel(manifest);assert.deepEqual(Object.keys(t.items),Object.keys(m.ITEMS));assert.deepEqual(t.blocked,manifest.blocked??[]);
 for(const [type,item] of Object.entries(t.items)){assert(item.price>0);assert.equal(item.w,m.ITEMS[type].w);assert.equal(item.h,m.ITEMS[type].h);
 for(let u=0;u<8;u++)for(let v=0;v<8;v++)for(let rot=0;rot<4;rot++){const x=p(type,'k',rot,u,v),a=validThemeLayout(id,[x]);assert.equal(a,m.validate(x,[]));if(a)count++;}}
 assert(validThemeLayout(id,m.example()));}
 assert.equal(count,3844);assert.equal(Object.values(THEMES).flatMap(t=>Object.values(t.items)).length,18);
});

test('all old levels upgrade for free after original schema validation, without a write on read',async()=>{
 for(const schemaVersion of [1,2])for(const level of [1,2,3]){
  const original={...funded(210,19000),schemaVersion,level,
   placements:{w0:'poster','r1-1':'rug','f1-1':'chair'},rotations:{'f1-1':2,'r1-1':1},
   inventory:{poster:1,rug:1,chair:2,'season-2027-01-kadomatsu':1},receipts:{a:200}};
  if(schemaVersion===1){delete original.lifetimeEarned;delete original.themeRooms}
  else original.themeRooms.cafe={inventory:{'cafe-counter':1},placements:[p('cafe-counter')]};
  const expected={...normalizeRoom(original),level:3};
  if(schemaVersion===1)assert.equal(expected.lifetimeEarned,210+200+600+700+650+[0,1600,4600][level-1]);
  let raw=JSON.stringify(original),writes=0;
  const store=new StaffRoomStorage(()=>({getItem:()=>raw,setItem:(_,s)=>{writes++;raw=s}}));
  assert.deepEqual(store.read(),expected);assert.equal(writes,0);
  assert.equal((await store.change(buyExpansion)).ok,false);assert.equal(writes,0);
  assert((await store.change(s=>purchaseAndPlace(s,'chair','f5-5'))).ok);
  expected.placements['f5-5']='chair';expected.rotations['f5-5']=0;
  assert.equal(writes,1);assert.deepEqual(JSON.parse(raw),expected);
  assert.deepEqual(store.read(),expected);
 }
});
test('free upgrade does not count unpurchased levels as income or validate out-of-range old slots',()=>{
 let raw=JSON.stringify({schemaVersion:1,level:1,placements:{},wallet:2499});
 const store=new StaffRoomStorage(()=>({getItem:()=>raw,setItem:()=>assert.fail()}));
 const room=store.read();assert.equal(room.lifetimeEarned,2499);assert(!unlockedTheme(room,'cafe'));
 raw=JSON.stringify({...room,level:1,placements:{'f5-5':'chair'}});
 store.read();assert(store.warning);
});
