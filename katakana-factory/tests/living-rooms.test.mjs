import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {RoomEditor} from '../src/staffroom/RoomEditor.js';
import {defaultRoom,StaffRoomStorage,FURNITURE} from '../src/staffroom/StaffRoomState.js';
import {THEMES} from '../src/staffroom/ThemeRoomCatalog.js';
import {makeModel} from '../rooms/model.mjs';
import {Visitors} from '../src/staffroom/RoomAmbience.js';
import {Reactions,spot} from '../src/staffroom/FurnitureReactions.js';

for(const id of ['home',...Object.keys(THEMES)]){
  test(id+' / viewing is read-only and keeps undo, drafts and receipts safe',async()=>{
    let raw=JSON.stringify({...defaultRoom(),wallet:18000,lifetimeEarned:18000}),writes=0;
    const storage=new StaffRoomStorage(()=>({getItem:()=>raw,setItem:(_,s)=>{writes++;raw=s}}));
    const model=id==='home'?null:makeModel(JSON.parse(readFileSync(new URL('../rooms/assets/'+id+'/manifest.json',import.meta.url))));
    const e=new RoomEditor(storage,id,model);
    const type=id==='home'?'chair':Object.keys(THEMES[id].items)[0];
    assert(e.choose(type));assert(!e.setViewing(true));
    const pending=e.commit('place');assert(!e.setViewing(true));assert((await pending).ok);
    const saved=raw;
    assert(e.setViewing(true));assert(!e.choose(type));assert(!e.choose(type,e.objects()[0]));
    for(const action of ['expand','repair','place','move','store','clear','rotate','undo'])assert.equal(await e.commit(action),undefined);
    assert.equal(raw,saved);assert.equal(writes,1);assert.equal(e.history.length,1);
    e.setViewing(false);assert((await e.commit('undo')).ok);assert.equal(e.stock(type),1);
    e.showSample(true);assert(e.setViewing(true));assert(e.setViewing(false));
    assert(!e.choose(type));assert.equal(await e.commit('clear'),undefined);
  });
}
test('all furniture points stay inside each source image',()=>{
  const ids=[...FURNITURE.map(x=>x.id),...Object.values(THEMES).flatMap(x=>Object.keys(x.items))];
  for(const type of ids)for(let rot=0;rot<4;rot++){
    const point=spot({type,rot});
    assert.equal(point.length,2);assert(point.every(v=>v>0&&v<1),type);
  }
});
test('repeated taps are bounded by instance and reduced motion is shorter',()=>{
  const r=new Reactions(),p={type:'plant',key:'a'};
  assert(r.tap(p,'full'));assert(!r.tap({...p,key:'b'},'full'));
  r.advance(.2);assert(!r.tap(p,'full'));assert(r.tap({...p,key:'b'},'quiet'));
  assert(r.items.get('b').duration<r.items.get('a').duration);
  for(let i=0;i<1000;i++){r.advance(.17);r.tap({...p,key:i},'full');assert(r.items.size<=3)}
  r.advance(4);assert.equal(r.items.size,0);
  r.tap(p,'off');r.reset();assert.equal(r.items.size,0);
});
test('visitors finish, stay spaced, and never overlap over an hour',()=>{
  for(const [id,names] of Object.entries({home:['courier'],cafe:['moth'],coast:['ship','gull'],astro:['meteor','saucer']})){
    const counts=[];
    for(const quiet of [false,true]){
      const v=new Visitors(id,()=>.5),seen=new Set();let last=null,count=0;
      for(let i=0;i<36000;i++){
        const a=v.advance(.1,quiet);
        if(a&&a!==last){count++;seen.add(a.kind);assert(!last||last.age>=last.duration)}
        last=a;
      }
      assert.deepEqual(seen,new Set(names));counts.push(count);
      v.reset();assert.equal(v.active,null);
    }
    assert(counts[0]>counts[1]);
  }
  const astro=new Visitors('astro',()=>0);
  assert.equal(astro.advance(14.9,false),null);assert.equal(astro.advance(.2,false).kind,'meteor');
  astro.shoot();assert.equal(astro.advance(1,false),null);
});
