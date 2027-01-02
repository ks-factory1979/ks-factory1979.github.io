// Public economy and layout persistence. One shared, versioned document.
export const STAFFROOM_STORAGE_KEY = 'katakana-factory-staffroom-public-v1';
import { emptyThemes, normalizeThemes, unlockedSince } from './ThemeRoomCatalog.js?v=1.3.0';
import { MAX_ROOM_LEVEL, roomSize } from './RoomDimensions.js';
import { seasonalActive, SEASONAL_CATALOG } from './SeasonalCatalog.js?v=1.3.3';
import { conflicts, planRepair } from './RoomPlacement.js?v=1.3.3';
import { canHang, wallItemRect, wallOverlap } from './WallPlacement.js?v=1.3.3';
export { MAX_ROOM_LEVEL, roomSize };
export const FURNITURE = Object.freeze([
  {id:'sofa', label:'ソファ', kind:'floor', price:1400, category:'lounge'},
  {id:'armchair', label:'アームチェア', kind:'floor', price:950, category:'lounge'},
  {id:'coffee', label:'ローテーブル', kind:'floor', price:650, category:'lounge'},
  {id:'rug', label:'ラグ', kind:'rug', price:600, category:'lounge'},
  {id:'lamp', label:'フロアライト', kind:'floor', price:700, category:'lounge'},
  {id:'plant', label:'うえき', kind:'floor', price:450, category:'lounge'},
  {id:'radio', label:'ラジオだな', kind:'floor', price:1200, category:'lounge'},
  {id:'chair', label:'イス', kind:'floor', price:350, category:'work'},
  {id:'desk', label:'デスク', kind:'floor', price:800, category:'work'},
  {id:'locker', label:'ロッカー', kind:'floor', price:1000, category:'work'},
  {id:'vending', label:'じはんき', kind:'floor', price:1700, category:'work'},
  {id:'bookshelf', label:'ほんだな', kind:'floor', price:1100, category:'work'},
  {id:'clock', label:'とけい', kind:'wall', price:300, category:'work'},
  {id:'poster', label:'ポスター', kind:'wall', price:200, category:'work'},
  {id:'notice', label:'けいじばん', kind:'wall', price:400, category:'work'}
,...SEASONAL_CATALOG.map(item=>({...item,kind:item.kind??'floor',price:item.price??950,category:item.category??'lounge'}))
].map(Object.freeze));
const byId = new Map(FURNITURE.map(item=>[item.id,item]));
export function furniture(id){return byId.get(id);}
// Six by six isometric floor and two visible rear walls. Old f0-0 / w0
// placement IDs remain valid; expansion preserves furniture and save schema.
export const ROOM_SLOTS = Object.freeze([
  ...Array.from({length:6},(_,col)=>({id:'w'+col,kind:'wall',side:'left',col,row:0})),
  ...Array.from({length:6},(_,col)=>({id:'wr'+col,kind:'wall',side:'right',col,row:0})),
  ...[3,4,5].map(col=>({id:'wu'+col,kind:'wall',side:'left',tier:'upper',col,row:0})),
  ...[1,2,3,4].map(col=>({id:'wru'+col,kind:'wall',side:'right',tier:'upper',col,row:0})),
  ...Array.from({length:6},(_,row)=>Array.from({length:6},(_,col)=>({id:'f'+row+'-'+col,kind:'floor',col,row}))).flat(),
  ...Array.from({length:6},(_,row)=>Array.from({length:6},(_,col)=>({id:'r'+row+'-'+col,kind:'rug',col,row}))).flat()
].map(Object.freeze));
const bySlot = new Map(ROOM_SLOTS.map(slot=>[slot.id,slot]));
export function slotInfo(id){return bySlot.get(id);}
export function slotOpen(slot,level){return Boolean(slot&&slot.col<roomSize(level)&&slot.row<roomSize(level)&&!(slot.kind==='wall'&&slot.side==='right'&&slot.tier==='upper'&&slot.col>=roomSize(level)-1));}
export function defaultRoom(){return {schemaVersion:2,level:MAX_ROOM_LEVEL,placements:{},rotations:{},wallet:0,inventory:{},receipts:{},lifetimeEarned:0,themeRooms:emptyThemes()};}
export const EXPANSION_PRICE={1:1600,2:3000};
export function ownedAvailable(room,id){return (room.inventory?.[id]??0)-Object.values(room.placements).filter(i=>i===id).length;}
export function forSale(id,date=new Date()){return !SEASONAL_CATALOG.some(v=>v.id===id)||seasonalActive(date)?.id===id;}
export function purchaseAndPlace(room,id,slotId,date=new Date(),turn=0){
 const item=furniture(id);if(!item)return fail(room,'かぐが みつからないよ。');
 const stored=ownedAvailable(room,id)>0;
 if(!stored&&(!forSale(id,date)||room.wallet<item.price))return fail(room,forSale(id,date)?'おかねが たりないよ。':'はんばいきかんが おわったよ。');
 const result=addFurniture(room,id,slotId,turn);if(!result.ok)return result;
 if(stored)return result;
 return ok({...result.room,wallet:room.wallet-item.price,inventory:{...room.inventory,[id]:(room.inventory[id]??0)+1}},item.label+'を かって おいたよ！');
}
export function buyExpansion(room){const price=EXPANSION_PRICE[room.level];if(!price)return fail(room,'おへやは さいだいサイズだよ。');if(room.wallet<price)return fail(room,'おかねが たりないよ。');const result=expandRoom(room);return ok({...result.room,wallet:room.wallet-price},result.message);}
export function creditRun(room,session){
 const id=session?.runId;
 if(!id||session.mode!=='normal'||session.recordEligible!==true||session.clockManipulated||session.seed!==null||session.ended!==true||session.config?.durationMs!==60000||!session.attempted||!(session.realElapsed>=59900))return fail(room,'おしごとを さいごまで しよう！');
 if(Object.hasOwn(room.receipts,id))return {ok:true,room,message:'うけとりずみ',amount:room.receipts[id]};
 const money=session.score.summary().money;if(!Number.isSafeInteger(money)||money<0||money>1500)return fail(room,'けっかを かくにんできません。');
 const amount=money+200;const next={...room,wallet:room.wallet+amount,receipts:{...room.receipts,[id]:amount},lifetimeEarned:room.lifetimeEarned+amount};return {...ok(next,'おかねを うけとったよ！'),amount,unlocked:unlockedSince(room,next)};
}
export function normalizeRoom(value){
  if (!value || ![1,2].includes(value.schemaVersion) || !Number.isInteger(value.level) || value.level<1 || value.level>MAX_ROOM_LEVEL ||
      !value.placements || typeof value.placements!=='object' || Array.isArray(value.placements)) throw Error('保存データの形式がちがいます。');
  const placements={}, rotations={};
  for(const [slotId,itemId] of Object.entries(value.placements)){
    const oldSlot=slotInfo(slotId),item=furniture(itemId);
    // Backward compatibility: old rugs occupied f-slots. Retain the exact
    // coordinates and move only their storage key to the separate rug layer.
    const targetId=item?.kind==='rug'&&oldSlot?.kind==='floor'?'r'+oldSlot.row+'-'+oldSlot.col:slotId;
    const slot=slotInfo(targetId);
    if(!slotOpen(slot,value.level)||!item||item.kind!==slot.kind||Object.hasOwn(placements,targetId))throw Error('配置を読み込めません。');
    placements[targetId]=itemId;
    if(slot.kind!=='wall')rotations[targetId]=rotationAt(value,slotId);
  }
  for(const key of ['inventory','receipts','rotations']){
    if(key in value&&(!value[key]||typeof value[key]!=='object'||Array.isArray(value[key])))throw Error('保存形式が違います。');
  }
  if(value.schemaVersion===2&&Object.values(value.rotations??{}).some(turn=>!Number.isInteger(turn)||turn<0||turn>3))throw Error('家具の向きが違います。');
  if(value.schemaVersion===2&&(!Number.isSafeInteger(value.wallet)||!value.inventory||!value.receipts))throw Error('保存が不完全です。');
  const wallet=value.wallet??0, inventory={...(value.inventory??{})},receipts={...(value.receipts??{})};
  if(!Number.isSafeInteger(wallet)||wallet<0||Object.entries(inventory).some(([id,n])=>!furniture(id)||!Number.isSafeInteger(n)||n<0)||Object.entries(receipts).some(([id,n])=>!id||!Number.isSafeInteger(n)||n<200||n>1700))throw Error('保存データの形式がちがいます。');
  for(const id of new Set(Object.values(placements))){const n=Object.values(placements).filter(i=>i===id).length;if((inventory[id]??0)<n) inventory[id]=n;}
  const receiptTotal=Object.values(receipts).reduce((n,amount)=>n+amount,0);
  // Schema 1 receipts record every genuine payday. A legacy save lacking
  // receipts may already own furniture; estimate a minimum accumulated total
  // once from its actual wallet + paid purchases and expansions, without
  // crediting any money. Schema 2 stores the monotonic earned total explicitly.
  const spent=Object.entries(inventory).reduce((n,[id,count])=>n+furniture(id).price*count,0)+(value.level>=2?EXPANSION_PRICE[1]:0)+(value.level>=3?EXPANSION_PRICE[2]:0);
  const lifetimeEarned=value.schemaVersion===1?Math.max(receiptTotal,wallet+spent):value.lifetimeEarned;
  if(!Number.isSafeInteger(lifetimeEarned)||lifetimeEarned<0||lifetimeEarned<receiptTotal)throw Error('保存データの形式がちがいます。');
  const themeRooms=value.schemaVersion===1&&value.themeRooms===undefined?emptyThemes():normalizeThemes(value.themeRooms);
  return {schemaVersion:2, level:value.level, placements, rotations, wallet, inventory, receipts,lifetimeEarned,themeRooms};
}
// Existing schema-1 rooms have no rotation map. Invalid/missing values
// normalize to the original facing. A rotation belongs to a placed floor item.
export function rotationAt(room,slotId){
  const r=room.rotations?.[slotId];
  return Number.isInteger(r)&&r>=0&&r<4?r:0;
}
const ok=(room,message)=>({ok:true,room,message});
const fail=(room,message)=>({ok:false,room,message});
const overlapMessage='ほかの かぐと ぶつかるよ。べつの ばしょを えらんでね。';
const openSlots=room=>ROOM_SLOTS.filter(s=>slotOpen(s,room.level));
const wallBlockedMessage='まどや ランプ、ほかの かぐに かさならない ばしょを えらんでね。';
function legalWall(room,slot,id){
 if(!canHang(slot,room.level,id))return false;
 const rect=wallItemRect(slot,room.level,id);
 return !Object.entries(room.placements).some(([other,otherId])=>other!==slot.id&&wallOverlap(rect,wallItemRect(slotInfo(other),room.level,otherId)));
}
export function roomConflicts(room){return conflicts(room,openSlots(room));}
function changedConflicts(room,ids){return conflicts(room,openSlots(room),new Set(ids)).length>0;}
export function repairRoom(room){
  const plan=planRepair(room,openSlots(room));
  if(!plan)return fail(room,'すべては うまく おけなかったよ。へやを ひろげるか、かぐを すこし しまってね。');
  const next={...room,placements:plan.placements,rotations:plan.rotations};
  if(roomConflicts(next).length)return fail(room,'かぐを せいりできませんでした。');
  return ok(next,plan.moved?plan.moved+'こ の かぐを うごかして、かさなりを なおしたよ！':'かぐは かさなって いないよ。');
}
export function addFurniture(room,itemId,slotId,turn=0){
  if(!Number.isInteger(turn)||turn<0||turn>3)return fail(room,"むきを えらびなおしてね。");
  const item=furniture(itemId),slot=slotInfo(slotId);
  if(!item||!slotOpen(slot,room.level))return fail(room,'ひろげた おへやの マスを えらんでね。');
  if(item.kind!==slot.kind)return fail(room,item.kind==='wall'?'かべの マスに おいてね。':'ゆかの マスに おいてね。');
  if(room.placements[slotId])return fail(room,'ここには かぐが あるよ。べつの マスを えらんでね。');
  const next={...room,placements:{...room.placements,[slotId]:itemId},rotations:item.kind!=='wall'?{...room.rotations,[slotId]:turn}:{...room.rotations}};
  if(item.kind==='floor'&&changedConflicts(next,[slotId]))return fail(room,overlapMessage);
  if(item.kind==='wall'&&!legalWall(next,slot,itemId))return fail(room,wallBlockedMessage);
  return ok(next,item.label+'を おいたよ！');
}
export function moveFurniture(room,fromId,toId){
  const item=furniture(room.placements[fromId]),from=slotInfo(fromId),to=slotInfo(toId);
  if(!item||!slotOpen(from,room.level)||!slotOpen(to,room.level))return fail(room,'ひろげた おへやの マスを えらんでね。');
  if(fromId===toId)return ok(room,item.label+'を えらんだよ。');
  if(item.kind!==to.kind)return fail(room,item.kind==='wall'?'かべの マスに おいてね。':'ゆかの マスに おいてね。');
  const placements={...room.placements},other=placements[toId];
  placements[toId]=item.id;
  if(other)placements[fromId]=other;else delete placements[fromId];
  const rotations={...room.rotations};
  if(item.kind!=='wall'){
    rotations[toId]=rotationAt(room,fromId);
    if(other)rotations[fromId]=rotationAt(room,toId);else delete rotations[fromId];
  }
  const next={...room,placements,rotations};
  if(item.kind==='floor'&&changedConflicts(next,[fromId,toId]))return fail(room,overlapMessage);
  if(item.kind==='wall'&&(!legalWall(next,to,item.id)||(other&&!legalWall(next,from,other))))return fail(room,wallBlockedMessage);
  return ok(next,other?'かぐを いれかえたよ！':item.label+'を うごかしたよ！');
}
export function removeFurniture(room,slotId){
  const item=furniture(room.placements[slotId]);
  if(!item)return fail(room,'しまう かぐを えらんでね。');
  const placements={...room.placements};delete placements[slotId];
  const rotations={...room.rotations};delete rotations[slotId];
  return ok({...room,placements,rotations},item.label+'を しまったよ。');
}
export function rotateFurniture(room,slotId){
  const item=furniture(room.placements[slotId]);
  if(!item||item.kind==='wall'||!slotOpen(slotInfo(slotId),room.level))return fail(room,'ゆかの かぐを えらんでね。');
  const next=(rotationAt(room,slotId)+1)%4;
  const rotated={...room,rotations:{...room.rotations,[slotId]:next}};
  if(item.kind==='floor'&&changedConflicts(rotated,[slotId]))return fail(room,'その むきでは ほかの かぐと ぶつかるよ。');
  return ok(rotated,item.label+'の むきを かえたよ！');
}
export function expandRoom(room){
  if(room.level>=MAX_ROOM_LEVEL)return fail(room,'おへやは さいだいサイズだよ。');
  return ok({...room,level:room.level+1},'おへやが ひろくなったよ！');
}

