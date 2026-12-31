// Wall-space coordinates: s follows the wall horizontally; z is elevation.
// These are also the painted fixture rectangles, so placement and art agree.
import { roomSize } from './RoomDimensions.js';
import { WALL_ART } from './StaffRoomAssets.js?v=1.3.3';
export function wallFixtures(level){
 const n=roomSize(level);
 return [
  {side:'left',key:'window',s:.22,w:Math.min(n-.70,3.20),z:.94,h:.92},
  {side:'left',key:'pipe',s:.08,w:n-.16,z:1.86,h:.10},
  {side:'right',key:'pipe',s:.15,w:n-.30,z:1.73,h:.18},
  {side:'right',key:'pendant',s:.43,w:.50,z:1.17,h:.59},
  {side:'right',key:'pendant',s:n-.73,w:.46,z:1.12,h:.60}
 ];
}
// Preserve all lower slot IDs. The slim strip next to the window supports a
// clock in the initial room; expansion adds normal-width upper wall sites.
export function wallMount(slot,level){
 if(!slot||slot.kind!=='wall'||slot.col>=roomSize(level))return null;
 const upper=slot.tier==='upper',n=roomSize(level);
 // Upper right sites occupy the space between pendant lamps. Their IDs
 // and horizontal centers remain stable as the outer lamp moves on expansion.
 if(upper&&slot.side==='right'){
  if(slot.col<1||slot.col>=n-1)return null;
  const center=slot.col+.5;
  return {side:slot.side,center,s:center-.44,w:.88,z:1.075,h:.61,itemZ:1.11,n};
 }
 const center=upper&&slot.col===3?3.70:slot.col+.5;
 const width=upper&&slot.col===3?.56:.88;
 return {side:slot.side,center,s:center-width/2,w:width,z:upper?1.10:slot.side==='left'?.34:.39,h:upper?.65:.64,itemZ:upper?1.17:slot.side==='left'?.37:.47,n};
}
export function wallItemRect(slot,level,id){
 const m=wallMount(slot,level),a=WALL_ART[id];if(!m||!a)return null;
 return {side:m.side,s:m.center-a.width/2,w:a.width,z:m.itemZ,h:a.height};
}
export function wallOverlap(a,b,margin=.015){
 return !!(a&&b&&a.side===b.side&&a.s < b.s+b.w+margin&&a.s+a.w+margin>b.s&&a.z < b.z+b.h+margin&&a.z+a.h+margin>b.z);
}
export function canHang(slot,level,id){
 const m=wallMount(slot,level),a=wallItemRect(slot,level,id);
 if(!m||!a||a.s<m.s-.001||a.s+a.w>m.s+m.w+.001||a.s<.025||a.s+a.w>m.n-.025||a.z<.08||a.z+a.h>1.93)return false;
 return !wallFixtures(level).some(f=>wallOverlap(a,f));
}
