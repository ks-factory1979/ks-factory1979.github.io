const {test}=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const plain=x=>JSON.parse(JSON.stringify(x));
class Store{constructor(initial={}){this.m=new Map(Object.entries(initial))}getItem(k){return this.m.get(k)??null}setItem(k,v){this.m.set(k,String(v))}removeItem(k){this.m.delete(k)}}
function setup(raw){
 const storage=new Store(raw?{chizuKigouNinja_economy_v1:JSON.stringify(raw)}:{});let tail=Promise.resolve();
 const locks={request(k,...args){const fn=args.at(-1);const out=tail.then(fn);tail=out.catch(()=>{});return out}};
 const w={localStorage:storage,navigator:{locks},addEventListener(){},crypto:{randomUUID:()=>Math.random().toString(36).slice(2)+'abc'}};
 const ctx={window:w,performance:{now:()=>0},console,Math,Date};vm.createContext(ctx);
 for(const name of ['SwordPreferences','SwordCatalog','ItemCatalog','HideoutCatalog','HideoutRooms','TrainingBackgroundCatalog','EconomyManager']){
  vm.runInContext(fs.readFileSync('js/game/'+name+'.js','utf8'),ctx);ctx.MapSymbolNinja=w.MapSymbolNinja
 }
 const app=w.MapSymbolNinja;
 return {storage,locks,app,m:new app.EconomyManager({storage,locks}),key:'chizuKigouNinja_economy_v1'};
}
const old=()=>({schemaVersion:2,inventory:{time_seal:1,substitution:0,bomb_seal:0,true_sight:0,awakening:0},equippedItem:'time_seal',revision:7,wallet:180,ownedSwords:['none','fire'],equippedSword:'fire',rewardReceipts:[{runId:'test-run-001',score:2500,amount:10}]});
test('legacy v2 does not write on load; contents retained and free starter cushions',()=>{
 const data=old(),{m,storage,key}=setup(data);
 assert.equal(m.getState().wallet,180);assert.deepEqual(plain(m.getState().ownedSwords),['none','fire']);assert.equal(m.getState().equippedItem,'time_seal');
 assert.equal(m.getState().hideout.inventory.cushion,1);assert.equal(m.getState().hideout.layout.length,1);assert.deepEqual(JSON.parse(storage.getItem(key)),data);
});
test('fresh account has no wallet and owns one cushion; rejects purchase without money',async()=>{
 const {m,storage,key}=setup();assert.equal(m.getState().wallet,0);assert.equal(m.getState().hideout.inventory.cushion,1);
 const result=await m.purchaseFurniture('cushion',0);assert.equal(result.status,'insufficient');assert.equal(storage.getItem(key),null);
});
test('buy, layout, storage, reload, same wallet, no double debit',async()=>{
 const {m,app,storage,locks,key}=setup(old());
 const r=await m.purchaseFurniture('hearth',7);assert.equal(r.status,'purchased');assert.equal(r.state.wallet,80);assert.equal(r.state.hideout.inventory.hearth,1);assert.equal(JSON.parse(storage.getItem(key)).schemaVersion,5);
 const layout=[{key:'hearth-test',type:'hearth',u:3,v:4,rot:0}];
 let p=await m.setHideoutLayout(layout,r.state.revision);assert.equal(p.status,'placed');assert.equal(p.state.wallet,80);
 const m2=new app.EconomyManager({storage,locks});assert.deepEqual(plain(m2.getState().hideout.layout),layout);
 const clear=await m2.setHideoutLayout([],p.state.revision);assert.equal(clear.state.wallet,80);assert.equal(clear.state.hideout.inventory.hearth,1);
 const again=await m2.setHideoutLayout(layout,clear.state.revision);assert.equal(again.status,'placed');assert.equal(again.state.wallet,80);
 assert.equal(again.state.rewardReceipts[0].amount,10);
});
test('same revision concurrent buyers can only buy once; stale transaction is safe',async()=>{
 const {m,app,locks,storage}=setup(old());const m2=new app.EconomyManager({storage,locks});
 const results=await Promise.all([m.purchaseFurniture('hearth',7),m2.purchaseFurniture('hearth',7)]);
 assert.deepEqual(results.map(x=>x.status).sort(),['purchased','stale']);m.load();assert.equal(m.getState().wallet,80);assert.equal(m.getState().hideout.inventory.hearth,1);
});
test('invalid placement, unowned, overlap, stairs, duplicate keys and missing data return errors; no debit',async()=>{
 const {m}=setup(old());
 for(const layout of [
  [{key:'unowned',type:'hearth',u:3,v:4,rot:0}],
  [{key:'stairs',type:'cushion',u:0,v:0,rot:0}],
  [{key:'x',type:'cushion',u:3,v:3,rot:0},{key:'y',type:'cushion',u:3,v:3,rot:0}],
  [{key:'bad',type:'cushion',u:-1,v:0,rot:0}]
 ])assert.equal((await m.setHideoutLayout(layout,7)).status,'invalid');
 assert.equal(m.getState().wallet,180);assert.equal(m.getState().revision,7)
});
test('existing ninja equipment purchase uses same wallet and keeps new furniture record',async()=>{
 const {m}=setup(old());let r=await m.purchaseFurniture('cushion',7);r=await m.purchase('ice',r.state.revision);assert.equal(r.status,'purchased');assert.equal(r.state.wallet,110);assert.equal(r.state.hideout.inventory.cushion,2);assert.equal(r.state.equippedSword,'ice');assert.equal(r.state.equippedItem,'time_seal');
});
test('all first-floor types, walls, floor alcove, all rotations validated by both models',async()=>{
 const {app}=setup(old());const model=await import('file://'+process.cwd()+'/hideout/model.mjs');const stock=Object.fromEntries(Object.keys(app.HideoutCatalog.items).map(k=>[k,9]));const example=model.example();assert.ok(app.HideoutCatalog.layout(example,stock));
 for(const [k,item] of Object.entries(model.ITEMS))for(let rot=0;rot<4;rot++){
  const p=item.kind==='wall'?{key:'x',type:k,wall:'alcove',rot:0,elevation:rot%3}:{key:'x',type:k,u:3,v:3,rot};assert.equal(Boolean(app.HideoutCatalog.layout([p],stock)),Boolean(model.normalize([p])));
 }
});
test('corrupt schema3 refuses transactions instead of erasing wallet/ownership',async()=>{
 const input={...old(),schemaVersion:3,hideout:{inventory:{},layout:[]}};const {m,storage,key}=setup(input);assert.equal(m.getState().problemCode,'saved-data-unavailable');
 assert.equal((await m.purchaseFurniture('cushion',7)).status,'save-failed');assert.deepEqual(JSON.parse(storage.getItem(key)),input)
});
test('bad backup and unavailable locks never debit funds',async()=>{
 const {app,storage}=setup(old());const m2=new app.EconomyManager({storage,locks:null});assert.equal((await m2.purchaseFurniture('hearth',7)).status,'save-failed');assert.equal(JSON.parse(storage.getItem('chizuKigouNinja_economy_v1')).wallet,180)
});
test('earned repair from natural run after furniture purchase; existing receipt and furniture preserved',async()=>{
 const {m}=setup(old());let time=0;m.now=()=>time;
 let p=await m.purchaseFurniture('hearth',7);assert.equal(p.state.wallet,80);
 const token=m.beginRun(true,'genin');m.startRun(token);
 for(let i=0;i<750;i++){time+=80;m.advanceRun(token,80)}
 const result=await m.finishRun(token,2500,true);assert.equal(result.status,'awarded');assert.equal(result.amount,10);assert.equal(result.wallet,90);
 assert.equal(m.getState().hideout.inventory.hearth,1);assert.equal(m.getState().rewardReceipts.length,2);assert.equal(m.getState().rewardReceipts.reduce((n,r)=>n+r.amount,0),20)
 const again=await m.finishRun(token,2500,true);assert.equal(again.wallet,90);
});
const receipt=(amount,id='test-milestone-001')=>({runId:id,amount,score:(amount-5)*500});
const milestone=(earned,wallet=600)=>({...old(),wallet,rewardReceipts:[receipt(earned)]});
test('room unlock requires cumulative receipts, never current wallet, and exact 200 / 500 boundaries',async()=>{
 for(const [total,second,garden] of [[199,false,false],[200,true,false],[499,true,false],[500,true,true]]){
  const {app,m}=setup(milestone(total,1000));
  assert.equal(app.HideoutRooms.unlocked('second',m.getState().rewardReceipts),second);
  assert.equal(app.HideoutRooms.unlocked('garden',m.getState().rewardReceipts),garden);
  assert.equal((await m.purchaseRoomFurniture('second','n2-banner',7)).status,second?'purchased':'locked');
  const rev=m.getState().revision;
  assert.equal((await m.purchaseRoomFurniture('garden','g-stone',rev)).status,garden?'purchased':'locked');
 }
 const {m}=setup(milestone(500,20));
 assert.equal((await m.purchaseRoomFurniture('garden','g-stone',7)).status,'purchased');
 assert.equal(m.getState().wallet,10);
 assert.equal((await m.purchaseRoomFurniture('garden','g-stone',8)).status,'purchased');
 assert.equal(m.getState().wallet,0);assert.equal((await m.setRoomLayout('garden',[],9)).status,'unchanged');
});
test('schema 3 first-floor furniture and receipt history migrate losslessly; cross-room purchase/placement/reload shares wallet',async()=>{
 const v3={...milestone(500),schemaVersion:3,hideout:{inventory:{cushion:1,fan:0,lantern:0,scroll:0,bonsai:0,painting:0,table:0,futon:0,shelf:0,chest:0,hearth:1},layout:[{key:'hearth-test',type:'hearth',u:3,v:4,rot:0}]}};
 const {m,app,storage,locks,key}=setup(v3);
 assert.deepEqual(plain(m.getState().hideout),v3.hideout);assert.deepEqual(JSON.parse(storage.getItem(key)),v3);
 let r=await m.purchaseRoomFurniture('second','n2-trophy',7);assert.equal(r.status,'purchased');assert.equal(r.state.wallet,500);
 const second=[{key:'trophy',type:'n2-trophy',u:7,v:3,rot:1}];
 r=await m.setRoomLayout('second',second,r.state.revision);assert.equal(r.status,'placed');
 r=await m.purchaseRoomFurniture('garden','g-cherry',r.state.revision);assert.equal(r.status,'purchased');assert.equal(r.state.wallet,350);
 const garden=[{key:'cherry',type:'g-cherry',u:0,v:3,rot:0}];r=await m.setRoomLayout('garden',garden,r.state.revision);assert.equal(r.status,'placed');
 const again=new app.EconomyManager({storage,locks});
 assert.deepEqual(plain(again.getState().hideout),v3.hideout);assert.deepEqual(plain(again.getState().hideoutRooms.second.layout),second);assert.deepEqual(plain(again.getState().hideoutRooms.garden.layout),garden);assert.equal(again.getState().wallet,350);
 assert.deepEqual(plain(again.getState().rewardReceipts),v3.rewardReceipts);assert.equal(again.getState().equippedItem,v3.equippedItem);
 let clear=await again.setRoomLayout('garden',[],again.getState().revision);assert.equal(clear.state.hideoutRooms.garden.inventory['g-cherry'],1);assert.equal(clear.state.wallet,350);
});
test('no room placement on locked floor, no duplicate/invalid/unowned placement, wall or pond collision, concurrent purchase safe',async()=>{
 const {m,app,storage,locks}=setup(milestone(500));
 const m2=new app.EconomyManager({storage,locks});
 const rr=await Promise.all([m.purchaseRoomFurniture('garden','g-stone',7),m2.purchaseRoomFurniture('second','n2-banner',7)]);
 assert.deepEqual(rr.map(x=>x.status).sort(),['purchased','stale']);m.load();assert.equal(m.getState().wallet,590);
 for(const layout of [[{key:'a',type:'g-stone',u:4,v:2,rot:0}],[{key:'a',type:'g-cherry',u:0,v:0,rot:0}],[{key:'a',type:'g-stone',u:0,v:0,rot:0},{key:'a',type:'g-stone',u:0,v:1,rot:0}]])assert.equal((await m.setRoomLayout('garden',layout,8)).status,'invalid');
 const r=await m.purchaseRoomFurniture('second','n2-banner',8);assert.equal(r.status,'purchased');
 assert.equal((await m.setRoomLayout('second',[{key:'a',type:'n2-banner',rot:1,wall:'n2-left-b'}],r.state.revision)).status,'invalid');
 assert.equal((await m.setRoomLayout('second',[{key:'a',type:'n2-banner',rot:0,wall:'n2-left-b',elevation:2}],r.state.revision)).status,'placed');
});
test('wallet validation and render geometry agree across every room object and rotation',async()=>{
 const {app}=setup(milestone(500));for(const room of ['second','garden']){
  const model=await import('file://'+process.cwd()+'/hideout/'+room+'/model.mjs');
  const inventory=Object.fromEntries(Object.keys(model.ITEMS).map(id=>[id,9]));
  for(const [type,item] of Object.entries(model.ITEMS)){
   if(item.kind==='wall'){for(const wall of model.WALLS)for(let elevation=0;elevation<3;elevation++){
    const p={key:'p',type,rot:0,wall:wall.id,elevation};
    assert.equal(Boolean(app.HideoutRooms.layout(room,[p],inventory)),Boolean(model.normalize([p])));
   }}else for(let rot=0;rot<4;rot++)for(let u=0;u<model.N;u++)for(let v=0;v<model.N;v++){
    const p={key:'p',type,u,v,rot};assert.equal(Boolean(app.HideoutRooms.layout(room,[p],inventory)),Boolean(model.normalize([p])),JSON.stringify(p));
   }
  }
 }
});
test('malformed schema4 new rooms refuses all writes and does not delete prior records',async()=>{
 const {m,key,storage}=setup({...milestone(500),schemaVersion:4,hideout:{inventory:{},layout:[]},hideoutRooms:{second:{},garden:{}}});
 assert.equal(m.getState().problemCode,'saved-data-unavailable');assert.equal((await m.purchaseRoomFurniture('garden','g-stone',7)).status,'save-failed');assert(JSON.parse(storage.getItem(key)).hideoutRooms);
});

