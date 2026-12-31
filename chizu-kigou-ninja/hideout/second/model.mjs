// Independent second-floor trial geometry, generated from the measured background.
export const N=8, KEY="chizu-ninja-hideout-trial-2f-v1";
export const ITEMS={"n2-scrollcab":{"name":"巻物収集棚","kind":"floor","w":2,"h":1,"fill":0.75,"base":0.92,"preserve":0.87},"n2-puzzlechest":{"name":"からくり箱","kind":"floor","w":2,"h":1,"fill":0.76,"base":0.93,"preserve":0.82},"n2-scrollstand":{"name":"巻物展示台","kind":"floor","w":2,"h":1,"fill":0.85,"base":0.93,"preserve":0.72},"n2-armor":{"name":"甲冑飾り","kind":"floor","w":1,"h":1,"fill":0.95,"base":0.9,"preserve":0.87},"n2-studytable":{"name":"月見座卓","kind":"floor","w":2,"h":1,"fill":0.9,"base":0.93,"preserve":0.68},"n2-trophy":{"name":"表彰棚","kind":"floor","w":2,"h":1,"fill":0.8,"base":0.93,"preserve":0.83},"n2-andon":{"name":"花模様の行灯","kind":"floor","w":1,"h":1,"fill":0.48,"base":0.91,"preserve":0.9},"n2-document":{"name":"証書収納","kind":"floor","w":2,"h":1,"fill":0.78,"base":0.91,"preserve":0.84},"n2-banner":{"name":"雲の旗飾り","kind":"wall","w":50,"h":79},"n2-emaki":{"name":"月夜の掛け軸","kind":"wall","w":44,"h":76},"n2-certificate":{"name":"勲章の額","kind":"wall","w":85,"h":45}};
export const WALLS=[{"id":"n2-left-a","x":245,"y":178,"slope":-0.283,"w":110,"h":108},{"id":"n2-left-b","x":373,"y":142,"slope":-0.283,"w":110,"h":108},{"id":"n2-right-a","x":521,"y":145,"slope":0.284,"w":105,"h":108}];
export const ALCOVE_SLOTS=[];
export const ALCOVE_ITEMS=[];
export function platformAt(x,y){
 return ALCOVE_SLOTS.find(s=>Math.abs(x-s.x)<=22&&Math.abs(y-s.y-(x-s.x)*.24)<=11)
}
export function platformFootprint(p){
 const s=ALCOVE_SLOTS.find(v=>v.id===p.platform);if(!s||!ALCOVE_ITEMS.includes(p.type))return null;
 // The two axes and elevation are those of the raised wood shelf, not the
 // tatami. The visible front edge and rear edge are never crossed.
 const half=(p.type==='lantern'?32:s.w)/2,u=[half,.244*half],v=[-half,.33*half],
  c=[s.x,s.y],a=[c[0]-(u[0]+v[0])/2,c[1]-(u[1]+v[1])/2],
  b=[a[0]+u[0],a[1]+u[1]],d=[a[0]+v[0],a[1]+v[1]],
  f=[a[0]+u[0]+v[0],a[1]+u[1]+v[1]];
 return {center:c,front:f,width:half*2,corners:[a,b,f,d],slopes:[.244,-.33]}
}
// Coordinates measured against the approved, full empty background; mapping a
// quadrilateral (rather than an artificial symmetrical grid) aligns the tatami.
const A=[449,205], B=[860,326], C=[449,482], D=[38,333];
export function project(u,v){
 const s=u/N,t=v/N;
 return [(1-s)*(1-t)*A[0]+s*(1-t)*B[0]+s*t*C[0]+(1-s)*t*D[0],
 (1-s)*(1-t)*A[1]+s*(1-t)*B[1]+s*t*C[1]+(1-s)*t*D[1]]
}
export function inverse(x,y){
 let u=4,v=4;for(let i=0;i<7;i++){
  const q=project(u,v),p=project(u+.01,v),r=project(u,v+.01),
   aa=(p[0]-q[0])*100,bb=(r[0]-q[0])*100,cc=(p[1]-q[1])*100,dd=(r[1]-q[1])*100,det=aa*dd-bb*cc;
  u+=(dd*(x-q[0])-bb*(y-q[1]))/det;v+=(-cc*(x-q[0])+aa*(y-q[1]))/det;
 }return [u,v]
}
export function dims(id,rot=0){const m=ITEMS[id];return rot%2?[m.h,m.w]:[m.w,m.h];}
export function rect(p){const [w,h]=dims(p.type,p.rot);return {u:p.u,v:p.v,w,h}}
const overlap=(a,b)=>a.u<b.u+b.w && a.u+a.w>b.u && a.v<b.v+b.h && a.v+a.h>b.v;
const reserved=[{"u":0,"v":5,"w":1,"h":3},{"u":1,"v":6,"w":1,"h":2}];
export function validate(p,items,ignore=null){
 const d=ITEMS[p.type];if(!d)return false;
 if(d.kind==='wall')return (p.elevation===undefined||(Number.isInteger(p.elevation)&&p.elevation>=0&&p.elevation<=2))&&WALLS.some(w=>w.id===p.wall&&d.w<=w.w&&d.h<=w.h)&&!items.some(x=>x.key!==ignore&&x.wall===p.wall);
 if(p.platform!==undefined)return ALCOVE_ITEMS.includes(p.type)&&ALCOVE_SLOTS.some(v=>v.id===p.platform)&&Number.isInteger(p.rot)&&p.rot>=0&&p.rot<=3&&!items.some(x=>x.key!==ignore&&x.platform===p.platform);
 if(!Number.isInteger(p.u)||!Number.isInteger(p.v)||!Number.isInteger(p.rot)||p.rot<0||p.rot>3)return false;
 const r=rect(p);if(r.u<0||r.v<0||r.u+r.w>N||r.v+r.h>N||reserved.some(q=>overlap(r,q)))return false;
 return !items.some(x=>x.key!==ignore&&ITEMS[x.type]?.kind==='floor'&&!x.platform&&overlap(r,rect(x)))
}
export const example=()=>[{"key":"n2-a","type":"n2-scrollcab","u":0,"v":3,"rot":1},{"key":"n2-b","type":"n2-armor","u":2,"v":2,"rot":1},{"key":"n2-c","type":"n2-scrollstand","u":3,"v":0,"rot":0},{"key":"n2-d","type":"n2-puzzlechest","u":6,"v":0,"rot":0},{"key":"n2-f","type":"n2-trophy","u":7,"v":3,"rot":1},{"key":"n2-g","type":"n2-studytable","u":2,"v":5,"rot":0},{"key":"n2-h","type":"n2-andon","u":1,"v":5,"rot":0},{"key":"n2-j","type":"n2-banner","wall":"n2-left-b","rot":0,"elevation":0},{"key":"n2-k","type":"n2-certificate","wall":"n2-right-a","rot":0,"elevation":0}];
export function migrateSaved(v){return normalize(v)}
export function localSlopes(u,v){
 const a=project(u,v),b=project(u+1,v),c=project(u,v+1);
 return [(b[1]-a[1])/(b[0]-a[0]),(c[1]-a[1])/(c[0]-a[0])]
}
export function correction(sourcePos,sourceNeg,targetPos,targetNeg){
 const c=(targetPos-targetNeg)/(sourcePos-sourceNeg),b=targetPos-c*sourcePos;
 return {b,c}
}
export function physicalFootprint(p){
 if(p.platform)return platformFootprint(p);
 const r=rect(p),f=ITEMS[p.type].fill,u=r.u+r.w/2,v=r.v+r.h/2,a=r.w*f/2,b=r.h*f/2;
 const corners=[project(u-a,v-b),project(u+a,v-b),project(u+a,v+b),project(u-a,v+b)];
 return {center:project(u,v),front:corners[2],width:Math.max(...corners.map(q=>q[0]))-Math.min(...corners.map(q=>q[0])),corners,slopes:localSlopes(u,v)}
}
export function normalize(value){if(!Array.isArray(value))return null;let good=[];for(const p of value){if(typeof p.key!=='string'||good.some(q=>q.key===p.key)||!validate(p,good))return null;good.push({...p})}return good}
export function center(p){if(p.platform)return platformFootprint(p).center;const r=rect(p);return project(r.u+r.w/2,r.v+r.h/2)}
export function floorQuad(p){if(p.platform)return platformFootprint(p).corners;const r=rect(p);return [project(r.u,r.v),project(r.u+r.w,r.v),project(r.u+r.w,r.v+r.h),project(r.u,r.v+r.h)]}
// Top, middle and bottom of the *same* unobstructed wall mount. The
// short landscape picture starts high; a tall scroll gets a smaller range.
export const WALL_LEVELS=['上段','中央','下段'];
export function wallLevel(p){
 return Number.isInteger(p.elevation)&&p.elevation>=0&&p.elevation<=2?p.elevation:p.type==='painting'?0:1
}
export function wallPosition(p){
 const w=WALLS.find(v=>v.id===p.wall),d=ITEMS[p.type];
 if(!w||!d||d.kind!=='wall')return null;
 const range=Math.min(25,Math.max(0,(w.h-d.h)/2-5));
 return {x:w.x,y:w.y+(wallLevel(p)-1)*range,range};
}
export function wallQuad(w){return [[w.x-w.w/2,w.y-w.h/2-w.w/2*w.slope],[w.x+w.w/2,w.y-w.h/2+w.w/2*w.slope],[w.x+w.w/2,w.y+w.h/2+w.w/2*w.slope],[w.x-w.w/2,w.y+w.h/2-w.w/2*w.slope]]}
export function wallAt(x,y){return WALLS.find(w=>Math.abs(x-w.x)<=w.w/2&&Math.abs(y-w.y-(x-w.x)*w.slope)<=w.h/2)}
export function candidate(type,rot,x,y,key='new',elevation=undefined){if(ITEMS[type].kind==='wall'){const wall=wallAt(x,y);return wall?{key,type,wall:wall.id,rot:0,...(elevation===undefined?{}:{elevation})}:null}if(ALCOVE_ITEMS.includes(type)){const slot=platformAt(x,y);if(slot)return {key,type,rot,platform:slot.id}}const [u,v]=inverse(x,y);const [w,h]=dims(type,rot);if(u<0||v<0||u>N||v>N)return null;return {key,type,rot,u:Math.round(u-w/2),v:Math.round(v-h/2)}}
