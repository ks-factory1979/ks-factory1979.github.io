import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';import {createHash} from 'node:crypto';import {makeModel,N} from '../rooms/model.mjs';
const rooms=['cafe','coast','astro'];
for(const room of rooms){
 const url=new URL('../rooms/assets/'+room+'/',import.meta.url),manifest=JSON.parse(readFileSync(new URL('manifest.json',url))),m=makeModel(manifest);
 test(room+' all six items with four unique source images and valid source contacts',()=>{
  assert.equal(Object.keys(manifest.items).length,6);let seen=new Set();
  for(const [id,d] of Object.entries(manifest.items)){assert.equal(d.rotations.length,4);for(const [rot,r] of d.rotations.entries()){const file=readFileSync(new URL(id+'-r'+rot+'.webp',url)),hash=createHash('sha256').update(file).digest('hex');assert.equal(hash,r.sha256);assert(!seen.has(hash));seen.add(hash);assert(r.w>80&&r.h>80&&r.anchorX>0&&r.anchorX<1&&r.anchorY>.4&&r.anchorY<=1&&r.rootWidth>0&&r.rootWidth<=1)}}assert.equal(seen.size,24);
 });
 test(room+' correct sample and validation, walls, floor, collisions and exact inverse',()=>{
  const sample=m.example();assert.equal(sample.length,6);assert.deepEqual(m.normalize(sample),sample);assert.equal(m.normalize([sample[0],sample[0]]),null);assert.equal(m.normalize([{...sample[0],u:-1}]),null);
  for(let u=0;u<=N;u+=.5)for(let v=0;v<=N;v+=.5){let [a,b]=m.inverse(...m.project(u,v));assert(Math.abs(a-u)<1e-6&&Math.abs(b-v)<1e-6)}
  for(const [u,v] of manifest.blocked||[]){for(const type of Object.keys(m.ITEMS))for(let rot=0;rot<4;rot++)assert(!m.validate({key:'b',type,rot,u,v},[]))}
 });
 test(room+' every legal position keeps footprint inside, no image clipping, wall contact',()=>{
  let count=0,fence=0;
  for(const type of Object.keys(m.ITEMS))for(let rot=0;rot<4;rot++)for(let u=0;u<N;u++)for(let v=0;v<N;v++){
   const p={key:'p',type,rot,u,v};if(!m.validate(p,[]))continue;const a=m.plan(p),q=m.floorQuad(p);assert(m.inside(a.corners,q),JSON.stringify(p));const [w,h,ax,ay]=a.rigid?[a.displayW,a.displayH,a.anchorX,a.anchorY]:[a.sourceW,a.sourceH,a.sourceAnchorX,a.sourceAnchorY];assert(w>0&&h>0);assert(a.base[0]-w*ax>=-.1&&a.base[0]+w*(1-ax)<=900.1&&a.base[1]-h*ay>=-.1&&a.base[1]+h*(1-ay)<=507.1,JSON.stringify(p));if(u===0){assert(Math.abs(m.gap(a.corners,q,3)-.8)<1e-5);fence++}if(v===0){assert(Math.abs(m.gap(a.corners,q,0)-.8)<1e-5);fence++}assert.deepEqual(m.candidate(type,rot,...m.center(p),'p'),p);count++
  }console.log(room,{count,fence})
 });
}
test('all 72 audited orientations use exact measured support vertices, bounded rigid transform and no surrogate footprint',()=>{
 let count=0;for(const room of rooms){const manifest=JSON.parse(readFileSync(new URL('../rooms/assets/'+room+'/manifest.json',import.meta.url))),m=makeModel(manifest);
 for(const [type,d] of Object.entries(manifest.items))for(let rot=0;rot<4;rot++){
  const r=d.rotations[rot];assert(r.contactPoints.length>=3);for(const xy of r.contactPoints){assert(xy.length===2&&xy.every(v=>Number.isFinite(v)&&v>=0&&v<=1))}
  for(let u=0;u<N;u++)for(let v=0;v<N;v++){const p={key:'p',type,rot,u,v};if(!m.validate(p,[]))continue;const plan=m.plan(p);assert(plan.measured);assert(plan.k>=.82-1e-7&&plan.k<=1.22+1e-7);assert(Math.abs(plan.b)<=.22+1e-7);
   r.contactPoints.forEach(([x,y],i)=>{const xx=x*r.w,fw=plan.faceWarp;if(plan.inferRear&&i===3){for(let j=0;j<2;j++)assert(Math.abs(plan.corners[3][j]-plan.corners[0][j]-plan.corners[2][j]+plan.corners[1][j])<1e-7);return}const offset=fw?(xx-fw.pivot)*(xx<fw.pivot?fw.left:fw.right):plan.b*xx;const px=plan.origin[0]+(xx*(plan.xFactor||1)+3)*plan.scale,py=plan.origin[1]+(plan.k*y*r.h+offset+plan.shift)*plan.scale;assert(Math.abs(px-plan.corners[i][0])<1e-7&&Math.abs(py-plan.corners[i][1])<1e-7)})
   assert(Math.abs(plan.depth-Math.max(...plan.corners.map(x=>x[1])))<1e-7);count++
  }
 }}console.log('actual contact poses',count);assert.equal(count,3844)
});
test('previous sample identifiable; custom saved old moon seat can stay using its legacy footprint',()=>{
 for(const room of rooms){const manifest=JSON.parse(readFileSync(new URL('../rooms/assets/'+room+'/manifest.json',import.meta.url)));assert.equal(manifest.legacySample.length,6);}
 const manifest=JSON.parse(readFileSync(new URL('../rooms/assets/astro/manifest.json',import.meta.url))),m=makeModel(manifest);
 const legacy=JSON.parse(JSON.stringify(manifest));Object.assign(legacy.items['astro-sofa'],manifest.legacyDimensions['astro-sofa']);const previous=makeModel(legacy);
 const saved=[{key:'my-sofa',type:'astro-sofa',rot:0,u:6,v:7}];assert(previous.normalize(saved));assert.equal(m.normalize(saved),null);
 assert(previous.normalize(saved).length===1&&m.normalize(m.example()).length===6)
});