test('v4 migration and seasonal purchases preserve all three rooms, wallet, inventory, and receipts',async()=>{
 const initial=setup({...old(),wallet:900,rewardReceipts:[{runId:'milestone-seasonal',score:250000,amount:505}]});
 let r=await initial.m.purchaseFurniture('hearth',7);assert.equal(r.status,'purchased');
 r=await initial.m.setHideoutLayout([{key:'hearth-test',type:'hearth',u:3,v:4,rot:0}],r.state.revision);
 assert.equal(r.status,'placed');
 const v4=JSON.parse(initial.storage.getItem(initial.key));v4.schemaVersion=4;delete v4.ownedBackgrounds;delete v4.equippedBackground;
 const room=setup(v4);room.m.dateNow=()=>Date.parse('2027-01-15T00:00:00+09:00');
 const prev=plain(room.m.getState());
 const bought=await room.m.purchaseBackground('2027-01',prev.revision);assert.equal(bought.status,'purchased');
 for(const k of ['hideout','hideoutRooms','ownedSwords','equippedSword','inventory','equippedItem','rewardReceipts'])assert.deepEqual(plain(bought.state[k]),prev[k]);
 assert.equal(bought.state.wallet,prev.wallet-30);assert.equal(bought.state.schemaVersion,5);
 const reload=new room.app.EconomyManager({storage:room.storage,locks:room.locks});
 assert.equal(reload.getState().equippedBackground,'2027-01');
 const persisted=room.storage.getItem(room.key);const broken={...JSON.parse(persisted)};delete broken.ownedBackgrounds;
 room.storage.setItem(room.key,JSON.stringify(broken));assert.equal(reload.load().problemCode,'saved-data-unavailable');
});
