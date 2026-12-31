import {ITEMS,center,floorQuad} from './model.mjs';
import {SPRITES} from './sprites.mjs';
const sub=(a,b)=>[a[0]-b[0],a[1]-b[1]],add=(a,b)=>[a[0]+b[0],a[1]+b[1]],dot=(a,b)=>a[0]*b[0]+a[1]*b[1];
const slope=(a,b)=>(b[1]-a[1])/(b[0]-a[0]);
// Measured from each original seat's straight longitudinal and transverse edges.
export const BENCH_AXES=Object.freeze([[.43,-.49],[.50,-.45],[.43,-.49],[.50,-.45]]);
function normal(q,i){const a=q[i],z=sub(q[(i+1)%4],a),l=Math.hypot(...z);return {a,n:[-z[1]/l,z[0]/l]}}
export function gap(points,q,i){const{a,n}=normal(q,i);return Math.min(...points.map(p=>dot(sub(p,a),n)))}
export function inside(points,q){return [0,1,2,3].every(i=>gap(points,q,i)>=.5-1e-6)}
// Minimum half-pixel clearance; at the two bamboo fences use exact axes
// and translate the whole physical base, not the image silhouette.
function fit(q,c,L,R,tp,tn,u,v){
 function at(s){
  const lv=[-L*s,-tp*L*s],rv=[R*s,tn*R*s];let base=[c[0]-(lv[0]+rv[0])/2,c[1]-(lv[1]+rv[1])/2];
  const pts=b=>[add(add(b,lv),rv),add(b,rv),b,add(b,lv)];let a=pts(base);
  if(u===0&&v===0){
   const m=normal(q,3).n,n=normal(q,0).n,d=.8-gap(a,q,3),e=.8-gap(a,q,0),det=m[0]*n[1]-m[1]*n[0];
   base=add(base,[(d*n[1]-m[1]*e)/det,(m[0]*e-d*n[0])/det])
  }else if(u===0||v===0){
   const i=u===0?3:0,n=normal(q,i).n,axis=u===0?[1,tp]:[-1,-tn],t=(.8-gap(a,q,i))/dot(n,axis);
   base=add(base,[axis[0]*t,axis[1]*t])
  }
  a=pts(base);return {base,corners:a,center:[(a[0][0]+a[2][0])/2,(a[0][1]+a[2][1])/2],width:(L+R)*s,height:(tp*L-tn*R)*s,scale:s}
 }
 let f=at(1);if(inside(f.corners,q))return f;
 let lo=0,hi=1;for(let i=0;i<28;i++){const m=(lo+hi)/2;if(inside(at(m).corners,q))lo=m;else hi=m}return at(lo)
}
export function plan(p){
 const m=SPRITES[p.type+'-r'+p.rot],item=ITEMS[p.type],q=floorQuad(p),c=center(p);
 const tp=p.v===0?slope(q[0],q[1]):slope(q[3],q[2]),tn=p.u===0?slope(q[0],q[3]):slope(q[1],q[2]);
 if(p.type==='g-bench'){
  // Four independent sprites with long diagonal axes; one affine transform
  // maintains the rigid straight seat, legs and every parallel plank.
  const sx=m.w*(p.rot%2?.75:.25),sy=m.h*m.bottom,[sp,sn]=BENCH_AXES[p.rot],
        k=(tp-tn)/(sp-sn),b=tp-k*sp;
  const srcL=m.w*(p.rot%2?.65:.17),srcR=m.w*(p.rot%2?.17:.65),
   groundW=Math.abs(q[1][0]-q[3][0])*.90,scale=Math.min(groundW/(srcL+srcR),item.height/m.h);
  const f=fit(q,c,srcL*scale,srcR*scale,tp,tn,p.u,p.v),s=scale*f.scale;
  const shift=4-Math.min(0,b*m.w),tw=m.w+8,th=Math.ceil(k*m.h+Math.abs(b*m.w)+8);
  return {...f,rigid:true,k,b,shift,tw,th,anchorX:(sx+4)/tw,anchorY:(k*sy+b*sx+shift)/th,displayW:tw*s,displayH:th*s,depth:f.base[1]};
 }
 // Natural root clusters are intentionally irregular (a canopy may
 // overhang surrounding grass); size the actual ground contact separately.
 const anchorX=p.type==='g-stone'?.5:Math.max(.25,Math.min(.75,m.baseX)),anchorY=m.bottom;
 const rootRatio=p.type==='g-stone'?.89:Math.max(.22,m.rootWidth);
 // Keep a full canopy on screen even next to the far fence. Shrink only
 // as much as necessary; contact placement is recomputed for every scale.
 let h=item.height,w=h*m.w/m.h,f,contact;
 for(let i=0;i<8;i++){
  f=fit(q,c,w*rootRatio/2,w*rootRatio/2,tp,tn,p.u,p.v);
  w*=f.scale;h*=f.scale;
  contact=[f.center[0],f.base[1]];
  const cap=Math.min(1,(contact[0]-3)/(anchorX*w),(897-contact[0])/((1-anchorX)*w),(contact[1]-3)/(anchorY*h),(504-contact[1])/Math.max(.01,(1-anchorY)*h));
  if(cap>=1-1e-6)break;w*=cap*.998;h*=cap*.998;
 }
 return {...f,base:contact,rigid:false,anchorX,anchorY,displayW:w,displayH:h,depth:f.base[1]};
}
