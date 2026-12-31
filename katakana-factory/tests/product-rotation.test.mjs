import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { GameSession, createPublicSession } from '../src/game/GameSession.js?v=1.3.1';
import { ProductRotation, PRODUCT_ROTATION_KEY } from '../src/game/ProductRotation.js?v=1.3.1';
import { beginPlay, DevSettings } from '../src/game/DevSettings.js?v=1.3.1';
import { TutorialSession } from '../src/game/TutorialSession.js?v=1.3.1';
import { CONFIG } from '../src/config.js';
import { seededRandom } from '../src/game/SeededRandom.js';
import { validateSchedule } from '../src/game/ScheduleValidator.js';

const products = JSON.parse(readFileSync(new URL('../data/products240.json', import.meta.url))).products;
const productIds = new Set(products.map(p=>p.id));
function backend() {
  const m = new Map();
  return { getItem: k => m.get(k) ?? null, setItem: (k,v) => m.set(k,v), m };
}
function appWith(b) { return { products, productRotation: new ProductRotation(products, () => b) }; }
const ordersOf = s => s.orders.orders.flatMap(o => o.laneOrders ? o.laneOrders.map(t=>t.productId) : [o.productId]);

function checkShift(s, mode) {
  const allOrders = ordersOf(s);
  assert.equal(allOrders.length, mode==='normal'?10:20);
  assert.equal(new Set(allOrders).size, allOrders.length);
  assert.equal(s.items.length, 58);
  assert.equal(s.items.filter(i=>i.isTarget).length, 30);
  assert.equal(s.recordEligible,true);
  assert.equal(validateSchedule(CONFIG, products, s.exportSchedule()).valid, true);
  const ordinary = [];
  for (const o of s.orders.orders) {
    const goods=s.items.filter(i=>i.orderIndex===o.index);
    assert.equal(goods.filter(i=>i.isTarget).length,3);
    if (mode==='advanced') {
      for(const lane of [0,1]) assert.ok(goods.some(i=>i.lane===lane&&i.isTarget));
      assert.equal(goods.filter(i=>!i.isTarget&&i.productId===o.laneOrders[1-i.lane].productId).length,1);
    }
    ordinary.push(...goods.filter(i=>!i.isTarget&&!(o.laneOrders && i.productId===o.laneOrders[1-i.lane].productId)));
  }
  assert.equal(new Set(ordinary.map(i=>i.productId)).size, ordinary.length);
  ordinary.forEach(i=>assert.ok(!allOrders.includes(i.productId)));
  const baseline = new GameSession(products, CONFIG, seededRandom('original'),{gameMode:mode});
  assert.deepEqual(s.items.map(i=>i.gateTime), baseline.items.map(i=>i.gateTime));
}
for (const mode of ['normal','advanced']) {
  test(mode + ' traverses all 240 order words before any repeats, across reloads', () => {
    const store = backend(), seen=[];
    for(let i=0;i<(mode==='normal'?24:12);i++) {
      const s=createPublicSession(appWith(store),mode,seededRandom('run'+i));
      checkShift(s,mode);
      seen.push(...ordersOf(s));
    }
    assert.equal(seen.length,240);
    assert.equal(new Set(seen).size,240);
    assert.deepEqual(new Set(seen),productIds);
    const next=createPublicSession(appWith(store),mode,seededRandom('new'));
    checkShift(next,mode);
    const previous=seen.slice(-ordersOf(next).length);
    assert.ok(ordersOf(next).every(id=>!previous.includes(id)));
  });
}
test('mixed modes share one deck and cross-cycle shifts remain unique',()=>{
  const store=backend(), first=[], random=seededRandom('mix');
  for(let i=0;i<80;i++) {
    const mode=i%3===0?'advanced':'normal';
    const s=createPublicSession(appWith(store),mode,random);
    checkShift(s,mode);first.push(...ordersOf(s));
  }
  for(let i=0;i+240<=first.length;i+=240) assert.equal(new Set(first.slice(i,i+240)).size,240);
});
test('240-word rotation improves full catalog exposure, not only target choices',()=>{
  const store=backend(), seen=new Set(), counts=[];
  for(let i=0;i<24;i++) {
    const s=createPublicSession(appWith(store),'normal',seededRandom('exposure'+i));
    s.items.forEach(x=>seen.add(x.productId)); counts.push(seen.size);
  }
  assert.equal(seen.size,240);
  assert.ok(counts[11]>200);
});
test('production beginPlay creates a rotated public session on title and replay',()=>{
  const b=backend(), app={...appWith(b),debug:false,storage:{canAccessAdvanced:()=>true},audio:{unlock(){}}};
  const seen=[];
  for(const mode of ['normal','normal','advanced']) {
    const scene={scene:{start(name,opts){assert.equal(name,'Game');seen.push(opts.session);}}};
    beginPlay(app,scene,{gameMode:mode});
  }
  assert.equal(seen.length,3);
  assert.equal(new Set(seen.flatMap(ordersOf)).size,40);
  checkShift(seen[2],'advanced');
});
test('tutorial and seeded development preserve their original schedules without touching the rotation key',()=>{
  const store=backend(), app=appWith(store);
  createPublicSession(app,'normal',seededRandom('public'));
  const saved=store.getItem(PRODUCT_ROTATION_KEY);
  const dev=new DevSettings(products,'hello');
  const a=dev.createSession({gameMode:'normal'}), b=dev.createSession({replay:true,gameMode:'normal'});
  assert.deepEqual(a.exportSchedule(),b.exportSchedule());
  assert.equal(a.recordEligible,false);
  const tutorial=new TutorialSession(products);
  assert.equal(tutorial.recordEligible,false);
  assert.equal(store.getItem(PRODUCT_ROTATION_KEY),saved);
});
test('unavailable storage still varies in-session and in-memory shifts',()=>{
  const storage={getItem(){throw new Error('blocked')},setItem(){throw new Error('blocked')}};
  const app=appWith(storage), seen=[];
  for(let i=0;i<24;i++) seen.push(...ordersOf(createPublicSession(app,'normal',seededRandom('a'+i))));
  assert.equal(new Set(seen).size,240);
});
test('corrupt or stale data is sanitized without touching the player records or furniture',()=>{
  const b=backend();
  b.setItem('katakana-factory-staffroom-public-v1','{"wallet":8200,"level":2}');
  b.setItem('katakana-factory-public-record-v1','{"best":600,"advancedUnlocked":true}');
  const before=[...b.m];
  b.setItem(PRODUCT_ROTATION_KEY,JSON.stringify({order:['bad',products[0].id,products[0].id],distractor:null}));
  const s=createPublicSession(appWith(b),'normal',seededRandom('corrupt'));
  checkShift(s,'normal');
  assert.equal(ordersOf(s)[0],products[0].id);
  assert.deepEqual([...b.m].filter(([k])=>k!==PRODUCT_ROTATION_KEY),before);
});
test('100 deterministic shifts retain ordinary distractor uniqueness and 3 correct per order',()=>{
  const b=backend(), random=seededRandom('stress');
  for(let i=0;i<100;i++) checkShift(createPublicSession(appWith(b),i%2?'advanced':'normal',random),i%2?'advanced':'normal');
});
