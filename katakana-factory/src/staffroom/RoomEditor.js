import { FURNITURE, ROOM_SLOTS, slotOpen, slotInfo, furniture, rotationAt, ownedAvailable,
  addFurniture, moveFurniture, removeFurniture, rotateFurniture, purchaseAndPlace, exampleRoom,
  repairRoom, buyExpansion } from './StaffRoomState.js?v=1.4.0';
import { THEMES, unlockedTheme, themeAvailable, placeThemeFurniture, removeThemeFurniture,
  clearThemeLayout, restoreThemeLayout } from './ThemeRoomCatalog.js?v=1.3.0';

const stale=room=>({ok:false,room,message:'へやが かわったよ。もういちど えらんでね。'});
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const ok=room=>({ok:true,room});
export const roomName=id=>id==='home'?'スタッフルーム':THEMES[id].name;
export const available=(state,id,type)=>id==='home'?ownedAvailable(state,type):themeAvailable(state,id,type);
export function layout(state,id){
  if(id!=='home')return state.themeRooms[id].placements;
  const {level,placements,rotations}=state;
  return {level,placements,rotations};
}
export function undoLayout(state,id,{before,after}){
  if(!same(layout(state,id),after))return stale(state);
  if(id!=='home')return restoreThemeLayout(state,id,after,before);
  const next={...state,placements:before.placements,rotations:before.rotations};
  if(before.level!==state.level||Object.values(before.placements).some(type=>ownedAvailable(next,type)<0))return stale(state);
  return ok(next);
}

// The quote never authorizes a later charge for an item selected from storage.
export function editRoom(state,id,expected,action,p,target,entry,date=new Date()){
  const home=id==='home';
  if(!same(layout(state,id),layout(expected,id))||(!home&&!unlockedTheme(state,id)))return stale(state);
  switch(action){
    case 'undo':return entry?undoLayout(state,id,entry):stale(state);
    case 'clear':return home?ok({...state,placements:{},rotations:{}}):clearThemeLayout(state,id);
    case 'expand':return home&&expected.wallet===state.wallet?buyExpansion(state):stale(state);
    case 'repair':return home?repairRoom(state):stale(state);
    case 'store':return home?removeFurniture(state,p.key):removeThemeFurniture(state,id,p.key);
    case 'rotate':return home?rotateFurniture(state,p.key):placeThemeFurniture(state,id,target,{existing:true});
    case 'move':return home?moveFurniture(state,p.key,target.slot):placeThemeFurniture(state,id,target,{existing:true});
    case 'place':
      if(p?.kind!=='new'||!target||target.type!==p.type||target.key!==p.key||target.rot!==p.rot||
          (available(state,id,p.type)>0)!==p.free||(!p.free&&state.wallet!==expected.wallet))return stale(state);
      return home?purchaseAndPlace(state,p.type,target.slot,date,p.rot):placeThemeFurniture(state,id,target);
    default:return stale(state);
  }
}

export class RoomEditor {
  constructor(storage,id,model){
    this.storage=storage;this.id=id;this.model=model;this.home=id==='home';
    this.items=this.home?FURNITURE:Object.entries(THEMES[id].items).map(([id,t])=>({id,label:t.name,price:t.price,kind:'floor',category:t.w*t.h>=2?'large':'small'}));
    this.viewing=false;this.history=[];this.state=storage.read();this.reset();
  }
  get locked(){return !this.home&&!unlockedTheme(this.state,this.id)}
  stock(type){return available(this.state,this.id,type)}
  item(type){return this.items.find(t=>t.id===type)}
  reset(){this.selection=null;this.target=null;this.positions=[];this.rug=false}
  refresh(){this.reset();this.history=[];this.state=this.storage.read();this.sample=this.locked}
  showSample(value){
    this.reset();this.sample=this.locked||value;
    if(this.sample)this.example=this.home?exampleRoom():this.model.example();
  }
  get room(){return this.sample?this.example:this.home?this.state:this.state.themeRooms[this.id].placements}
  objects(){
    if(!this.home)return this.room;
    return Object.entries(this.room.placements).map(([slot,type])=>({key:slot,type,slot,rot:rotationAt(this.room,slot)}));
  }
  setViewing(value){
    if(this.busy||this.selection||this.rug||this.disposed)return false;
    this.viewing=!!value;return true;
  }
  choose(type,existing){
    this.reset();
    if(this.viewing||this.sample||this.locked)return false;
    const free=this.stock(type)>0;
    if(!existing&&(!free&&this.item(type).price>this.state.wallet))return false;
    this.selection=existing?{...existing,kind:'move'}:{key:crypto.randomUUID(),type,kind:'new',rot:0,free};
    this.findPositions(existing);
    return true;
  }
  findPositions(preferred){
    const {type,key,rot}=this.selection, list=[];
    if(this.home){
      const add=slot=>({key,type,rot,slot:slot.id});
      for(const s of ROOM_SLOTS)if(slotOpen(s,this.state.level)&&s.kind===furniture(type).kind)list.push(add(s));
    }else{
      const [w,h]=this.model.dims(type,rot);
      for(let u=0;u<=8-w;u++)for(let v=0;v<=8-h;v++)list.push({key,type,rot,u,v});
    }
    const distance=p=>this.home?Math.abs(slotInfo(p.slot).row-2)+Math.abs(slotInfo(p.slot).col-1):Math.abs(p.u-3)+Math.abs(p.v-3);
    this.positions=list.map(p=>({p,valid:this.can(p)})).sort((a,b)=>distance(a.p)-distance(b.p));
    this.target=preferred||this.positions.find(x=>x.valid)?.p||list[0]||null;
  }
  can(p){
    if(!p||!this.selection)return false;
    const {kind,key,type,rot}=this.selection;
    if(!this.home)return this.model.validate(p,this.room,kind==='move'?key:null);
    return (kind==='move'?moveFurniture(this.state,key,p.slot):addFurniture(this.state,type,p.slot,rot)).ok;
  }
  async commit(action,target=this.target){
    if(this.viewing||this.busy||this.sample||this.locked||this.disposed)return;
    const p=this.selection,expected=this.state,entry=this.history.at(-1);
    this.busy=true;
    try{
      const result=await this.storage.change(current=>{
        if(this.viewing||this.disposed||this.sample||p!==this.selection||expected!==this.state)return stale(current);
        return editRoom(current,this.id,expected,action,p,target,entry);
      });
      if(this.disposed||expected!==this.state)return;
      this.state=result.room;this.reset();
      const before=layout(expected,this.id),after=layout(this.state,this.id);
      if(!result.ok){
        if(!same(before,after)||action==='undo')this.history=[];
      }else if(action==='undo')this.history.pop();
      else if(action==='expand')this.history=[];
      else if(!same(before,after)){
        this.history.push({before,after});
        if(this.history.length>50)this.history.shift();
      }
      return {...result,spent:expected.wallet-this.state.wallet};
    }finally{this.busy=false}
  }
}
