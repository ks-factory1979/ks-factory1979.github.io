import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import crypto from 'node:crypto';
import {ITEMS,KEY,WALLS,physicalFootprint,floorQuad,validate,example,normalize,wallPosition,wallQuad,N} from '../hideout/second/model.mjs';
import {RIGID_TYPES,GROUND,alignmentPlan,insideQuad} from '../hideout/second/rigidAlignment.mjs';
const close=(a,b,eps=1e-8)=>assert(Math.abs(a-b)<eps,`${a} != ${b}`);
const assets=new URL('../hideout/second/assets/',import.meta.url);
const items=Object.entries(ITEMS).filter(([,i])=>i.kind==='floor');
test('eight independent four-direction sprites, exact source dimensions and positive affine determinant',()=>{
 assert.equal(items.length,8);assert.equal(Object.keys(GROUND).length,32);const all=new Set();
 for(const [type] of items){
  const hashes=[0,1,2,3].map(rot=>{
   const key=type+'-r'+rot,file=fs.readFileSync(new URL(key+'.webp',assets)),m=GROUND[key];
   assert(m.width>0&&m.height>0&&m.front[0]>m.left[0]&&m.right[0]>m.front[0]&&m.sp>0&&m.sn<0);
   return crypto.createHash('sha256').update(file).digest('hex')
  });
  assert.equal(new Set(hashes).size,4);hashes.forEach(x=>all.add(x));
 }
 assert.equal(all.size,32);assert.equal(KEY,'chizu-ninja-hideout-trial-2f-v1');assert.deepEqual(normalize(example()),example());
});
for(const [type,item] of items){
 test(type+' all 4 poses, all permitted cells: measured base stays within existing collision quad and edges match exact local floor',()=>{
  let count=0;
  for(let rot=0;rot<4;rot++)for(let u=0;u<N;u++)for(let v=0;v<N;v++){
   const p={key:'a',type,rot,u,v};if(!validate(p,[]))continue;
   const edge=GROUND[type+'-r'+rot],foot=physicalFootprint(p),outer=floorQuad(p),
     a=alignmentPlan({type,rot,foot,outer,item,srcW:edge.width,srcH:edge.height});
   assert(a.scale>0&&a.scale<=a.oldScale+1e-10&&a.k>0);
   assert(a.texW<512&&a.texH<512);assert(a.baseX>=0&&a.baseX<=1&&a.baseY>=0&&a.baseY<=1);
   assert(a.corners.every(q=>insideQuad(q,outer)));
   close((a.corners[1][0]+a.corners[3][0])/2,foot.center[0]);
   close((a.corners[1][1]+a.corners[3][1])/2,foot.center[1]);
   close(a.k*edge.sp+a.bl,a.tp);close(a.k*edge.sn+a.br,a.tn);
   assert.equal(a.rigid,RIGID_TYPES.includes(type));
   if(a.rigid){
    close(a.bl,a.br);
    // A horizontal/sloped detail spanning the former screen X seam (e.g.
    // any upper/lower stepped shelf edge) is mapped by one affine matrix,
    // hence the left, mid and right points remain collinear.
    for(const slope of [0,.14,edge.sp,edge.sn]){
     const xs=[edge.width*.06,edge.front[0],edge.width*.94],ys=xs.map(x=>32+slope*x);
     const points=xs.map((x,k)=>[x+4,a.k*ys[k]+a.bl*x+a.shift]);
     const M=(points[1][1]-points[0][1])/(points[1][0]-points[0][0]),N=(points[2][1]-points[1][1])/(points[2][0]-points[1][0]);close(M,N);
    }
   }
   count++;
  }
  assert(count>150);
 });
}
test('three wall types, three apertures, all elevation levels remain on their wall plane',()=>{
 let count=0;
 for(const [type,i] of Object.entries(ITEMS).filter(([,i])=>i.kind==='wall'))for(const w of WALLS)for(let e=0;e<3;e++){
  const p={key:'wall',type,wall:w.id,rot:0,elevation:e};assert(validate(p,[]));const m=wallPosition(p),quad=wallQuad(w);
  for(const dx of [-i.w/2,i.w/2])for(const dy of [-i.h/2,i.h/2])assert(insideQuad([m.x+dx,m.y+dy+w.slope*dx],quad,0));
  count++;
 }
 assert.equal(count,27);
});

test('all wall-side poses snap to both back walls without crossing logical cells; no change to saved coordinates',async()=>{
 const {wallGap,WALL_CLEARANCE}=await import('../hideout/second/rigidAlignment.mjs');
 let count=0,minScale=1,corners=0;
 for(const [type,item] of items) for(let rot=0;rot<4;rot++)for(let u=0;u<N;u++)for(let v=0;v<N;v++){
  const p={key:'a',type,rot,u,v};if(!validate(p,[]))continue;
  const wallU=u===0,wallV=v===0;if(!wallU&&!wallV)continue;
  const edge=GROUND[type+'-r'+rot],foot=physicalFootprint(p),outer=floorQuad(p);
  const a=alignmentPlan({type,rot,foot,outer,item,srcW:edge.width,srcH:edge.height,wallU,wallV});
  assert(a.corners.every(q=>insideQuad(q,outer)),JSON.stringify({p,corners:a.corners,outer}));
  for(const [wall,i] of [[wallU,3],[wallV,0]])if(wall){
   close(wallGap(a.corners,outer,i),WALL_CLEARANCE,1e-6);
   const b=a.corners[i],c=a.corners[(i+1)%4],B=outer[i],C=outer[(i+1)%4];
   close((c[1]-b[1])/(c[0]-b[0]),(C[1]-B[1])/(C[0]-B[0]),1e-6);
  }
  minScale=Math.min(minScale,a.scale/a.oldScale);assert(a.scale/a.oldScale>.5);
  corners+=wallU&&wallV?1:0;count++;
 }
 assert.equal(corners,32);assert(count>300);console.log({wallPlacements:count,cornerPlacements:corners,minScale});
});
