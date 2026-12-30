// Rotate a furniture footprint around the center of its tile. Four cardinal
// directions are generated from one original 2D projected construction;
// volume, highlights and each decorative feature turn together.
export function rotateFootprint(x,y,w,d,turns=0){
 const t=((Math.round(turns)%4)+4)%4;
 switch(t){
 case 1:return {x:1-y-d,y:x,w:d,d:w};
 case 2:return {x:1-x-w,y:1-y-d,w,d};
 case 3:return {x:y,y:1-x-w,w:d,d:w};
 default:return {x,y,w,d};
 }
}
export function orderFurnitureParts(parts,turns){
 return parts.map((p,i)=>({...p,...rotateFootprint(p.x,p.y,p.w,p.d,turns),i})).sort((a,b)=>{
  // Layers have explicit overrides when a part must sit over another (e.g.
  // tabletop accessories). Within a layer, paint the far pieces first.
  const za=a.layer??0,zb=b.layer??0;
  if(za!==zb)return za-zb;
  const da=a.x+a.y+(a.w+a.d)/2+a.z*.08,db=b.x+b.y+(b.w+b.d)/2+b.z*.08;
  return da-db||a.i-b.i;
 });
}
