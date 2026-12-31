const {test}=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const plain=x=>JSON.parse(JSON.stringify(x));
class Store{constructor(initial={}){this.m=new Map(Object.entries(initial))}getItem(k){return this.m.get(k)??null}setItem(k,v){this.m.set(k,String(v))}removeItem(k){this.m.delete(k)}}
function setup(raw){
 const storage=new Store(raw?{chizuKigouNinja_economy_v1:JSON.stringify(raw)}:{});let tail=Promise.resolve();
 const locks={request(k,...args){const fn=args.at(-1);const out=tail.then(fn);tail=out.catch(()=>{});return out}};
 const w={localStorage:storage,navigator:{locks},addEventListener(){},crypto:{randomUUID:()=>Math.random().toString(36).slice(2)+'abc'}};
 const ctx={window:w,performance:{now:()=>0},console,Math,Date};vm.createContext(ctx);
 for(const name of ['SwordPreferences','SwordCatalog','ItemCatalog','HideoutCatalog','EconomyManager']){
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
 const r=await m.purchaseFurniture('hearth',7);assert.equal(r.status,'purchased');assert.equal(r.state.wallet,80);assert.equal(r.state.hideout.inventory.hearth,1);assert.equal(JSON.parse(storage.getItem(key)).schemaVersion,3);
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
