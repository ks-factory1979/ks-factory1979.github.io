(function(){
 "use strict";
 const app=window.MapSymbolNinja=window.MapSymbolNinja||{};
 const entries=[
  ['cushion','座布団',10,1,1],['fan','扇飾り',15,78,65,'wall'],
  ['lantern','行灯',20,1,1],['scroll','掛け軸',25,37,105,'wall'],
  ['bonsai','盆栽',30,1,1],['painting','風景画',35,80,60,'wall'],
  ['table','お茶の座卓',40,2,1],['futon','ふとん',45,2,1],
  ['shelf','巻物棚',55,2,1],['chest','和だんす',65,2,1],['hearth','囲炉裏',100,2,2]
 ];
 const items=Object.freeze(Object.fromEntries(entries.map(([id,name,price,w,h,kind='floor'])=>[id,Object.freeze({id,name,price,w,h,kind,limit:kind==='wall'?3:9})])));
 const walls={left:[82,124],right:[86,126],alcove:[115,133]};
 const reserved=[{u:0,v:0,w:2,h:1},{u:0,v:1,w:1,h:1}];
 const starter=()=>({inventory:Object.fromEntries(Object.keys(items).map(id=>[id,id==='cushion'?1:0])),layout:[{key:'starter-cushion',type:'cushion',u:3,v:3,rot:0}]});
 const int=n=>Number.isSafeInteger(n)&&n>=0;
 const rect=p=>{let {w,h}=items[p.type];if(p.rot%2)[w,h]=[h,w];return {u:p.u,v:p.v,w,h}};
 const overlaps=(a,b)=>a.u<b.u+b.w&&a.u+a.w>b.u&&a.v<b.v+b.h&&a.v+a.h>b.v;
 function layout(value,inventory){
  if(!Array.isArray(value)||value.length>67)return null;
  const good=[],keys=new Set(),used={};
  for(const p of value){
   if(!p||typeof p!=='object'||!Object.hasOwn(items,p.type)||typeof p.key!=='string'||!p.key.length||p.key.length>100||keys.has(p.key)||!int(p.rot)||p.rot>3)return null;
   const d=items[p.type]; keys.add(p.key);used[p.type]=(used[p.type]||0)+1;
   if(used[p.type]>inventory[p.type])return null;
   let q={key:p.key,type:p.type,rot:p.rot};
   if(d.kind==='wall'){
    if(!Object.hasOwn(walls,p.wall)||d.w>walls[p.wall][0]||d.h>walls[p.wall][1]||good.some(x=>x.wall===p.wall)||p.rot!==0)return null;
    q.wall=p.wall;if(p.elevation!==undefined){if(!int(p.elevation)||p.elevation>2)return null;q.elevation=p.elevation}
   }else if(p.platform!==undefined){
    if(!['bonsai','lantern'].includes(p.type)||!['alcove-left','alcove-right'].includes(p.platform)||good.some(x=>x.platform===p.platform))return null;
    q.platform=p.platform;
   }else{
    if(!int(p.u)||!int(p.v))return null;
    Object.assign(q,{u:p.u,v:p.v});const r=rect(q);
    if(r.u+r.w>8||r.v+r.h>8||reserved.some(s=>overlaps(r,s))||good.some(x=>items[x.type].kind==='floor'&&!x.platform&&overlaps(r,rect(x))))return null;
   }
   good.push(q);
  }
  return good;
 }
 function validate(raw){
  if(!raw||!raw.inventory||typeof raw.inventory!=='object'||Array.isArray(raw.inventory)||Object.keys(raw.inventory).length!==entries.length)return null;
  const inventory={};for(const id of Object.keys(items)){const count=raw.inventory[id];if(!Object.hasOwn(raw.inventory,id)||!int(count)||count>items[id].limit)return null;inventory[id]=count}
  const normalized=layout(raw.layout,inventory);return normalized===null?null:{inventory,layout:normalized};
 }
 app.HideoutCatalog=Object.freeze({items,starter,validate,layout});
})();
