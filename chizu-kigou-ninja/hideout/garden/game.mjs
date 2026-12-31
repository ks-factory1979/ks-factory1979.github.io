import {setupBgm} from '../bgm.mjs?v=060';
import {KEY,N,ITEMS,BLOCKED,project,dims,rect,validate,example,normalize,center,floorQuad,candidate} from './model.mjs?v=082';
import {plan} from './alignment.mjs?v=082';
const ALCOVE_ITEMS=[];const WALL_LEVELS=[];const wallLevel=()=>0;
import {updateRoomLinks} from '../rooms-link.mjs?v=080';
const ROOM='garden';
const $=id=>document.getElementById(id);
setupBgm({button:$('bgm-toggle')});
const clone=x=>JSON.parse(JSON.stringify(x));
const economy=new MapSymbolNinja.EconomyManager({development:false});
const catalog=MapSymbolNinja.HideoutRooms.rooms[ROOM].items;
let state=economy.getState(),placements=clone(state.hideoutRooms[ROOM].layout),history=[],selection=null,currentTab='floor',scene=null,busy=false,purchaseId=null;
const say=t=>$('message').textContent=t;
const available=type=>state.hideoutRooms[ROOM].inventory[type]-placements.filter(p=>p.type===type).length;
const healthy=()=>!state.problem&&!state.checking&&MapSymbolNinja.HideoutRooms.unlocked(ROOM,state.rewardReceipts);
const blocked=()=>busy||!healthy();
function refresh(s,external=false){
 const changed=JSON.stringify(placements)!==JSON.stringify(s.hideoutRooms[ROOM].layout);
 state=s;placements=clone(s.hideoutRooms[ROOM].layout);
 if(external&&changed){history=[];selection=null;scene?.drawObjects();scene?.updateGuide(null);say('ほかの画面で保存された配置に更新したよ。')}
 if(selection?.kind==='new'&&available(selection.type)<=0)selection=null;
 if(selection?.kind==='move'&&!placements.some(p=>p.key===selection.key))selection=null;
 $('wallet').textContent='小判 '+state.wallet+'枚';
 const total=MapSymbolNinja.HideoutRooms.total(state.rewardReceipts);
 updateRoomLinks(state);
 const unlocked=MapSymbolNinja.HideoutRooms.unlocked(ROOM,state.rewardReceipts);
 $('room-locked').hidden=unlocked;
 $('lock-description').textContent='累計獲得 '+total+' / '+MapSymbolNinja.HideoutRooms.rooms[ROOM].threshold+'枚。あと'+Math.max(0,MapSymbolNinja.HideoutRooms.rooms[ROOM].threshold-total)+'枚で解放！';
 $('earned').textContent='累計獲得：'+total+'枚';
 $('save-note').textContent=state.problem?'保存を確認してね':state.checking?'保存確認中':busy?'保存中…':'自動保存';
 if(external&&state.problem)say('記録を安全に保存できないため購入・配置を止めているよ。画面を開き直してね。');
 if(scene)buildCards();
}
economy.subscribe(s=>{if(!busy)refresh(s,true)});
economy.checkAvailability().then(s=>{if(!busy)refresh(s,true)});
refresh(state);
function lockedMessage(){if(!MapSymbolNinja.HideoutRooms.unlocked(ROOM,state.rewardReceipts)){say('修行で小判を集めて解放しよう！');return}say(state.problem?'記録を安全に保存できないよ。画面を開き直してね。':'保存を確認中だよ。少し待ってね。')}
async function commit(next,msg,{record=true}={}){
 if(blocked()){lockedMessage();return false}
 const ok=normalize(next);if(!ok){say('置けないよ。空いているところを選んでね。');return false}
 const before=clone(placements);busy=true;updateUI();
 const result=await economy.setRoomLayout(ROOM,ok,state.revision);
 busy=false;refresh(result.state||economy.getState());
 const success=['placed','unchanged'].includes(result.status)&&result.persisted;
 if(!success){selection=null;if(result.status==='stale')history=[];scene?.drawObjects();scene?.updateGuide(null);say(result.status==='stale'?'ほかの画面で記録が変わったよ。もう一度操作してね。':'配置を保存できなかったよ。記録を確認してね。');updateUI();return false}
 if(record&&result.status==='placed'){history.push(before);if(history.length>50)history.shift()}
 $('save-note').textContent='自動保存済み';say(msg);scene?.drawObjects();updateUI();return true;
}
function selectNew(type){
 if(blocked()){lockedMessage();return}
 if(available(type)<=0){openPurchase(type);return}
 selection={type,rot:0,kind:'new',key:'new'};say(ITEMS[type].name+'：置きたい場所を選んでね');scene?.updateGuide(null);updateUI();
}
function selectExisting(key){if(blocked())return;const obj=placements.find(p=>p.key===key);if(!obj)return;selection={...obj,kind:'move'};say(ITEMS[obj.type].name+(ITEMS[obj.type].kind==='wall'?'：移動・高さ調整・収納ができるよ':'：移動・回転・収納ができるよ'));scene?.updateGuide(null);updateUI();}
function cancel(msg='家具を選んで、隠れ家を飾ろう！'){if(busy)return;selection=null;scene?.updateGuide(null);say(msg);updateUI();}
async function put(q){
 if(blocked()||!selection||!q)return false;
 if(selection.kind==='new'&&available(selection.type)<=0){say('しまってある家具がないよ。');return false}
 let key=selection.kind==='move'?selection.key:makeKey();const proposed={...q,key};
 if(!validate(proposed,placements,key)){say('池・竹垣やほかの庭具と重ならない場所に置いてね。');return false}
 const next=placements.filter(p=>p.key!==key).concat(proposed),name=ITEMS[proposed.type].name;
 selection=null;if(!await commit(next,name+'を置いたよ！'))return false;
 scene?.updateGuide(null);scene?.pulse(proposed);return true;
}
function makeKey(){return globalThis.crypto?.randomUUID?.()||Date.now()+'-'+Math.random().toString(36).slice(2)}
async function rotate(){
 if(blocked()||!selection)return;
 if(ITEMS[selection.type].kind==='wall'){
  const elevation=(wallLevel(selection)+1)%3,label=WALL_LEVELS[elevation];
  if(selection.kind==='new'){selection.elevation=elevation;scene?.updateGuide(scene?.hover);say('高さ：'+label+'。壁を選んでね');updateUI();return}
  const obj=placements.find(p=>p.key===selection.key);if(!obj)return;
  const changed={...obj,elevation};if(!validate(changed,placements,obj.key))return;
  selection={...changed,kind:'move'};await commit(placements.map(q=>q.key===obj.key?changed:q),ITEMS[obj.type].name+'の高さを変えたよ！（'+label+'）');scene?.updateGuide(null);return;
 }
 const r=(selection.rot+1)%4;
 if(selection.kind==='new'){selection.rot=r;scene?.updateGuide(scene?.hover);say('むきを変えたよ（'+(r*90)+'°）。置きたい場所を選ぼう！');updateUI();return}
 const obj=placements.find(p=>p.key===selection.key);if(!obj)return;
 const next={...obj,rot:r},p=validate(next,placements,obj.key)?next:null;
 if(!p){say('そのむきだと、ほかの家具や壁にぶつかるよ。');return}
 selection={...p,kind:'move'};await commit(placements.map(q=>q.key===p.key?p:q),ITEMS[p.type].name+'のむきを変えたよ！（'+(r*90)+'°）');scene?.updateGuide(null);
}
$('rotate').onclick=rotate;
$('store').onclick=async()=>{if(blocked()||selection?.kind!=='move')return;const k=selection.key;selection=null;await commit(placements.filter(p=>p.key!==k),'しまったよ。いつでも無料で出せるよ！');scene?.updateGuide(null)};
$('cancel').onclick=()=>cancel();
$('undo').onclick=async()=>{if(blocked()||!history.length)return;const p=history.at(-1);selection=null;if(await commit(p,'ひとつ前に戻したよ。',{record:false}))history.pop();scene?.updateGuide(null);updateUI()};
$('sample').onclick=async()=>{
 if(blocked())return;selection=null;const counts=clone(state.hideoutRooms[ROOM].inventory);
 // Show an attractive layout using only already-owned furniture; no purchase.
 const next=example().filter(p=>counts[p.type]-- >0);
 await commit(next,'持っている家具だけで見本風に飾ったよ。');scene?.updateGuide(null)
};
$('clear').onclick=async()=>{if(blocked())return;selection=null;await commit([],'全部しまったよ。家具は持ったままだよ！');scene?.updateGuide(null)};

