export const N=8,WIDTH=900,HEIGHT=507;
const add=(a,b)=>[a[0]+b[0],a[1]+b[1]],sub=(a,b)=>[a[0]-b[0],a[1]-b[1]],dot=(a,b)=>a[0]*b[0]+a[1]*b[1];
const slope=(a,b)=>(b[1]-a[1])/(b[0]-a[0]);
export function makeModel(manifest){
 const ITEMS=manifest.items,[A,B,C,D]=manifest.floor;
 function project(u,v){const s=u/N,t=v/N;return A.map((a,i)=>(1-s)*(1-t)*a+s*(1-t)*B[i]+s*t*C[i]+(1-s)*t*D[i])}
 function inverse(x,y){let u=N/2,v=N/2;for(let i=0;i<9;i++){const q=project(u,v),p=project(u+.01,v),r=project(u,v+.01),aa=(p[0]-q[0])*100,bb=(r[0]-q[0])*100,cc=(p[1]-q[1])*100,dd=(r[1]-q[1])*100,det=aa*dd-bb*cc;u+=(dd*(x-q[0])-bb*(y-q[1]))/det;v+=(-cc*(x-q[0])+aa*(y-q[1]))/det}return[u,v]}
 function dims(type,rot){const m=ITEMS[type];return rot%2?[m.h,m.w]:[m.w,m.h]}
 function rect(p){const[w,h]=dims(p.type,p.rot);return{u:p.u,v:p.v,w,h}}
 function quad(u,v,w=1,h=1){return[project(u,v),project(u+w,v),project(u+w,v+h),project(u,v+h)]}
 function floorQuad(p){const r=rect(p);return quad(r.u,r.v,r.w,r.h)}
 function center(p){const r=rect(p);return project(r.u+r.w/2,r.v+r.h/2)}
 function overlap(a,b){return a.u<b.u+b.w&&a.u+a.w>b.u&&a.v<b.v+b.h&&a.v+a.h>b.v}
 function validate(p,a,ignore=null){
  if(!p||!Object.hasOwn(ITEMS,p.type)||typeof p.key!=='string'||!p.key||!Number.isInteger(p.u)||!Number.isInteger(p.v)||!Number.isInteger(p.rot)||p.rot<0||p.rot>3)return false;
  const r=rect(p);if(r.u<0||r.v<0||r.u+r.w>N||r.v+r.h>N)return false;
  if((manifest.blocked||[]).some(([u,v])=>overlap(r,{u,v,w:1,h:1})))return false;
  return !a.some(q=>q.key!==ignore&&overlap(r,rect(q)))
 }
 function normalize(a){if(!Array.isArray(a)||a.length>N*N)return null;const good=[];for(const p of a){if(good.some(q=>q.key===p?.key)||!validate(p,good))return null;good.push({key:p.key,type:p.type,rot:p.rot,u:p.u,v:p.v})}return good}
 function candidate(type,rot,x,y,key='new'){const[u,v]=inverse(x,y),[w,h]=dims(type,rot);if(u<0||v<0||u>N||v>N)return null;return{key,type,rot,u:Math.round(u-w/2)||0,v:Math.round(v-h/2)||0}}
 function normal(q,i){const a=q[i],z=sub(q[(i+1)%4],a),l=Math.hypot(...z);return{a,n:[-z[1]/l,z[0]/l]}}
 function gap(points,q,i){const{a,n}=normal(q,i);return Math.min(...points.map(p=>dot(sub(p,a),n)))}
 function inside(points,q){return[0,1,2,3].every(i=>gap(points,q,i)>=.55-1e-6)}
 function fit(q,c,L,R,tp,tn,u,v){
  function at(s){const lv=[-L*s,-tp*L*s],rv=[R*s,tn*R*s];let base=[c[0]-(lv[0]+rv[0])/2,c[1]-(lv[1]+rv[1])/2];
   const pts=b=>[add(add(b,lv),rv),add(b,rv),b,add(b,lv)];
   let a=pts(base);
   if(u===0&&v===0){const m=normal(q,3).n,n=normal(q,0).n,d=.8-gap(a,q,3),e=.8-gap(a,q,0),det=m[0]*n[1]-m[1]*n[0];base=add(base,[(d*n[1]-m[1]*e)/det,(m[0]*e-d*n[0])/det])}
   else if(u===0||v===0){const i=u===0?3:0,n=normal(q,i).n,axis=u===0?[1,tp]:[-1,-tn],t=(.8-gap(a,q,i))/dot(n,axis);base=add(base,[axis[0]*t,axis[1]*t])}
   a=pts(base);return{base,corners:a,center:[(a[0][0]+a[2][0])/2,(a[0][1]+a[2][1])/2],width:(L+R)*s,height:(tp*L-tn*R)*s,scale:s}
  }
  let f=at(1);if(inside(f.corners,q))return f;
  let lo=0,hi=1;for(let i=0;i<28;i++){const m=(lo+hi)/2;if(inside(at(m).corners,q))lo=m;else hi=m}return at(lo)
 }
 // Measured support polygons (visible feet/base rim plus inferred far
 // contact where occluded) take precedence over the old approximate diamond.
 // The exact same projected points drive the ground shadow, depth, wall
 // contact and size, so a tall sprite cannot look suspended by its alpha box.
 function fittedContact(q,c,points,u,v,scale){
  const centroid=[points.reduce((n,p)=>n+p[0],0)/points.length,points.reduce((n,p)=>n+p[1],0)/points.length];
  let origin=[c[0]-centroid[0]*scale,c[1]-centroid[1]*scale];
  const coords=o=>points.map(p=>[o[0]+p[0]*scale,o[1]+p[1]*scale]);
  let a=coords(origin);
  if(u===0&&v===0){
   const m=normal(q,3).n,n=normal(q,0).n,d=.8-gap(a,q,3),e=.8-gap(a,q,0),det=m[0]*n[1]-m[1]*n[0];
   origin=add(origin,[(d*n[1]-m[1]*e)/det,(m[0]*e-d*n[0])/det])
  }else if(u===0||v===0){
   const i=u===0?3:0,n=normal(q,i).n,t=.8-gap(a,q,i);
   // Slide parallel to the other floor axis, not diagonally into the room.
   const other=u===0?sub(q[1],q[0]):sub(q[3],q[0]),delta=t/dot(n,other);
   origin=add(origin,[delta*other[0],delta*other[1]]);
  }
  a=coords(origin);
  const xs=a.map(p=>p[0]),ys=a.map(p=>p[1]);
  return {origin,corners:a,center:[(Math.min(...xs)+Math.max(...xs))/2,(Math.min(...ys)+Math.max(...ys))/2],width:Math.max(...xs)-Math.min(...xs),height:Math.max(...ys)-Math.min(...ys),depth:Math.max(...ys),scale}
 }
 function planRaw(p,target=Infinity,xFactor=1,geometryOnly=false){
  const d=ITEMS[p.type],m=d.rotations[p.rot],q=floorQuad(p),c=center(p);
  const tp=p.v===0?slope(q[0],q[1]):slope(q[3],q[2]),tn=p.u===0?slope(q[0],q[3]):slope(q[1],q[2]);
  const root=Math.max(.22,Math.min(.95,m.rootWidth||.7));
  const ax=Math.max(.05,Math.min(.95,m.anchorX??.5)),ay=Math.max(.4,Math.min(1,m.anchorY??.98)),sx=m.w*ax,sy=m.h*ay;
  let k=1,b=0;
  const trueFace=Number.isFinite(m.facePivot)&&m.facePivot>0&&m.facePivot<m.w;
  const face=trueFace||(d.flexFaces&&Number.isFinite(m.sp)&&Number.isFinite(m.sn)&&m.sp>0&&m.sn<0);
  const pivot=trueFace?m.facePivot:m.flexPivot??Math.round(m.w*(m.contactPoints?.reduce((a,z)=>z[1]>a[1]?z:a,m.contactPoints[0])?.[0]??.5));
  if(!face&&Number.isFinite(m.sp)&&Number.isFinite(m.sn)&&m.sp>0&&m.sn<0){
   const newK=(tp-tn)/(m.sp-m.sn),newB=tp-newK*m.sp;
   if(newK>=.82&&newK<=1.22&&Math.abs(newB)<=.22){k=newK;b=newB}
   else if(m.contactPoints){
    const r=rect(p),positive=p.v===0&&p.u!==0?true:p.u===0&&p.v!==0?false:r.w>=r.h;
    const limited=Math.max(.82,Math.min(1.22,newK));
    const shear=positive?tp-limited*m.sp:tn-limited*m.sn;
    if(Math.abs(shear)<=.22){k=limited;b=shear}
   }
  }
  // A tall cabinet whose two visible faces have different generated angles cannot be
  // corrected by a single bounded affine without leaving one face tilted. Shear
  // each face about its shared vertical seam; vertical height stays unchanged.
  // Small projection-only width calibration about the visible vertical corner.
  // An equal horizontal metric for front/back is a 180° physical invariant.
  // Compensate each half geometrically so its existing floor slope is preserved.
  const currentPositive=face?tp:Number.isFinite(m.sp)?k*m.sp+b:tp;
  const currentNegative=face?tn:Number.isFinite(m.sn)?k*m.sn+b:tn;
  const calibrated=Math.abs(xFactor-1)>1e-9;
  const faceWarp=face||calibrated?{pivot,left:(face?tp-m.sp:b)+(xFactor-1)*currentPositive,right:(face?tn-m.sn:b)+(xFactor-1)*currentNegative}:null;
  const shear=x=>faceWarp?(x-faceWarp.pivot)*(x<faceWarp.pivot?faceWarp.left:faceWarp.right):b*x;
  const offsets=[0,shear(0),shear(m.w)];
  const shift=3-Math.min(...offsets),tw=Math.ceil(xFactor*m.w+6),th=Math.ceil(k*m.h+Math.max(...offsets)-Math.min(...offsets)+6);
  const mapX=x=>xFactor*x+3,mapY=(x,y)=>k*y+shear(x)+shift;
  const anchorX=mapX(sx)/tw,anchorY=mapY(sx,sy)/th;
  // Use the actual non-transparent silhouette, never padded canvas bounds.
  // A piecewise shear can change extrema at its seam, so include intersections.
  const hull=m.inkHull||[[0,0],[m.w,0],[m.w,m.h],[0,m.h]],hullY=[];
  for(let i=0;i<hull.length;i++){
   const [x,y]=hull[i],[nx,ny]=hull[(i+1)%hull.length];hullY.push(mapY(x,y));
   if(faceWarp&&((x<faceWarp.pivot&&nx>faceWarp.pivot)||(x>faceWarp.pivot&&nx<faceWarp.pivot))){
    const at=(faceWarp.pivot-x)/(nx-x);hullY.push(mapY(faceWarp.pivot,y+(ny-y)*at));
   }
  }
  const inkTop=Math.min(...hullY),inkBottom=Math.max(...hullY),inkH=inkBottom-inkTop,inkW=(Math.max(...hull.map(x=>x[0]))-Math.min(...hull.map(x=>x[0])))*xFactor;
  if(geometryOnly)return{aspect:inkW/inkH};
  if(Array.isArray(m.contactPoints)&&m.contactPoints.length>=3){
   const points=m.contactPoints.map(([x,y])=>[mapX(x*m.w),mapY(x*m.w,y*m.h)]);
   if(trueFace){ // Rear contact is occluded; recover it from the three real visible feet.
    points[3]=sub(add(points[0],points[2]),points[1]);
   }
   const xs=points.map(p=>p[0]),groundW=Math.max(...xs)-Math.min(...xs);
   let hi=Math.min(d.height/(k*m.h),Math.abs(q[1][0]-q[3][0])*.94/Math.max(1,groundW),target/inkH),lo=0;
   function render(scale){const f=fittedContact(q,c,points,p.u,p.v,scale); const base=add(f.origin,[mapX(sx)*scale,mapY(sx,sy)*scale]);return{...f,base}}
   function legal(f){const [x,y]=f.origin,s=f.scale;return inside(f.corners,q)&&x>=1&&y>=1&&x+tw*s<=WIDTH-1&&y+th*s<=HEIGHT-1}
   let f=render(hi);
   if(!legal(f)){for(let i=0;i<34;i++){const z=(lo+hi)/2;if(legal(render(z)))lo=z;else hi=z}f=render(lo)}
   const scale=f.scale;
   return{...f,k,b,faceWarp,inferRear:trueFace,xFactor,shift,tw,th,inkTop,inkBottom,inkH,inkW,visibleWidth:inkW*scale,visibleHeight:inkH*scale,anchorX,anchorY,displayW:tw*scale,displayH:th*scale,rigid:!!faceWarp||k!==1||b!==0,sourceAnchorX:ax,sourceAnchorY:ay,sourceW:m.w*scale,sourceH:m.h*scale,measured:true};
  }
  let scale=Math.min(d.height/m.h,Math.abs(q[1][0]-q[3][0])*.94/(m.w*root),target/inkH),f,w,h;
  const L=m.w*root*Math.min(.8,Math.max(.2,ax)),R=m.w*root-L;
  for(let i=0;i<8;i++){
   f=fit(q,c,L*scale,R*scale,tp,tn,p.u,p.v);scale*=f.scale;
   w=tw*scale;h=th*scale;
   const cap=Math.min(1,(f.base[0]-2)/(anchorX*w),(WIDTH-2-f.base[0])/((1-anchorX)*w),(f.base[1]-2)/(anchorY*h),(HEIGHT-2-f.base[1])/Math.max(.01,(1-anchorY)*h));
   if(cap>=1-1e-6)break;scale*=cap*.998
  }
  return{...f,k,b,xFactor,shift,tw,th,inkTop,inkBottom,inkH,inkW,visibleWidth:inkW*scale,visibleHeight:inkH*scale,anchorX,anchorY,displayW:w,displayH:h,depth:f.base[1],rigid:k!==1||b!==0,sourceAnchorX:ax,sourceAnchorY:ay,sourceW:m.w*scale,sourceH:m.h*scale};
 }
 // Real items keep their visible height across legal orientations at the same
 // grid anchor. First find the largest height that fits all four valid
 // orientations (including walls); then render the current angle at that
 // shared height after the bounded opposite-view projection calibration.
 // No changes to footprint, ownership or saved placement.
 // The common size is position-aware rather than shrinking every copy in a room.
 const groupCache=new Map();
 function plan(p){
  const key=p.type+'@'+p.u+','+p.v;
  let group=groupCache.get(key);
  if(!group){
   const raw=new Map(),factors=new Map(),poses=new Map(),oldAspects=new Map();
   for(let rot=0;rot<4;rot++){const x={...p,rot};if(validate(x,[])){poses.set(rot,x);factors.set(rot,1);oldAspects.set(rot,planRaw(x,Infinity,1,true).aspect)}}
   // Calibrate only an opposing pair. 90° side views retain their genuine
   // different widths. Bounded to 8% to avoid stretching generated illustrations.
   for(let i=0;i<2;i++){
    const a=poses.get(i),z=poses.get(i+2);if(!a||!z)continue;
    const ar=oldAspects.get(i),zr=oldAspects.get(i+2);if(Math.abs(ar-zr)/Math.max(ar,zr)<.004)continue;
    const asp=(x,f)=>planRaw(x,Infinity,f,true).aspect;
    const al=asp(a,.92),ah=asp(a,1.08),zl=asp(z,.92),zh=asp(z,1.08);
    const mid=Math.sqrt(ar*zr),lo=Math.max(al,zl),hi=Math.min(ah,zh);
    const target=lo<=hi?Math.max(lo,Math.min(hi,mid)):mid;
    function choose(x,l,h){if(target<=l)return .92;if(target>=h)return 1.08;let low=.92,high=1.08;for(let n=0;n<20;n++){const f=(low+high)/2;if(asp(x,f)<target)low=f;else high=f}return (low+high)/2}
    factors.set(i,choose(a,al,ah));factors.set(i+2,choose(z,zl,zh))
   }
   for(const [rot,x] of poses)raw.set(rot,planRaw(x,Infinity,factors.get(rot)));
   const target=Math.min(...[...raw.values()].map(x=>x.visibleHeight));
   group={raw,factors,oldAspects,target,plans:new Map()};groupCache.set(key,group)
  }
  if(!group.raw.has(p.rot))return planRaw(p);
  if(!group.plans.has(p.rot)){
   const raw=group.raw.get(p.rot),a=raw.visibleHeight<=group.target+1e-7?raw:planRaw(p,group.target,group.factors.get(p.rot));
   group.plans.set(p.rot,{...a,unconstrainedHeight:raw.visibleHeight,rotationHeight:group.target,originalAspect:group.oldAspects.get(p.rot)})
  }
  return group.plans.get(p.rot)
 }
 function example(){
  const a=[];for(const [i,[type,d]] of Object.entries(Object.entries(ITEMS))){const preset=manifest.sample?.[type]||[[0,1,1],[3,0,0],[0,5,0],[3,4,1],[6,2,1],[5,6,0]][Number(i)%6];let p={key:'sample-'+i,type,u:preset[0],v:preset[1],rot:preset[2]};if(!validate(p,a)){let found=null;for(let u=0;u<N&&!found;u++)for(let v=0;v<N&&!found;v++){const z={...p,u,v};if(validate(z,a))found=z}p=found}if(p)a.push(p)}return a
 }
 return{ITEMS,project,inverse,dims,rect,quad,floorQuad,center,validate,normalize,candidate,plan,example,inside,gap}
}
