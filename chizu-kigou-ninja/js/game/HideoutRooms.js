(function(){
 "use strict"; const app=window.MapSymbolNinja=window.MapSymbolNinja||{};
const secondModel=(()=>{
// Independent second-floor trial geometry, generated from the measured background.
const N=8, KEY="chizu-ninja-hideout-trial-2f-v1";
const ITEMS={"n2-scrollcab":{"name":"巻物収集棚","kind":"floor","w":2,"h":1,"fill":0.75,"base":0.92,"preserve":0.87},"n2-puzzlechest":{"name":"からくり箱","kind":"floor","w":2,"h":1,"fill":0.76,"base":0.93,"preserve":0.82},"n2-scrollstand":{"name":"巻物展示台","kind":"floor","w":2,"h":1,"fill":0.85,"base":0.93,"preserve":0.72},"n2-armor":{"name":"甲冑飾り","kind":"floor","w":1,"h":1,"fill":0.95,"base":0.9,"preserve":0.87},"n2-studytable":{"name":"月見座卓","kind":"floor","w":2,"h":1,"fill":0.9,"base":0.93,"preserve":0.68},"n2-trophy":{"name":"表彰棚","kind":"floor","w":2,"h":1,"fill":0.8,"base":0.93,"preserve":0.83},"n2-andon":{"name":"花模様の行灯","kind":"floor","w":1,"h":1,"fill":0.48,"base":0.91,"preserve":0.9},"n2-document":{"name":"証書収納","kind":"floor","w":2,"h":1,"fill":0.78,"base":0.91,"preserve":0.84},"n2-banner":{"name":"雲の旗飾り","kind":"wall","w":50,"h":79},"n2-emaki":{"name":"月夜の掛け軸","kind":"wall","w":44,"h":76},"n2-certificate":{"name":"勲章の額","kind":"wall","w":85,"h":45}};
const WALLS=[{"id":"n2-left-a","x":245,"y":178,"slope":-0.283,"w":110,"h":108},{"id":"n2-left-b","x":373,"y":142,"slope":-0.283,"w":110,"h":108},{"id":"n2-right-a","x":521,"y":145,"slope":0.284,"w":105,"h":108}];
const ALCOVE_SLOTS=[];
const ALCOVE_ITEMS=[];
function platformAt(x,y){
 return ALCOVE_SLOTS.find(s=>Math.abs(x-s.x)<=22&&Math.abs(y-s.y-(x-s.x)*.24)<=11)
}
function platformFootprint(p){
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
function project(u,v){
 const s=u/N,t=v/N;
 return [(1-s)*(1-t)*A[0]+s*(1-t)*B[0]+s*t*C[0]+(1-s)*t*D[0],
 (1-s)*(1-t)*A[1]+s*(1-t)*B[1]+s*t*C[1]+(1-s)*t*D[1]]
}
function inverse(x,y){
 let u=4,v=4;for(let i=0;i<7;i++){
  const q=project(u,v),p=project(u+.01,v),r=project(u,v+.01),
   aa=(p[0]-q[0])*100,bb=(r[0]-q[0])*100,cc=(p[1]-q[1])*100,dd=(r[1]-q[1])*100,det=aa*dd-bb*cc;
  u+=(dd*(x-q[0])-bb*(y-q[1]))/det;v+=(-cc*(x-q[0])+aa*(y-q[1]))/det;
 }return [u,v]
}
function dims(id,rot=0){const m=ITEMS[id];return rot%2?[m.h,m.w]:[m.w,m.h];}
function rect(p){const [w,h]=dims(p.type,p.rot);return {u:p.u,v:p.v,w,h}}
const overlap=(a,b)=>a.u<b.u+b.w && a.u+a.w>b.u && a.v<b.v+b.h && a.v+a.h>b.v;
const reserved=[{"u":0,"v":5,"w":1,"h":3},{"u":1,"v":6,"w":1,"h":2}];
function validate(p,items,ignore=null){
 const d=ITEMS[p.type];if(!d)return false;
 if(d.kind==='wall')return (p.elevation===undefined||(Number.isInteger(p.elevation)&&p.elevation>=0&&p.elevation<=2))&&WALLS.some(w=>w.id===p.wall&&d.w<=w.w&&d.h<=w.h)&&!items.some(x=>x.key!==ignore&&x.wall===p.wall);
 if(p.platform!==undefined)return ALCOVE_ITEMS.includes(p.type)&&ALCOVE_SLOTS.some(v=>v.id===p.platform)&&Number.isInteger(p.rot)&&p.rot>=0&&p.rot<=3&&!items.some(x=>x.key!==ignore&&x.platform===p.platform);
 if(!Number.isInteger(p.u)||!Number.isInteger(p.v)||!Number.isInteger(p.rot)||p.rot<0||p.rot>3)return false;
 const r=rect(p);if(r.u<0||r.v<0||r.u+r.w>N||r.v+r.h>N||reserved.some(q=>overlap(r,q)))return false;
 return !items.some(x=>x.key!==ignore&&ITEMS[x.type]?.kind==='floor'&&!x.platform&&overlap(r,rect(x)))
}
const example=()=>[{"key":"n2-a","type":"n2-scrollcab","u":0,"v":3,"rot":1},{"key":"n2-b","type":"n2-armor","u":2,"v":2,"rot":1},{"key":"n2-c","type":"n2-scrollstand","u":3,"v":0,"rot":0},{"key":"n2-d","type":"n2-puzzlechest","u":6,"v":0,"rot":0},{"key":"n2-f","type":"n2-trophy","u":7,"v":3,"rot":1},{"key":"n2-g","type":"n2-studytable","u":2,"v":5,"rot":0},{"key":"n2-h","type":"n2-andon","u":1,"v":5,"rot":0},{"key":"n2-j","type":"n2-banner","wall":"n2-left-b","rot":0,"elevation":0},{"key":"n2-k","type":"n2-certificate","wall":"n2-right-a","rot":0,"elevation":0}];
function migrateSaved(v){return normalize(v)}
function localSlopes(u,v){
 const a=project(u,v),b=project(u+1,v),c=project(u,v+1);
 return [(b[1]-a[1])/(b[0]-a[0]),(c[1]-a[1])/(c[0]-a[0])]
}
function correction(sourcePos,sourceNeg,targetPos,targetNeg){
 const c=(targetPos-targetNeg)/(sourcePos-sourceNeg),b=targetPos-c*sourcePos;
 return {b,c}
}
function physicalFootprint(p){
 if(p.platform)return platformFootprint(p);
 const r=rect(p),f=ITEMS[p.type].fill,u=r.u+r.w/2,v=r.v+r.h/2,a=r.w*f/2,b=r.h*f/2;
 const corners=[project(u-a,v-b),project(u+a,v-b),project(u+a,v+b),project(u-a,v+b)];
 return {center:project(u,v),front:corners[2],width:Math.max(...corners.map(q=>q[0]))-Math.min(...corners.map(q=>q[0])),corners,slopes:localSlopes(u,v)}
}
function normalize(value){if(!Array.isArray(value))return null;let good=[];for(const p of value){if(typeof p.key!=='string'||good.some(q=>q.key===p.key)||!validate(p,good))return null;good.push({...p})}return good}
function center(p){if(p.platform)return platformFootprint(p).center;const r=rect(p);return project(r.u+r.w/2,r.v+r.h/2)}
function floorQuad(p){if(p.platform)return platformFootprint(p).corners;const r=rect(p);return [project(r.u,r.v),project(r.u+r.w,r.v),project(r.u+r.w,r.v+r.h),project(r.u,r.v+r.h)]}
// Top, middle and bottom of the *same* unobstructed wall mount. The
// short landscape picture starts high; a tall scroll gets a smaller range.
const WALL_LEVELS=['上段','中央','下段'];
function wallLevel(p){
 return Number.isInteger(p.elevation)&&p.elevation>=0&&p.elevation<=2?p.elevation:p.type==='painting'?0:1
}
function wallPosition(p){
 const w=WALLS.find(v=>v.id===p.wall),d=ITEMS[p.type];
 if(!w||!d||d.kind!=='wall')return null;
 const range=Math.min(25,Math.max(0,(w.h-d.h)/2-5));
 return {x:w.x,y:w.y+(wallLevel(p)-1)*range,range};
}
function wallQuad(w){return [[w.x-w.w/2,w.y-w.h/2-w.w/2*w.slope],[w.x+w.w/2,w.y-w.h/2+w.w/2*w.slope],[w.x+w.w/2,w.y+w.h/2+w.w/2*w.slope],[w.x-w.w/2,w.y+w.h/2-w.w/2*w.slope]]}
function wallAt(x,y){return WALLS.find(w=>Math.abs(x-w.x)<=w.w/2&&Math.abs(y-w.y-(x-w.x)*w.slope)<=w.h/2)}
function candidate(type,rot,x,y,key='new',elevation=undefined){if(ITEMS[type].kind==='wall'){const wall=wallAt(x,y);return wall?{key,type,wall:wall.id,rot:0,...(elevation===undefined?{}:{elevation})}:null}if(ALCOVE_ITEMS.includes(type)){const slot=platformAt(x,y);if(slot)return {key,type,rot,platform:slot.id}}const [u,v]=inverse(x,y);const [w,h]=dims(type,rot);if(u<0||v<0||u>N||v>N)return null;return {key,type,rot,u:Math.round(u-w/2),v:Math.round(v-h/2)}}

return Object.freeze({ITEMS,normalize});
})();
const gardenModel=(()=>{
// Garden coordinate system measured from the generated permanent lawn.
// Fixed architecture and water are not placeable surfaces.
const N=11,KEY='chizu-ninja-hideout-trial-garden-v1';
const ITEMS=Object.freeze({
 'g-cherry':{name:'しだれ桜',kind:'floor',w:2,h:2,height:166},
 'g-pine':{name:'庭松',kind:'floor',w:2,h:2,height:148},
 'g-maple':{name:'紅葉',kind:'floor',w:1,h:1,height:118},
 'g-bamboo':{name:'竹林',kind:'floor',w:2,h:2,height:122},
 'g-lantern':{name:'石灯籠',kind:'floor',w:1,h:1,height:75},
 'g-water':{name:'ししおどし',kind:'floor',w:2,h:1,height:75},
 'g-bench':{name:'木の長椅子',kind:'floor',w:1,h:2,height:60},
 'g-flowers':{name:'花木',kind:'floor',w:1,h:1,height:47},
 'g-stone':{name:'飛び石',kind:'floor',w:1,h:1,height:24}
});
const A=[488,106],B=[875,261],C=[541,449],D=[111,306];
function project(u,v){const s=u/N,t=v/N;return A.map((a,i)=>(1-s)*(1-t)*a+s*(1-t)*B[i]+s*t*C[i]+(1-s)*t*D[i]);}
function inverse(x,y){let u=N/2,v=N/2;for(let i=0;i<9;i++){const q=project(u,v),p=project(u+.01,v),r=project(u,v+.01),aa=(p[0]-q[0])*100,bb=(r[0]-q[0])*100,cc=(p[1]-q[1])*100,dd=(r[1]-q[1])*100,det=aa*dd-bb*cc;u+=(dd*(x-q[0])-bb*(y-q[1]))/det;v+=(-cc*(x-q[0])+aa*(y-q[1]))/det}return[u,v]}
function dims(type,rot){const m=ITEMS[type];return rot%2?[m.h,m.w]:[m.w,m.h]}
function rect(p){const[w,h]=dims(p.type,p.rot);return {u:p.u,v:p.v,w,h}}
function floorQuad(p){const {u,v,w,h}=rect(p);return quad(u,v,w,h)}
function quad(u,v,w=1,h=1){return [project(u,v),project(u+w,v),project(u+w,v+h),project(u,v+h)]}
function center(p){const r=rect(p);return project(r.u+r.w/2,r.v+r.h/2)}
// Convex exclusion envelope includes all bridge legs, rock ring, lilies,
// pond-side reeds and the small rear rock; no garden prop stands in water.
const POND=[[437,236],[458,214],[480,199],[526,180],[586,173],[636,204],[691,210],[730,225],[772,253],[785,277],[768,311],[721,332],[606,339],[537,326],[477,306],[445,279]];
// Conservative measured outline of the new full-span bridge and stone bank.
// Keep the original exclusion too, so all v0.8 saves remain valid.
const BRIDGE_AND_BANK=[[435,251],[455,224],[480,195],[526,184],[585,195],[660,202],[710,220],[755,246],[780,277],[781,329],[728,345],[642,344],[615,337],[537,327],[477,311],[441,278]];
function overlaps(a,b){for(const poly of [a,b])for(let j=0;j<poly.length;j++){
 const p=poly[j],q=poly[(j+1)%poly.length],n=[q[1]-p[1],p[0]-q[0]],dot=r=>r[0]*n[0]+r[1]*n[1];
 const A=a.map(dot),B=b.map(dot);if(Math.max(...A)<=Math.min(...B)+1e-7||Math.max(...B)<=Math.min(...A)+1e-7)return false;
 }return true;
}
const BLOCKED=Object.freeze(Array.from({length:N*N},(_,i)=>[i%N,Math.floor(i/N)]).filter(([u,v])=>overlaps(quad(u,v),POND)||overlaps(quad(u,v),BRIDGE_AND_BANK)));
const blocked=new Set(BLOCKED.map(([u,v])=>u+','+v));
function validate(p,items,ignore=null){
 if(!p||typeof p.key!=='string'||!ITEMS[p.type]||!Number.isInteger(p.u)||!Number.isInteger(p.v)||!Number.isInteger(p.rot)||p.rot<0||p.rot>3)return false;
 const a=rect(p);if(a.u<0||a.v<0||a.u+a.w>N||a.v+a.h>N)return false;
 for(let u=a.u;u<a.u+a.w;u++)for(let v=a.v;v<a.v+a.h;v++)if(blocked.has(u+','+v))return false;
 return !items.some(q=>q.key!==ignore&&ITEMS[q.type]&&(()=>{const b=rect(q);return a.u<b.u+b.w&&a.u+a.w>b.u&&a.v<b.v+b.h&&a.v+a.h>b.v})());
}
function normalize(a){if(!Array.isArray(a)||a.length>N*N)return null;const good=[];for(const p of a){if(good.some(q=>q.key===p?.key)||!validate(p,good))return null;good.push({...p})}return good}
function candidate(type,rot,x,y,key='new'){const[u,v]=inverse(x,y),[w,h]=dims(type,rot);if(u<0||u>N||v<0||v>N)return null;return{key,type,rot,u:Math.round(u-w/2)||0,v:Math.round(v-h/2)||0}}
function example(){
 return [
 ['g-bamboo',0,0,0],['g-cherry',0,3,0],['g-pine',0,6,2],
 ['g-maple',10,0,0],['g-lantern',1,5,0],['g-water',3,8,1],
 ['g-bench',8,8,1],['g-flowers',10,7,0],['g-flowers',1,9,2],
 ['g-stone',5,10,0],['g-stone',5,9,1],['g-stone',5,8,2],
 ['g-stone',4,7,3],['g-stone',3,6,0]
 ].map(([type,u,v,rot],i)=>({key:'example-'+i,type,u,v,rot}));
}

return Object.freeze({ITEMS,normalize});
})();
const policy={"second":{"threshold":200,"prices":{"n2-scrollcab":90,"n2-puzzlechest":80,"n2-scrollstand":60,"n2-armor":150,"n2-studytable":65,"n2-trophy":100,"n2-andon":45,"n2-document":55,"n2-banner":30,"n2-emaki":40,"n2-certificate":45}},"garden":{"threshold":500,"prices":{"g-cherry":150,"g-pine":120,"g-maple":100,"g-bamboo":85,"g-lantern":60,"g-water":75,"g-bench":45,"g-flowers":25,"g-stone":10}}};

 const models={second:secondModel,garden:gardenModel};
 const int=v=>Number.isSafeInteger(v)&&v>=0;
 const rooms=Object.freeze(Object.fromEntries(Object.entries(policy).map(([room,p])=>[room,Object.freeze({
  threshold:p.threshold,
  items:Object.freeze(Object.fromEntries(Object.entries(p.prices).map(([id,price])=>[id,Object.freeze({id,price,name:models[room].ITEMS[id].name,kind:models[room].ITEMS[id].kind,limit:models[room].ITEMS[id].kind==='wall'?3:9})])))
 })])));
 const knows=room=>Object.hasOwn(rooms,room);
 const total=receipts=>receipts.reduce((n,r)=>Math.min(Number.MAX_SAFE_INTEGER,n+r.amount),0);
 const unlocked=(room,receipts)=>knows(room)&&total(receipts)>=rooms[room].threshold;
 const starter=()=>Object.fromEntries(Object.entries(rooms).map(([room,p])=>[room,{inventory:Object.fromEntries(Object.keys(p.items).map(id=>[id,0])),layout:[]}]));
 function layout(room,value,inventory){
  if(!knows(room)||!Array.isArray(value)||value.length>124)return null;
  const good=[],keys=new Set(),used=Object.create(null);
  for(const p of value){
   if(!p||typeof p!=='object'||!Object.hasOwn(rooms[room].items,p.type)||typeof p.key!=='string'||!p.key.length||p.key.length>100||keys.has(p.key)||!int(p.rot)||p.rot>3)return null;
   keys.add(p.key);used[p.type]=(used[p.type]||0)+1;
   if(used[p.type]>inventory[p.type])return null;
   const q={key:p.key,type:p.type,rot:p.rot};
   if(rooms[room].items[p.type].kind==='wall'){
    if(p.rot!==0||typeof p.wall!=='string'||p.platform!==undefined)return null;
    q.wall=p.wall;if(p.elevation!==undefined){if(!int(p.elevation)||p.elevation>2)return null;q.elevation=p.elevation}
   }else{
    if(!int(p.u)||!int(p.v)||p.platform!==undefined||p.wall!==undefined)return null;
    q.u=p.u;q.v=p.v;
   }
   good.push(q);
  }
  return models[room].normalize(good);
 }
 function validate(raw){
  if(!raw||typeof raw!=='object'||Array.isArray(raw)||Object.keys(raw).length!==Object.keys(rooms).length)return null;
  const result=starter();
  for(const [room,p] of Object.entries(rooms)){
   const r=raw[room];if(!r||!r.inventory||typeof r.inventory!=='object'||Array.isArray(r.inventory)||Object.keys(r.inventory).length!==Object.keys(p.items).length)return null;
   for(const [id,item] of Object.entries(p.items)){const count=r.inventory[id];if(!Object.hasOwn(r.inventory,id)||!int(count)||count>item.limit)return null;result[room].inventory[id]=count}
   const normalized=layout(room,r.layout,result[room].inventory);if(normalized===null)return null;result[room].layout=normalized;
  }
  return result;
 }
 app.HideoutRooms=Object.freeze({rooms,starter,validate,layout,knows,unlocked,total});
})();
