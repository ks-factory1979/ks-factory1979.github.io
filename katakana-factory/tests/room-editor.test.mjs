import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { defaultRoom, StaffRoomStorage, creditRun, purchaseAndPlace, STAFFROOM_STORAGE_KEY } from '../src/staffroom/StaffRoomState.js';
import { RoomEditor, editRoom } from '../src/staffroom/RoomEditor.js';
import { THEMES, unlockedTheme } from '../src/staffroom/ThemeRoomCatalog.js';
import { makeModel } from '../rooms/model.mjs';

function setup(wallet=25000,id='home'){
  const data={...defaultRoom(),wallet,lifetimeEarned:25000};
  const backend={raw:JSON.stringify(data),getItem(k){assert.equal(k,STAFFROOM_STORAGE_KEY);return this.raw},
    setItem(k,v){assert.equal(k,STAFFROOM_STORAGE_KEY);this.raw=v}};
  const storage=new StaffRoomStorage(()=>backend);
  const model=id==='home'?null:makeModel(JSON.parse(readFileSync(new URL('../rooms/assets/'+id+'/manifest.json',import.meta.url))));
  return {storage,backend,e:new RoomEditor(storage,id,model)};
}
for(const id of ['home',...Object.keys(THEMES)]){
  const type=id==='home'?'chair':Object.keys(THEMES[id].items).find(key=>THEMES[id].items[key].w===1&&THEMES[id].items[key].h===1);
  const price=id==='home'?350:THEMES[id].items[type].price;
  test(id+' — insufficient funds clear draft, no charge on selection and only one commit',async()=>{
    for(const wallet of [0,price-1,price,25000]){
      const {e,storage}=setup(wallet,id);
      assert.equal(e.choose(type),wallet>=price);assert.equal(storage.read().wallet,wallet);
      if(wallet<price){assert.equal(e.selection,null);continue}
      if(wallet===price){
        assert(!e.choose(id==='home'?'sofa':Object.keys(THEMES[id].items)[0]));
        assert.equal(e.target,null);assert.equal(e.selection,null);e.choose(type);
      }
      e.selection.rot=3;e.findPositions();
      const [a,b]=await Promise.all([e.commit('place'),e.commit('place')]);
      assert(a.ok);assert(!b);assert.equal(e.objects()[0].rot,3);
      assert.equal(storage.read().wallet,wallet-price);
      assert.equal(storage.read().lifetimeEarned,25000);
      assert((await e.commit('undo')).ok);assert.equal(e.objects().length,0);
      assert.equal(e.stock(type),1);assert(e.choose(type));assert(e.selection.free);
      assert.equal((await e.commit('place')).spent,0);
      assert((await e.commit('clear')).ok);assert.equal(e.stock(type),1);
      assert((await e.commit('undo')).ok);assert.equal(e.objects().length,1);
      assert.equal(storage.read().wallet,wallet-price);
    }
  });
  test(id+' — 50 layout undos retain inventory, payment and other rooms',async()=>{
    const {e,storage}=setup(25000,id);
    e.choose(type);await e.commit('place');
    for(let n=0;n<51;n++){
      const p=e.objects()[0];
      e.choose(type,p);
      assert((await e.commit('rotate',{...p,rot:(p.rot+1)%4})).ok);
    }
    assert.equal(e.history.length,50);
    await storage.change(s=>({ok:true,room:{...s,wallet:s.wallet+200,lifetimeEarned:25200,receipts:{paid:200}}}));
    for(let n=0;n<50;n++)assert((await e.commit('undo')).ok);
    assert.equal(e.objects()[0].rot,1);assert.equal(e.state.wallet,25200-price);
    assert.equal(e.state.receipts.paid,200);assert.equal(e.state.lifetimeEarned,25200);
    assert(unlockedTheme(e.state,'astro'));
  });
  test(id+' — stale free quote cannot become a purchase, stale undo cannot undo another tab',async()=>{
    const {e,storage}=setup(25000,id);
    e.choose(type);await e.commit('place');await e.commit('clear');e.choose(type);
    const other=new RoomEditor(storage,id,e.model);
    other.choose(type);await other.commit('place');
    assert.equal((await e.commit('place')).ok,false);
    assert.equal(e.history.length,0);assert.equal(storage.read().wallet,25000-price);
    const active=new RoomEditor(storage,id,e.model);
    await active.commit('clear');
    assert.equal((await other.commit('undo')).ok,false);assert.equal(storage.read().wallet,25000-price);
  });
}
test('monthly deadline checked on commit, stored item remains free in February',()=>{
  const {e}=setup(650),id='season-2027-01-kadomatsu';
  e.choose(id);
  const after=new Date('2027-01-31T15:00:00Z');
  assert(!editRoom(e.state,'home',e.state,'place',e.selection,e.target,null,after).ok);
  const paid=editRoom(e.state,'home',e.state,'place',e.selection,e.target,null,new Date(+after-1));
  assert(paid.ok);assert.equal(paid.room.wallet,0);
  const r=purchaseAndPlace({...paid.room,placements:{},rotations:{}},id,e.target.slot,after,1);
  assert(r.ok);assert.equal(r.room.inventory[id],1);assert.equal(r.room.wallet,0);
});
test('corrupt data, unknown version, stale wallet, quota failure never install a purchase',async()=>{
  const {backend,storage,e}=setup(500);
  e.choose('chair');backend.setItem=()=>{throw Error('quota')};
  const failed=await e.commit('place');assert(!failed.ok&&failed.warning);
  assert.equal(e.state.wallet,500);assert.equal(e.selection,null);assert.equal(e.objects().length,0);
  let called=false;
  for(const raw of ['{','',JSON.stringify({...defaultRoom(),schemaVersion:3}),JSON.stringify({...defaultRoom(),placements:{bad:'chair'}})]){
    backend.raw=raw;assert(!(await storage.change(s=>{called=true;return purchaseAndPlace(s,'chair','f1-1')})).ok);
    assert.equal(backend.raw,raw);assert.equal(called,false);
  }
  const fresh={...e.state,wallet:349};e.choose('chair');
  assert(!editRoom(fresh,'home',e.state,'place',e.selection,e.target).ok);
});
test('legacy rug, wallet, storage and theme furniture survive alternating commits',async()=>{
  const {backend,storage}=setup();
  backend.raw=JSON.stringify({schemaVersion:1,level:3,placements:{'f2-2':'rug'},rotations:{'f2-2':2},inventory:{chair:4,rug:1},wallet:26000,receipts:{legacy:210}});
  const a=new RoomEditor(storage,'home'),b=new RoomEditor(storage,'astro',setup(0,'astro').e.model);
  a.choose('chair');assert((await a.commit('place')).ok);
  b.choose('astro-orrery');assert((await b.commit('place')).ok);
  assert((await a.commit('undo')).ok);
  const next=storage.read();assert.equal(next.rotations['r2-2'],2);assert.equal(next.placements['r2-2'],'rug');
  assert.equal(next.themeRooms.astro.placements.length,1);assert.equal(next.wallet,24200);
  assert.equal(next.inventory.chair,4);assert.equal(next.receipts.legacy,210);
});
test('all three exact threshold edges and duplicate payday notifications',()=>{
  for(const [id,t] of Object.entries(THEMES)){
    const state={...defaultRoom(),lifetimeEarned:t.unlockAt-1};
    assert(!unlockedTheme(state,id));assert(unlockedTheme({...state,lifetimeEarned:t.unlockAt},id));
    const session={runId:'run',mode:'normal',seed:null,config:{durationMs:60000},realElapsed:60000,recordEligible:true,attempted:true,ended:true,score:{summary:()=>({money:0})}};
    const paid=creditRun({...state,lifetimeEarned:t.unlockAt-200},session);
    assert.deepEqual(paid.unlocked,[id]);assert.equal(paid.room.lifetimeEarned,t.unlockAt);
    const twice=creditRun(paid.room,session);assert.equal(twice.unlocked,undefined);assert.deepEqual(twice.room,paid.room);
  }
});
