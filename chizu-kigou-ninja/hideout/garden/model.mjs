// Garden coordinate system measured from the generated permanent lawn.
// Fixed architecture and water are not placeable surfaces.
export const N=11,KEY='chizu-ninja-hideout-trial-garden-v1';
export const ITEMS=Object.freeze({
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
export function project(u,v){const s=u/N,t=v/N;return A.map((a,i)=>(1-s)*(1-t)*a+s*(1-t)*B[i]+s*t*C[i]+(1-s)*t*D[i]);}
export function inverse(x,y){let u=N/2,v=N/2;for(let i=0;i<9;i++){const q=project(u,v),p=project(u+.01,v),r=project(u,v+.01),aa=(p[0]-q[0])*100,bb=(r[0]-q[0])*100,cc=(p[1]-q[1])*100,dd=(r[1]-q[1])*100,det=aa*dd-bb*cc;u+=(dd*(x-q[0])-bb*(y-q[1]))/det;v+=(-cc*(x-q[0])+aa*(y-q[1]))/det}return[u,v]}
export function dims(type,rot){const m=ITEMS[type];return rot%2?[m.h,m.w]:[m.w,m.h]}
export function rect(p){const[w,h]=dims(p.type,p.rot);return {u:p.u,v:p.v,w,h}}
export function floorQuad(p){const {u,v,w,h}=rect(p);return quad(u,v,w,h)}
function quad(u,v,w=1,h=1){return [project(u,v),project(u+w,v),project(u+w,v+h),project(u,v+h)]}
export function center(p){const r=rect(p);return project(r.u+r.w/2,r.v+r.h/2)}
// Convex exclusion envelope includes all bridge legs, rock ring, lilies,
// pond-side reeds and the small rear rock; no garden prop stands in water.
export const POND=[[437,236],[458,214],[480,199],[526,180],[586,173],[636,204],[691,210],[730,225],[772,253],[785,277],[768,311],[721,332],[606,339],[537,326],[477,306],[445,279]];
// Conservative measured outline of the new full-span bridge and stone bank.
// Keep the original exclusion too, so all v0.8 saves remain valid.
export const BRIDGE_AND_BANK=[[435,251],[455,224],[480,195],[526,184],[585,195],[660,202],[710,220],[755,246],[780,277],[781,329],[728,345],[642,344],[615,337],[537,327],[477,311],[441,278]];
function overlaps(a,b){for(const poly of [a,b])for(let j=0;j<poly.length;j++){
 const p=poly[j],q=poly[(j+1)%poly.length],n=[q[1]-p[1],p[0]-q[0]],dot=r=>r[0]*n[0]+r[1]*n[1];
 const A=a.map(dot),B=b.map(dot);if(Math.max(...A)<=Math.min(...B)+1e-7||Math.max(...B)<=Math.min(...A)+1e-7)return false;
 }return true;
}
export const BLOCKED=Object.freeze(Array.from({length:N*N},(_,i)=>[i%N,Math.floor(i/N)]).filter(([u,v])=>overlaps(quad(u,v),POND)||overlaps(quad(u,v),BRIDGE_AND_BANK)));
const blocked=new Set(BLOCKED.map(([u,v])=>u+','+v));
export function validate(p,items,ignore=null){
 if(!p||typeof p.key!=='string'||!ITEMS[p.type]||!Number.isInteger(p.u)||!Number.isInteger(p.v)||!Number.isInteger(p.rot)||p.rot<0||p.rot>3)return false;
 const a=rect(p);if(a.u<0||a.v<0||a.u+a.w>N||a.v+a.h>N)return false;
 for(let u=a.u;u<a.u+a.w;u++)for(let v=a.v;v<a.v+a.h;v++)if(blocked.has(u+','+v))return false;
 return !items.some(q=>q.key!==ignore&&ITEMS[q.type]&&(()=>{const b=rect(q);return a.u<b.u+b.w&&a.u+a.w>b.u&&a.v<b.v+b.h&&a.v+a.h>b.v})());
}
export function normalize(a){if(!Array.isArray(a)||a.length>N*N)return null;const good=[];for(const p of a){if(good.some(q=>q.key===p?.key)||!validate(p,good))return null;good.push({...p})}return good}
export function candidate(type,rot,x,y,key='new'){const[u,v]=inverse(x,y),[w,h]=dims(type,rot);if(u<0||u>N||v<0||v>N)return null;return{key,type,rot,u:Math.round(u-w/2)||0,v:Math.round(v-h/2)||0}}
export function example(){
 return [
 ['g-bamboo',0,0,0],['g-cherry',0,3,0],['g-pine',0,6,2],
 ['g-maple',10,0,0],['g-lantern',1,5,0],['g-water',3,8,1],
 ['g-bench',8,8,1],['g-flowers',10,7,0],['g-flowers',1,9,2],
 ['g-stone',5,10,0],['g-stone',5,9,1],['g-stone',5,8,2],
 ['g-stone',4,7,3],['g-stone',3,6,0]
 ].map(([type,u,v,rot],i)=>({key:'example-'+i,type,u,v,rot}));
}