function openPurchase(type){
 if(blocked()){lockedMessage();return}
 const item=catalog[type];if(!item)return;
 purchaseId=type;selection=null;scene?.updateGuide(null);
 $('purchase-title').textContent=item.name+'を買う';
 $('purchase-detail').textContent=item.price+'枚　／　所持小判 '+state.wallet+'枚';
 $('purchase-status').textContent=state.hideoutRooms[ROOM].inventory[type]>=item.limit?'これ以上は持てないよ。':state.wallet<item.price?'小判が足りないよ。修行で集めよう！':'買うと、しまってある家具から何度でも無料で置けるよ。';
 $('purchase-confirm').disabled=state.hideoutRooms[ROOM].inventory[type]>=item.limit||state.wallet<item.price;
 $('purchase-confirm').textContent=item.price+'枚で買う';
 $('purchase-dialog').showModal();updateUI();
}
$('purchase-cancel').onclick=()=>{if(!busy){purchaseId=null;$('purchase-dialog').close();updateUI()}};
$('purchase-dialog').addEventListener('cancel',e=>{if(busy)e.preventDefault();else purchaseId=null});
$('purchase-confirm').onclick=async()=>{
 if(blocked()||!purchaseId)return;
 const id=purchaseId;busy=true;$('purchase-confirm').disabled=true;$('purchase-cancel').disabled=true;updateUI();
 const result=await economy.purchaseRoomFurniture(ROOM,id,state.revision);
 busy=false;refresh(result.state||economy.getState());$('purchase-cancel').disabled=false;
 if(result.status==='purchased'&&result.persisted){purchaseId=null;$('purchase-dialog').close();selectNew(id);say(ITEMS[id].name+'を買ったよ！置きたい場所を選ぼう。');return}
 $('purchase-status').textContent=result.status==='stale'?'ほかの画面で記録が変わったよ。閉じて確認してね。':result.status==='insufficient'?'小判が足りないよ。':'購入を確認できなかったよ。閉じて記録を確認してね。';
 $('purchase-confirm').disabled=true;updateUI();
};
function buildCards(){
 
 const cards=$('cards'),x=cards.scrollLeft,y=cards.scrollTop;
 cards.replaceChildren(...Object.entries(ITEMS).filter(([k,i])=>i.kind===currentTab).map(([type,i])=>{
  const wrap=document.createElement('div');wrap.className='card-wrap';
  const b=document.createElement('button');b.className='card';b.dataset.item=type;b.setAttribute('aria-label',i.name+'を選ぶ');b.setAttribute('aria-pressed',String(selection?.kind==='new'&&selection.type===type));
  const img=document.createElement('img');img.src='assets/'+type+(i.kind==='floor'?'-r0.webp':'.png');img.alt='';
  const span=document.createElement('span');span.textContent=i.name;
  const info=document.createElement('small');info.textContent='置ける '+available(type)+' / '+state.hideoutRooms[ROOM].inventory[type];
  b.append(img,span,info);b.onclick=()=>selectNew(type);
  const buy=document.createElement('button');buy.className='buy-card';buy.dataset.buy=type;buy.textContent='＋ '+catalog[type].price+'枚';buy.setAttribute('aria-label',i.name+'を'+catalog[type].price+'枚で買う');buy.onclick=()=>openPurchase(type);
  wrap.append(b,buy);return wrap;
 }));cards.scrollLeft=x;cards.scrollTop=y;updateUI();
}
function updateUI(){
 $('selection-name').textContent=selection?ITEMS[selection.type].name+(selection.kind==='new'?'を置く':'を選択中')+(ITEMS[selection.type].kind==='floor'?' '+selection.rot*90+'°':' '+WALL_LEVELS[wallLevel(selection)]):'飾りたい家具を選ぼう';
 $('selection-help').textContent=selection?(ITEMS[selection.type].kind==='wall'?'高さを変えたり、緑の壁へ移動できるよ':ALCOVE_ITEMS.includes(selection.type)?'芝生の緑色の場所に置こう':'緑の空き場所へ置こう'):'家具を買ったり、しまってある家具を置こう';
 $('rotate').disabled=blocked()||!selection;
 $('rotate').textContent=selection&&ITEMS[selection.type].kind==='wall'?'↑ 高さを変える':'↻ むきを変える';
 $('store').disabled=blocked()||selection?.kind!=='move';$('cancel').disabled=busy||!selection;$('undo').disabled=blocked()||history.length===0;
 $('sample').disabled=$('clear').disabled=blocked();
 for(const b of $('cards').querySelectorAll('.card')){b.disabled=blocked();b.setAttribute('aria-pressed',String(selection?.kind==='new'&&selection.type===b.dataset.item))}
 for(const b of $('cards').querySelectorAll('.buy-card'))b.disabled=blocked();
}
function poly(g,ps,fill,a,line,la=.85){g.beginPath();g.moveTo(...ps[0]);for(const p of ps.slice(1))g.lineTo(...p);g.closePath();if(fill!==null){g.fillStyle(fill,a);g.fillPath()}if(line!==null){g.lineStyle(1,line,la);g.strokePath()}}
class Garden extends Phaser.Scene{
 constructor(){super('Garden');this.objects=[];this.dataTextures=new Map();this.hover=null;this.down=null}
 preload(){this.load.image('room','assets/room.webp?v=082');for(const type of Object.keys(ITEMS))for(let rot=0;rot<4;rot++)this.load.image(type+'-r'+rot,'assets/'+type+'-r'+rot+'.webp')}
 pulse(){}
 create(){scene=this;this.add.image(450,253.5,'room').setDisplaySize(900,507).setDepth(0);this.paths=this.add.graphics().setDepth(5);this.highlight=this.add.graphics().setDepth(8);this.drawObjects();this.updateGuide(null);buildCards();say(healthy()?'庭具を選んで、自由に庭を飾ろう！':'修行で小判を集めて解放しよう！');
 this.input.on('pointerdown',(p,over)=>{const hit=over.find(o=>o.getData('key'));this.down={x:p.x,y:p.y,key:hit?.getData('key')||null,drag:false};if(!selection&&this.down.key){selectExisting(this.down.key);this.down.justSelected=true}});
 this.input.on('pointermove',p=>{if(this.down&&p.isDown&&this.down.key&&Math.hypot(p.x-this.down.x,p.y-this.down.y)>7&&!this.down.drag){if(selection?.key!==this.down.key)selectExisting(this.down.key);this.down.drag=true}this.hover={x:p.x,y:p.y};if(selection)this.updateGuide(this.hover)});
 this.input.on('pointerup',p=>{const d=this.down;this.down=null;if(!d)return;if(selection&&!(d.justSelected&&!d.drag)){if(!d.drag&&selection.kind==='move'&&d.key===selection.key){cancel();return}const q=candidate(selection.type,selection.rot,p.x,p.y,selection.key);if(q)put(q);else say('芝生の空き場所を選んでね。')}this.updateGuide(this.hover)});
 this.input.on('pointerupoutside',()=>{this.down=null;this.updateGuide(null)});this.input.on('gameout',()=>{this.hover=null;this.updateGuide(null)});
 }
 drawObjects(){for(const o of this.objects)o.destroy();this.objects=[];for(const p of placements)this.drawProp(p);this.prune()}
 drawProp(p,ghost=false){const a=plan(p);let key=p.type+'-r'+p.rot;const depth=100+a.depth;
 if(a.rigid){const original=key;key='rigid-'+key+'-'+p.u+'-'+p.v;if(!this.dataTextures.has(key)){const tx=this.textures.createCanvas(key,a.tw,a.th),ctx=tx.getContext();ctx.setTransform(1,a.b,0,a.k,4,a.shift);ctx.drawImage(this.textures.get(original).getSourceImage(),0,0);tx.refresh();this.dataTextures.set(key,true)}}
 if(!ghost){let shadow=this.add.ellipse(a.center[0],a.center[1]+1,a.width*.82,Math.max(4,a.height*.72),0x1c3a1c,.20).setDepth(depth-.2);this.objects.push(shadow)}
 const s=this.add.image(...a.base,key).setOrigin(a.anchorX,a.anchorY).setDisplaySize(a.displayW,a.displayH).setDepth(ghost?1000:depth);
 if(ghost){s.setAlpha(.5);return s}s.setData('key',p.key).setInteractive({pixelPerfect:true,alphaTolerance:45});this.objects.push(s);return s}
 prune(){const active=new Set(this.objects.filter(o=>o.texture).map(o=>o.texture.key));if(this.ghost?.texture)active.add(this.ghost.texture.key);for(const k of this.dataTextures.keys())if(!active.has(k)){this.textures.remove(k);this.dataTextures.delete(k)}}
 updateGuide(point){this.paths.clear();this.highlight.clear();if(this.ghost){this.ghost.destroy();this.ghost=null}
 if(!selection){this.prune();return}
 for(let i=0;i<=N;i++)for(const [a,b] of [[project(i,0),project(i,N)],[project(0,i),project(N,i)]]){this.paths.lineStyle(1,0xffecc0,.26);this.paths.beginPath();this.paths.moveTo(...a);this.paths.lineTo(...b);this.paths.strokePath()}
 for(const [u,v] of BLOCKED){const dummy={type:'g-stone',rot:0,u,v};poly(this.paths,floorQuad(dummy),0x253c48,.30,null)}
 const [w,h]=dims(selection.type,selection.rot);for(let u=0;u<=N-w;u++)for(let v=0;v<=N-h;v++){const q={key:selection.key,type:selection.type,rot:selection.rot,u,v};if(!validate(q,placements,selection.key))continue;const[x,y]=center(q);poly(this.paths,[[x,y-3.5],[x+6,y],[x,y+3.5],[x-6,y]],0x649a60,.85,0xeaffd1)}
 if(selection.kind==='move'){const p=placements.find(q=>q.key===selection.key);if(p)poly(this.highlight,floorQuad(p),0xffd974,.16,0xffe3a0)}
 if(point){const p=candidate(selection.type,selection.rot,point.x,point.y,selection.key);if(p){const r=rect(p);if(r.u>=0&&r.v>=0&&r.u+r.w<=N&&r.v+r.h<=N){const ok=validate(p,placements,selection.key);poly(this.highlight,floorQuad(p),ok?0x94cc7b:0xbe7251,.40,ok?0xeaffce:0xffb39a);if(ok)this.ghost=this.drawProp(p,true)}}}
 this.prune();
 }
}
new Phaser.Game({type:Phaser.AUTO,width:900,height:507,parent:'game',backgroundColor:'#152331',scene:[Garden],scale:{mode:Phaser.Scale.FIT,autoCenter:Phaser.Scale.CENTER_BOTH},render:{antialias:true,pixelArt:false,roundPixels:false},input:{touch:{capture:true}}});
