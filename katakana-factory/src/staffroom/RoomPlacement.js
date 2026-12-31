// All solid furniture collision tests live in the floor's unprojected U/V
// plane; screen rectangles overlap normally in an isometric room.
import { furnitureAnchor } from './IsoRoomGeometry.js?v=1.3.3';
const MIN_INTERSECTION=.045;
export function furnitureRect(level,slot,id,turn=0){
  if(slot?.kind!=='floor'||!id||id==='rug')return null;
  const a=furnitureAnchor(level,slot.col,slot.row,id,turn),f=a.footprint;
  if(!f)return null;
  return {u0:a.u+f.uMin,u1:a.u+f.uMax,v0:a.v+f.vMin,v1:a.v+f.vMax};
}
export function intersects(a,b){
  return Boolean(a&&b&&Math.min(a.u1,b.u1)-Math.max(a.u0,b.u0)>MIN_INTERSECTION&&Math.min(a.v1,b.v1)-Math.max(a.v0,b.v0)>MIN_INTERSECTION);
}
export function solidEntries(room,slots){
  return slots.filter(s=>s.kind==='floor'&&room.placements[s.id]&&room.placements[s.id]!=='rug')
    .map(slot=>({slot,id:room.placements[slot.id],turn:room.rotations?.[slot.id]??0,rect:furnitureRect(room.level,slot,room.placements[slot.id],room.rotations?.[slot.id]??0)}));
}
export function conflicts(room,slots,changed=null){
  const entries=solidEntries(room,slots),pairs=[];
  for(let i=0;i<entries.length;i++)for(let j=i+1;j<entries.length;j++){
    const a=entries[i],b=entries[j];
    if(changed&&!changed.has(a.slot.id)&&!changed.has(b.slot.id))continue;
    if(intersects(a.rect,b.rect))pairs.push([a.slot.id,b.slot.id]);
  }
  return pairs;
}
// Repair a legacy room without deleting any piece, changing rotations, or
// altering the wall/rug layers. Prefer to keep unaffected furniture fixed,
// then try a bounded complete-room search. A failed search leaves it intact.
export function planRepair(room,slots){
  const all=solidEntries(room,slots),pairs=conflicts(room,slots);
  if(!pairs.length)return {placements:{...room.placements},rotations:{...room.rotations},moved:0};
  const conflicted=new Set(pairs.flat()),open=slots.filter(s=>s.kind==='floor');
  const distance=(a,b)=>Math.abs(a.col-b.col)+Math.abs(a.row-b.row);
  const area=e=>e.rect?(e.rect.u1-e.rect.u0)*(e.rect.v1-e.rect.v0):0;
  // Precompute every legal candidate once; no drawing or persistence here.
  const makeCandidates=e=>open.map(slot=>({slot,rect:furnitureRect(room.level,slot,e.id,e.turn)}))
    .sort((a,b)=>distance(a.slot,e.slot)-distance(b.slot,e.slot)||a.slot.row-b.slot.row||a.slot.col-b.slot.col);
  const tryPlan=(fixed,move)=>{
    const used=new Set(fixed.map(e=>e.slot.id)),placed=fixed.map(e=>({slot:e.slot,rect:e.rect,e}));
    const items=move.slice().sort((a,b)=>area(b)-area(a)||a.slot.id.localeCompare(b.slot.id)).map(e=>({e,candidates:makeCandidates(e)}));
    let budget=18000;
    function search(i){
      if(i===items.length)return true;
      if(--budget<=0)return false;
      const {e,candidates}=items[i];
      for(const c of candidates){
        if(budget<=0)return false;
        if(used.has(c.slot.id)||placed.some(p=>intersects(p.rect,c.rect)))continue;
        used.add(c.slot.id);placed.push({...c,e});
        if(search(i+1))return true;
        placed.pop();used.delete(c.slot.id);
      }
      return false;
    }
    return search(0)?placed:null;
  };
  let result=tryPlan(all.filter(e=>!conflicted.has(e.slot.id)),all.filter(e=>conflicted.has(e.slot.id)));
  if(!result)result=tryPlan([],all);
  if(!result)return null;
  const placements={...room.placements},rotations={...room.rotations};
  for(const e of all){delete placements[e.slot.id];delete rotations[e.slot.id];}
  let moved=0;
  for(const p of result){placements[p.slot.id]=p.e.id;rotations[p.slot.id]=p.e.turn;if(p.slot.id!==p.e.slot.id)moved++;}
  return {placements,rotations,moved};
}
