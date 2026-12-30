import { furnitureBounds, facing } from './StaffRoomAssets.js';
import { CONTACT_HINTS, CONTACT_ASPECTS } from './FurnitureContact.js';
import { roomSize } from './RoomDimensions.js';
import { wallMount, wallItemRect } from './WallPlacement.js?v=1.2.4';
// The original 1280×720 design coordinates. Texture art is rasterized at 2×
// or 4× pixel resolution; projected cell centers match browser hit areas.
export const ISO = Object.freeze({ x: 640, rearY: 310, tileX: 76, tileY: 24, z: 109, slope: .32 });
export function tileHalf(level){return [101,88,76][Math.max(0,Math.min(2,level-1))];}
export function project(level,u,v,z=0){
  const n=roomSize(level), half=tileHalf(level);
  return [ISO.x+(u-v)*half,ISO.rearY+(6-n)*8+(u+v)*half*ISO.slope-z*ISO.z];
}
// Convert the raster's measured floor contacts back into the world plane.
// The artwork's image center/bottom is not its physical base center. This
// makes a chair or sofa occupy the intended tile by its feet, not its image.
const footprintCache=new Map();
export function furnitureFootprint(id,turn=0){
  const cacheKey=id+':'+((turn%4+4)%4);
  if(footprintCache.has(cacheKey))return footprintCache.get(cacheKey);
  const pose=facing(id,turn),hints=CONTACT_HINTS[pose.key],a=CONTACT_ASPECTS[pose.key],b=furnitureBounds(id,1);
  if(!hints?.length||!a||!b)return null;
  const W=b.w,H=W/a;
  const uv=hints.map(([x,y])=>{
    const dx=W*((pose.mirror?1-x:x)-.5),dy=.10+H*(y-1);
    return [(dx+dy/ISO.slope)/2,(-dx+dy/ISO.slope)/2];
  });
  // Include a little extra depth behind the visible feet, where the cabinet
  // base or upholstery can extend, and the actual front contact margin.
  const rect=Object.freeze({uMin:Math.min(...uv.map(p=>p[0]))-.10,uMax:Math.max(...uv.map(p=>p[0]))+.04,
    vMin:Math.min(...uv.map(p=>p[1]))-.10,vMax:Math.max(...uv.map(p=>p[1]))+.04});
  footprintCache.set(cacheKey,rect);return rect;
}
export function furnitureAnchor(level,col,row,id,turn=0){
  const u=col+.5,v=row+.5,f=furnitureFootprint(id,turn);
  if(!f)return {u,v,centerU:u,centerV:v};
  const n=roomSize(level),wallMargin=.13,edgeMargin=.05;
  const centerU=(f.uMin+f.uMax)/2,centerV=(f.vMin+f.vMax)/2;
  const clamp=(x,lo,hi)=>Math.max(lo,Math.min(hi,x));
  const a=clamp(u-centerU,wallMargin-f.uMin,n-edgeMargin-f.uMax);
  const b=clamp(v-centerV,wallMargin-f.vMin,n-edgeMargin-f.vMax);
  return {u:a,v:b,centerU:a+centerU,centerV:b+centerV,footprint:f};
}
export function slotBox(slot,level,occupied=false,editing=false,turn=0){
  if(slot.kind==='wall'){
    // Use the actual guide/art polygon and its projected bounding box.
    // Narrow upper slots remain easy to select without intercepting the window.
    const m=wallMount(slot,level);
    if(!m)return {x:0,y:0,w:1,h:1,shape:'left-wall'};
    const r=(!editing&&typeof occupied==='string'&&wallItemRect(slot,level,occupied))||m;
    const p=(s,z)=>slot.side==='left'?project(level,0,s,z):project(level,s,0,z);
    const points=[p(r.s,r.z),p(r.s+r.w,r.z),p(r.s+r.w,r.z+r.h),p(r.s,r.z+r.h)];
    const xs=points.map(p=>p[0]),ys=points.map(p=>p[1]),x0=Math.min(...xs),y0=Math.min(...ys),w=Math.max(...xs)-x0,h=Math.max(...ys)-y0;
    const clip='polygon('+points.map(([x,y])=>((x-x0)/w*100).toFixed(3)+'% '+((y-y0)/h*100).toFixed(3)+'%').join(',')+')';
    return {x:x0+w/2,y:y0+h/2,w,h,clip,shape:slot.side==='left'?'left-wall':'right-wall'};
  }
  const p=project(level,slot.col+.5,slot.row+.5);
  // In viewing mode, occupied furniture is clickable on its body as well
  // as its projected base. Editing keeps all floor destinations available.
  const bounds=typeof occupied==='string'?furnitureBounds(occupied,tileHalf(level)):null;
  if(slot.kind==='rug'&&bounds&&!editing)return {x:p[0],y:p[1],w:bounds.w,h:bounds.w*ISO.slope*.94,shape:'rug'};
  if(bounds&&!editing&&occupied!=='rug'){
    const anchor=furnitureAnchor(level,slot.col,slot.row,occupied,turn),q=project(level,anchor.u,anchor.v);
    const H=bounds.w/(CONTACT_ASPECTS[facing(occupied,turn).key]??(bounds.w/bounds.h));
    return {x:q[0],y:q[1]+tileHalf(level)*.10-H*.5,w:Math.max(44,bounds.w),h:Math.max(44,H),shape:'object',depth:anchor.centerU+anchor.centerV};
  }
  return {x:p[0],y:p[1],w:tileHalf(level)*2-3,h:tileHalf(level)*ISO.slope*2-1,shape:'diamond'};
}
export function nearestSlot(slots,level,x,y,kind){
  let best=null,dist=Infinity;
  for(const s of slots){
    if(s.kind!==kind)continue;
    const b=slotBox(s,level,false,true);
    const d=Math.abs((x-b.x)/(b.w*.5))+Math.abs((y-b.y)/(b.h*.5));
    if(d<dist){dist=d;best=s.id;}
  }
  return dist<=1.15?best:null;
}
