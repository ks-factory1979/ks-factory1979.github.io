const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), vm = require('node:vm'), path = require('node:path');
const root = path.resolve(__dirname, '..');
const scripts = ['js/config/AssetKeys.js','js/game/SwordPreferences.js','js/game/SwordCatalog.js','js/game/ItemCatalog.js','js/game/HideoutCatalog.js','js/game/HideoutRooms.js','js/game/TrainingBackgroundCatalog.js','js/game/EconomyManager.js'];
function fixture(date = Date.parse('2027-01-15T00:00:00+09:00')) {
 const context={MapSymbolNinja:{}, console, performance:{now:()=>0}, navigator:{}, addEventListener(){}};
 context.window=context;
 vm.createContext(context);
 for(const file of scripts) vm.runInContext(fs.readFileSync(path.join(root,file),'utf8'),context,{filename:file});
 let wall=date;
 const data=new Map();
 const storage={getItem:k=>data.has(k)?data.get(k):null,setItem:(k,v)=>data.set(k,v),removeItem:k=>data.delete(k)};
 let lockQueue=Promise.resolve();
 const locks={request:(key,...args)=>{const fn=args.at(-1);const v=lockQueue.then(fn);lockQueue=v.catch(()=>{});return v;} };
 context.localStorage=storage; context.navigator.locks=locks;
 const app=context.MapSymbolNinja, econ=opts=>new app.EconomyManager({storage,locks,dateNow:()=>wall,...opts});
 const e=econ();
 const legacy={schemaVersion:2,wallet:77,revision:8,ownedSwords:['none','fire'],equippedSword:'fire',rewardReceipts:[{runId:'test-run-123',score:1000,amount:7}],
   inventory:{time_seal:2,substitution:0,bomb_seal:0,true_sight:0,awakening:0},equippedItem:'time_seal'};
 storage.setItem(e.key,JSON.stringify(legacy)); e.load();
 return { app,e,econ,storage,data,legacy,clock:v=>wall=v };
}
const plain=v=>JSON.parse(JSON.stringify(v));
test('12 unique 2027 backgrounds, published assets, JST exact boundaries',()=>{
 const {app}=fixture(), b=app.TrainingBackgrounds;
 assert.equal(b.items.length,13);assert.equal(b.get('2027-01').name,'雪の竹林');assert.equal(b.get('2027-12').name,'雪化粧の忍者の里');
 assert.equal(new Set(b.items.map(i=>i.id)).size,13);
 for(const [time,value] of [
   ['2026-12-31T14:59:59.999Z',false],['2026-12-31T15:00:00.000Z',true],
   ['2027-01-31T14:59:59.999Z',true],['2027-01-31T15:00:00.000Z',false],
   ['2028-01-01T00:00:00+09:00',false]
 ])assert.equal(b.isForSale('2027-01',Date.parse(time)),value,time);
 assert.equal(b.get("2027-01").released,true);
 for(const item of b.items.filter(i=>i.month)){
   const start=Date.parse(item.month+"-01T00:00:00+09:00");
   const end=Date.UTC(Number(item.month.slice(0,4)),Number(item.month.slice(5)),1)-9*3600000;
   assert.equal(b.isForSale(item.id,start-1),false);
   assert.equal(b.isForSale(item.id,start),item.released);
   assert.equal(b.isForSale(item.id,end-1),item.released);
   assert.equal(b.isForSale(item.id,end),false);
   assert.equal(b.current(start)?.id??null,item.released?item.id:null);
   if(item.released){
     const image=fs.readFileSync(path.join(root,item.path));
     assert.equal(image.subarray(0,8).toString("hex"),"89504e470d0a1a0a",item.id);
     assert.ok(image.readUInt32BE(16)>0&&image.readUInt32BE(20)>0);
   }
 }
});
test('Legacy schema 2 and schema 1 migrate additively without touching existing values',()=>{
 const {app,e,storage,legacy}=fixture();
 const state=e.getState();assert.equal(state.schemaVersion,5);for(const k of Object.keys(legacy).filter(k=>k!=='schemaVersion'))assert.deepEqual(plain(state[k]),legacy[k]);
 assert.deepEqual(plain(state.ownedBackgrounds),['dojo']);assert.equal(state.equippedBackground,'dojo');
 assert.equal(storage.getItem(e.key),JSON.stringify(legacy));
 const v1={...legacy,schemaVersion:1};delete v1.inventory;delete v1.equippedItem;
 storage.setItem(e.key,JSON.stringify(v1));const loaded=e.load();
 assert.equal(loaded.wallet,77);assert.equal(loaded.equippedSword,'fire');assert.deepEqual(plain(loaded.inventory),plain(app.ItemCatalog.empty()));
});
test('Purchase, expiry, duplicate purchase, reload and equip retain original inventory and charge once',async()=>{
 const {app,e,econ,clock,legacy}=fixture();
 const bought=await e.purchaseBackground('2027-01',8);
 assert.equal(bought.status,'purchased');assert.equal(bought.state.wallet,47);assert.equal(bought.state.equippedBackground,'2027-01');
 assert.deepEqual(plain(bought.state.inventory),legacy.inventory);assert.deepEqual(plain(bought.state.rewardReceipts),legacy.rewardReceipts);assert.deepEqual(plain(bought.state.ownedSwords),legacy.ownedSwords);
 assert.equal((await e.purchaseBackground('2027-01',9)).status,'owned');assert.equal(e.getState().wallet,47);
 clock(Date.parse('2027-02-01T00:00:00+09:00'));
 const again=econ();assert.equal(again.getState().equippedBackground,'2027-01');
 assert.equal((await again.equipBackground('dojo',9)).status,'equipped');
 assert.equal((await again.equipBackground('2027-01',10)).status,'equipped');
 assert.equal(again.getState().wallet,47);
 const feb=app.TrainingBackgrounds.get("2027-02");
 assert.equal((await again.purchaseBackground(feb.id,11)).status,feb.released?"purchased":"expired");
 const expected=["2027-01"];
 if(feb.released)expected.push(feb.id);
 if(app.TrainingBackgrounds.get("2027-03").released)expected.push("2027-03");
 assert.deepEqual(plain(app.TrainingBackgrounds.availableAssets(again.getState(),Date.parse('2027-03-01')).map(i=>i.id)),expected);
});
test('No-funds, expired, future, unowned, stale, and concurrent purchase never debit',async()=>{
 const {e,econ,clock,storage,legacy}=fixture();
 assert.equal((await e.purchaseBackground('2027-02',8)).status,'expired');
 assert.equal((await e.purchaseBackground('2027-01',7)).status,'stale');
 assert.equal((await e.equipBackground('2027-01',8)).status,'unowned');
 storage.setItem(e.key,JSON.stringify({...legacy,wallet:29}));e.load();
 assert.equal((await e.purchaseBackground('2027-01',8)).status,'insufficient');assert.equal(e.getState().wallet,29);
 storage.setItem(e.key,JSON.stringify(legacy));e.load();
 clock(Date.parse('2027-01-31T15:00:00Z'));assert.equal((await e.purchaseBackground('2027-01',8)).status,'expired');
 clock(Date.parse('2027-01-31T14:59:59.999Z'));
 const b=econ();const r=await Promise.all([e.purchaseBackground('2027-01',8),b.purchaseBackground('2027-01',8)]);
 assert.deepEqual(r.map(x=>x.status).sort(),['purchased','stale']);assert.equal(econ().getState().wallet,47);
});
test('Partial invalid background save refuses writes without destroying prior data',async()=>{
 const {e,storage,legacy}=fixture();
 const malformed=JSON.stringify({...legacy,ownedBackgrounds:['dojo']});
 storage.setItem(e.key,malformed);assert.equal(e.load().problemCode,'saved-data-unavailable');
 assert.equal((await e.purchaseBackground('2027-01',8)).status,'save-failed');assert.equal(storage.getItem(e.key),malformed);
});
test('Monthly notice independent of wallet, per-month persisted, session fallback',()=>{
 const {app,storage,e,legacy}=fixture(), c=app.TrainingBackgrounds;
 assert.equal(c.noticeSeen('2027-01',storage),false);c.markSeen('2027-01',storage);
 assert.equal(c.noticeSeen('2027-01',storage),true);assert.equal(c.noticeSeen('2027-02',storage),false);
 assert.deepEqual(JSON.parse(storage.getItem(c.seenKey)),['2027-01']);
 assert.equal(storage.getItem(e.key),JSON.stringify(legacy));
 c.markSeen('2027-02',null);assert.equal(c.noticeSeen('2027-02',null),true);
});
test('Core reward, item and sword purchase mechanisms retain original amounts',async()=>{
 const {e,app}=fixture();assert.deepEqual(plain(app.EconomyManager.calculateReward(1234)),{completion:5,scoreBonus:2,amount:7,score:1234});
 assert.equal((await e.purchaseItem('time_seal',8)).status,'purchased');assert.equal(e.getState().wallet,27);
 assert.equal(e.getState().inventory.time_seal,3);assert.equal(e.getState().equippedItem,'time_seal');
 assert.equal((await e.equip('none')).status,'equipped');assert.equal(e.getState().equippedSword,'none');
 assert.deepEqual(plain(e.getState().ownedBackgrounds),['dojo']);
});
test('Four pages load the same version of the background catalog before EconomyManager',()=>{
 const pages=['index.html','hideout/index.html','hideout/second/index.html','hideout/garden/index.html'];
 const versions=pages.map(page=>{
   const html=fs.readFileSync(path.join(root,page),'utf8');
   const matches=[...html.matchAll(/src="([^"]*TrainingBackgroundCatalog\.js)(\?[^"]*)?"/g)];
   assert.equal(matches.length,1,page);
   const [tag,src,version]=matches[0];
   assert.equal(path.resolve(root,path.dirname(page),src),path.join(root,'js/game/TrainingBackgroundCatalog.js'));
   assert.ok(html.indexOf(tag)<html.indexOf('EconomyManager.js'),page);
   assert.ok(version,page);return version;
 });
 assert.equal(new Set(versions).size,1);
});