// Validate the original slots and calculate legacy earnings at the paid
// level first. The free upgrade is persisted only by a successful game save.
function playableRoom(value){
  const room=normalizeRoom(value);
  room.level=MAX_ROOM_LEVEL;
  return room;
}

// A failed read/write never awards money or installs a proposed layout in memory.
export class StaffRoomStorage {
  constructor(backend=()=>localStorage){this.backend=backend;this.memory=defaultRoom();this.warning='';}
  read(){
    try{
      const raw=this.backend().getItem(STAFFROOM_STORAGE_KEY);
      this.memory=raw==null?defaultRoom():playableRoom(JSON.parse(raw));
      this.warning='';
    }catch{this.warning='きろくを よめないよ。ほぞんは おやすみ中。';}
    return structuredClone(this.memory);
  }
  async change(operation){
    const failed=()=>({ok:false,room:structuredClone(this.memory),message:this.warning,warning:this.warning});
    const writeFailure=()=>{
      this.warning='ほぞんできなかったよ。もう一度 ためしてね。';
      return failed();
    };
    const commit=()=>{
      const current=this.read();
      if(this.warning)return failed();
      const result=operation(current);
      if(!result.ok)return result;
      const next=playableRoom(result.room);
      try{this.backend().setItem(STAFFROOM_STORAGE_KEY,JSON.stringify(next))}catch{return writeFailure()}
      this.memory=next;
      return {...result,room:structuredClone(next),warning:''};
    };
    try{
      const locks=globalThis.navigator?.locks;
      return locks?.request?await locks.request(STAFFROOM_STORAGE_KEY,commit):commit();
    }catch{return writeFailure()}
  }
}

// The approved concept in a separate read-only room. This must never modify
// the player's trial placement data, even when they open or close it.
export function exampleRoom(){
 const sample=normalizeRoom({schemaVersion:1,level:3,
  placements:{
    'f2-0':'sofa','f4-0':'armchair','r3-1':'rug','f4-1':'coffee','f0-0':'lamp','f5-0':'plant',
    'f0-2':'desk','f2-3':'chair','f0-4':'locker','f0-5':'bookshelf','f2-5':'vending',
    'f3-4':'radio','f4-5':'plant','w4':'poster','wr2':'clock','wr3':'notice'
  },rotations:{'f2-0':1,'f4-0':2,'r3-1':0,'f4-1':0,'f0-0':1,'f5-0':0,'f0-2':0,'f2-3':2,'f0-4':0,'f0-5':0,'f2-5':1,'f3-4':1,'f4-5':0}});
 const repaired=repairRoom(sample);return repaired.ok?repaired.room:sample;
}