test('bread shelf all rotations and legal positions align both faces to their floor axes without scaling vertical height',()=>{
 const m=makeModel(JSON.parse(readFileSync(new URL('../rooms/assets/cafe/manifest.json',import.meta.url))));
 const slope=(a,b)=>(b[1]-a[1])/(b[0]-a[0]);let count=0;let angles=[];
 for(let rot=0;rot<4;rot++)for(let u=0;u<N;u++)for(let v=0;v<N;v++){
 const p={key:'bread',type:'cafe-bread',rot,u,v};if(!m.validate(p,[]))continue;
 const a=m.plan(p),q=m.floorQuad(p),r=m.ITEMS[p.type].rotations[rot],tp=v===0?slope(q[0],q[1]):slope(q[3],q[2]),tn=u===0?slope(q[0],q[3]):slope(q[1],q[2]);
 assert(a.faceWarp);assert.equal(a.k,1);assert(Math.abs((r.sp+a.faceWarp.left)/a.xFactor-tp)<1e-10);assert(Math.abs((r.sn+a.faceWarp.right)/a.xFactor-tn)<1e-10);assert(m.inside(a.corners,q));count++;
 }assert.equal(count,224);console.log('bread rotations and positions',count);
});

test('all 18 furnishings keep visible ink height when rotated at every common legal anchor',()=>{
 let count=0;let groups=0,maxOld=0,maxNew=0;
 for(const room of rooms){
  const manifest=JSON.parse(readFileSync(new URL('../rooms/assets/'+room+'/manifest.json',import.meta.url))),m=makeModel(manifest);
  for(const [type,d] of Object.entries(m.ITEMS)){
   for(const r of d.rotations)assert(r.inkHull.length>=4);
   for(let u=0;u<N;u++)for(let v=0;v<N;v++){
    const valid=Array.from({length:4},(_,rot)=>({key:'r',type,rot,u,v})).filter(x=>m.validate(x,[]));
    if(valid.length<2)continue;
    const plans=valid.map(x=>m.plan(x)),h=plans.map(x=>x.visibleHeight),raw=plans.map(x=>x.unconstrainedHeight);
    const delta=Math.max(...h)-Math.min(...h),before=Math.max(...raw)-Math.min(...raw);
    maxOld=Math.max(maxOld,before);maxNew=Math.max(maxNew,delta);
    assert(delta<.00001,JSON.stringify({room,type,u,v,h}));assert(h.every(x=>x>20));
    assert(Math.abs(Math.min(...raw)-h[0])<.00001,'no unnecessary size reduction');
    count+=valid.length;groups++;
   }
  }
 }
 console.log({groups,count,maxOld,maxNew});
 assert(groups>900);assert(count===3844);
});

test('all 180-degree pairs retain the same visible width with bounded calibration',()=>{
 let pairs=0,max=0,maxCorrection=0,perItem={};
 for(const room of rooms){
  const m=makeModel(JSON.parse(readFileSync(new URL('../rooms/assets/'+room+'/manifest.json',import.meta.url))));
  for(const type of Object.keys(m.ITEMS)){
   let maxItem=0;
   for(let u=0;u<N;u++)for(let v=0;v<N;v++)for(let rot=0;rot<2;rot++){
    const a={key:'r',type,rot,u,v},z={...a,rot:rot+2};
    if(!m.validate(a,[])||!m.validate(z,[]))continue;
    const p=m.plan(a),q=m.plan(z);
    assert(p.xFactor>=.92-1e-9&&p.xFactor<=1.08+1e-9&&q.xFactor>=.92-1e-9&&q.xFactor<=1.08+1e-9);
    maxCorrection=Math.max(maxCorrection,Math.abs(p.xFactor-1),Math.abs(q.xFactor-1));
    const delta=Math.abs(p.visibleWidth-q.visibleWidth)/Math.max(p.visibleWidth,q.visibleWidth);
    max=Math.max(max,delta);maxItem=Math.max(maxItem,delta);pairs++;
   }
   perItem[type]=Number((100*maxItem).toFixed(3));
  }
 }
 console.log('opposite-angle width audit',{pairs,max,maxCorrection,perItem});
 assert.equal(pairs,1922);assert(max<.035,JSON.stringify(perItem));
});
