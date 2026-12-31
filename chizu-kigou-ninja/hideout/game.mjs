import {setupBgm} from './bgm.mjs?v=060';
import {N, KEY, ITEMS, WALLS, project, inverse, dims, rect, validate, example, normalize, center, floorQuad, wallQuad, candidate, migrateSaved, physicalFootprint, correction, wallPosition, wallLevel, WALL_LEVELS, ALCOVE_SLOTS, ALCOVE_ITEMS, platformFootprint} from './model.mjs?v=050';
import {CONTACT} from './alignment.mjs?v=02';
import {iroriGeometry,drawIrori,iroriBounds} from './irori.mjs?v=030';
import {updateRoomLinks} from "./rooms-link.mjs?v=080";
const $=id=>document.getElementById(id);
setupBgm({button:$('bgm-toggle')});
const clone=x=>JSON.parse(JSON.stringify(x));
const economy=new MapSymbolNinja.EconomyManager({development:false});
const catalog=MapSymbolNinja.HideoutCatalog.items;
let state=economy.getState(),placements=clone(state.hideout.layout),history=[],selection=null,currentTab='floor',scene=null,busy=false,purchaseId=null;
const say=t=>$('message').textContent=t;
const available=type=>state.hideout.inventory[type]-placements.filter(p=>p.type===type).length;
const healthy=()=>!state.problem&&!state.checking;
const blocked=()=>busy||!healthy();
function refresh(s,external=false){
 const changed=JSON.stringify(placements)!==JSON.stringify(s.hideout.layout);
 state=s;placements=clone(s.hideout.layout);
 if(external&&changed){history=[];selection=null;scene?.drawObjects();scene?.updateGuide(null);say('ほかの画面で保存された配置に更新したよ。')}
 if(selection?.kind==='new'&&available(selection.type)<=0)selection=null;
 if(selection?.kind==='move'&&!placements.some(p=>p.key===selection.key))selection=null;
 $('wallet').textContent='小判 '+state.wallet+'枚';
 const total=MapSymbolNinja.HideoutRooms.total(state.rewardReceipts);updateRoomLinks(state);
 $('earned').textContent='累計獲得：'+total+'枚';
 $('save-note').textContent=state.problem?'保存を確認してね':state.checking?'保存確認中':busy?'保存中…':'自動保存';
 if(external&&state.problem)say('記録を安全に保存できないため購入・配置を止めているよ。画面を開き直してね。');
 if(scene)buildCards();
}
economy.subscribe(s=>{if(!busy)refresh(s,true)});
economy.checkAvailability().then(s=>{if(!busy)refresh(s,true)});
refresh(state);
function lockedMessage(){say(state.problem?'記録を安全に保存できないよ。画面を開き直してね。':'保存を確認中だよ。少し待ってね。')}
async function commit(next,msg,{record=true}={}){
 if(blocked()){lockedMessage();return false}
 const ok=normalize(next);if(!ok){say('置けないよ。空いているところを選んでね。');return false}
 const before=clone(placements);busy=true;updateUI();
 const result=await economy.setHideoutLayout(ok,state.revision);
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
 if(!validate(proposed,placements,key)){say('柱・階段やほかの家具と重ならない場所に置いてね。');return false}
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
 if(blocked())return;selection=null;const counts=clone(state.hideout.inventory);
 // Show an attractive layout using only already-owned furniture; no purchase.
 const next=example().filter(p=>counts[p.type]-- >0);
 await commit(next,'持っている家具だけで見本風に飾ったよ。');scene?.updateGuide(null)
};
$('clear').onclick=async()=>{if(blocked())return;selection=null;await commit([],'全部しまったよ。家具は持ったままだよ！');scene?.updateGuide(null)};
$('floor-tab').onclick=()=>{currentTab='floor';buildCards()};$('wall-tab').onclick=()=>{currentTab='wall';buildCards()};
function openPurchase(type){
 if(blocked()){lockedMessage();return}
 const item=catalog[type];if(!item)return;
 purchaseId=type;selection=null;scene?.updateGuide(null);
 $('purchase-title').textContent=item.name+'を買う';
 $('purchase-detail').textContent=item.price+'枚　／　所持小判 '+state.wallet+'枚';
 $('purchase-status').textContent=state.hideout.inventory[type]>=item.limit?'これ以上は持てないよ。':state.wallet<item.price?'小判が足りないよ。修行で集めよう！':'買うと、しまってある家具から何度でも無料で置けるよ。';
 $('purchase-confirm').disabled=state.hideout.inventory[type]>=item.limit||state.wallet<item.price;
 $('purchase-confirm').textContent=item.price+'枚で買う';
 $('purchase-dialog').showModal();updateUI();
}
$('purchase-cancel').onclick=()=>{if(!busy){purchaseId=null;$('purchase-dialog').close();updateUI()}};
$('purchase-dialog').addEventListener('cancel',e=>{if(busy)e.preventDefault();else purchaseId=null});
$('purchase-confirm').onclick=async()=>{
 if(blocked()||!purchaseId)return;
 const id=purchaseId;busy=true;$('purchase-confirm').disabled=true;$('purchase-cancel').disabled=true;updateUI();
 const result=await economy.purchaseFurniture(id,state.revision);
 busy=false;refresh(result.state||economy.getState());$('purchase-cancel').disabled=false;
 if(result.status==='purchased'&&result.persisted){purchaseId=null;$('purchase-dialog').close();selectNew(id);say(ITEMS[id].name+'を買ったよ！置きたい場所を選ぼう。');return}
 $('purchase-status').textContent=result.status==='stale'?'ほかの画面で記録が変わったよ。閉じて確認してね。':result.status==='insufficient'?'小判が足りないよ。':'購入を確認できなかったよ。閉じて記録を確認してね。';
 $('purchase-confirm').disabled=true;updateUI();
};
function buildCards(){
 $('floor-tab').setAttribute('aria-pressed',String(currentTab==='floor'));$('wall-tab').setAttribute('aria-pressed',String(currentTab==='wall'));
 const cards=$('cards'),x=cards.scrollLeft,y=cards.scrollTop;
 cards.replaceChildren(...Object.entries(ITEMS).filter(([k,i])=>i.kind===currentTab).map(([type,i])=>{
  const wrap=document.createElement('div');wrap.className='card-wrap';
  const b=document.createElement('button');b.className='card';b.dataset.item=type;b.setAttribute('aria-label',i.name+'を選ぶ');b.setAttribute('aria-pressed',String(selection?.kind==='new'&&selection.type===type));
  const img=document.createElement('img');img.src='assets/'+type+(i.kind==='floor'?'-r0.webp':'.png');img.alt='';
  const span=document.createElement('span');span.textContent=i.name;
  const info=document.createElement('small');info.textContent='置ける '+available(type)+' / '+state.hideout.inventory[type];
  b.append(img,span,info);b.onclick=()=>selectNew(type);
  const buy=document.createElement('button');buy.className='buy-card';buy.dataset.buy=type;buy.textContent='＋ '+catalog[type].price+'枚';buy.setAttribute('aria-label',i.name+'を'+catalog[type].price+'枚で買う');buy.onclick=()=>openPurchase(type);
  wrap.append(b,buy);return wrap;
 }));cards.scrollLeft=x;cards.scrollTop=y;updateUI();
}
function updateUI(){
 $('selection-name').textContent=selection?ITEMS[selection.type].name+(selection.kind==='new'?'を置く':'を選択中')+(ITEMS[selection.type].kind==='floor'?' '+selection.rot*90+'°':' '+WALL_LEVELS[wallLevel(selection)]):'飾りたい家具を選ぼう';
 $('selection-help').textContent=selection?(ITEMS[selection.type].kind==='wall'?'高さを変えたり、緑の壁へ移動できるよ':ALCOVE_ITEMS.includes(selection.type)?'畳や床の間の緑色の場所に置こう':'緑の空き場所へ置こう'):'家具を買ったり、しまってある家具を置こう';
 $('rotate').disabled=blocked()||!selection;
 $('rotate').textContent=selection&&ITEMS[selection.type].kind==='wall'?'↑ 高さを変える':'↻ むきを変える';
 $('store').disabled=blocked()||selection?.kind!=='move';$('cancel').disabled=busy||!selection;$('undo').disabled=blocked()||history.length===0;
 $('sample').disabled=$('clear').disabled=blocked();
 for(const b of $('cards').querySelectorAll('.card')){b.disabled=blocked();b.setAttribute('aria-pressed',String(selection?.kind==='new'&&selection.type===b.dataset.item))}
 for(const b of $('cards').querySelectorAll('.buy-card'))b.disabled=blocked();
}
function poly(g,points,fill,alpha,line,la=.9){
 g.beginPath();g.moveTo(...points[0]);for(const p of points.slice(1))g.lineTo(...p);g.closePath();
 if(fill!==null){g.fillStyle(fill,alpha);g.fillPath()}if(line!==null){g.lineStyle(1.5,line,la);g.strokePath()}
}
class Room extends Phaser.Scene{
 constructor(){super('Room');this.objects=[];this.hover=null;this.down=null;this.aligned=new Map()}
 preload(){
  this.load.image('room','assets/room.webp');
  this.load.image('irori-top','assets/irori-top.webp');this.load.image('irori-side','assets/irori-side.webp');
  for(let rot=0;rot<4;rot++)this.load.image('irori-kettle-r'+rot,'assets/irori-kettle-r'+rot+'.webp');
  for(const [type,i] of Object.entries(ITEMS)){
   if(i.kind==='floor'){for(let rot=0;rot<4;rot++)this.load.image(type+'-r'+rot,'assets/'+type+'-r'+rot+'.webp')}
   else this.load.image(type,'assets/'+type+'.png')
  }
 }
 create(){
  scene=this;this.add.image(450,253.5,'room').setDisplaySize(900,507).setDepth(0);
  this.paths=this.add.graphics().setDepth(6);this.highlight=this.add.graphics().setDepth(9);
  this.addWallTextures();this.drawObjects();this.updateGuide(null);
  this.input.on('pointerdown',(p,over)=>{
   if(blocked()||$('purchase-dialog').open)return;
   const hit=over.find(o=>o.getData('key'));this.down={x:p.x,y:p.y,key:hit?.getData('key')||null,drag:false};
   if(!selection&&this.down.key){selectExisting(this.down.key);this.down.justSelected=true}
  });
  this.input.on('pointermove',p=>{
   if(blocked()||$('purchase-dialog').open)return;
   if(this.down&&p.isDown&&this.down.key&&Math.hypot(p.x-this.down.x,p.y-this.down.y)>7){
    if(!this.down.drag){const key=this.down.key;if(selection?.key!==key)selectExisting(key);this.down.drag=true}
   }
   this.hover={x:p.x,y:p.y};if(selection)this.updateGuide(this.hover)
  });
  this.input.on('pointerup',p=>{
   const d=this.down;this.down=null;if(!d||blocked()||$('purchase-dialog').open)return;
   if(selection&&!(d.justSelected&&!d.drag)){
    // Clicking existing art in browsing selects it; a picked object is moved
    // only by a second click or real drag, never the same press.
    if(!d.drag&&selection.kind==='move'&&d.key===selection.key){cancel();return}
    const q=candidate(selection.type,selection.rot,p.x,p.y,selection.key,selection.elevation);
    if(q)put(q);else say('置ける場所を選んでね。');
   }
   this.updateGuide(this.hover)
  });
  this.input.on('pointerupoutside',()=>{this.down=null;this.updateGuide(null)});
  this.input.on('gameout',()=>{this.hover=null;this.updateGuide(null)});
  say(state.problem?'記録の保存を確認してね。':'家具を選んで、自由に飾ろう！');buildCards();
 }
 addWallTextures(){
  // Wall props are flat source illustrations; shear their texture onto the
  // actual slanted wall plane instead of pasting a flat front-facing icon.
  for(const w of WALLS)for(const [type,d] of Object.entries(ITEMS)){
   if(d.kind!=='wall')continue;
   const k='mount-'+w.id+'-'+type;
   const scale=3, pad=5, extra=Math.abs(w.slope)*d.w;
   const canvas=this.textures.createCanvas(k,Math.ceil((d.w+2*pad)*scale),Math.ceil((d.h+extra+2*pad)*scale));
   const ctx=canvas.getContext(),image=this.textures.get(type).getSourceImage();
   ctx.setTransform(scale,w.slope*scale,0,scale,pad*scale,(pad+(w.slope<0?extra:0))*scale);
   ctx.imageSmoothingEnabled=true;ctx.drawImage(image,0,0,d.w,d.h);canvas.refresh()
  }
 }
 destroyObjects(){for(const o of this.objects)o.destroy();this.objects=[];}
 alignTexture(p,foot){
  const srcKey=p.type+'-r'+p.rot;
  const key='aligned-'+srcKey+'-'+(p.platform||p.u+'-'+p.v);
  if(this.aligned.has(key))return this.aligned.get(key);
  const image=this.textures.get(srcKey).getSourceImage(),[sp,sn,fx,fy]=CONTACT[srcKey];
  // Apply an affine shear and height correction to align the actual two
  // ground edges with the projected tatami axes at this very cell.
  const {b,c}=correction(sp,sn,...foot.slopes);
  const srcW=image.width,srcH=image.height,pivot=fx*srcW;
  // An overall shear alone flattens tall furniture. Preserve the vertical
  // elevation of the two visible faces with a continuous piecewise shear.
  // The measured near ground edges remain *exactly* aligned either way.
  const preserve={futon:0,cushion:.12,table:.65,hearth:.55,chest:.82,shelf:.83,lantern:.9,bonsai:.85}[p.type]??.6;
  const k=c+(1-c)*preserve,bl=foot.slopes[0]-k*sp,br=foot.slopes[1]-k*sn;
  const offs=[bl*(-pivot),0,br*(srcW-pivot)],shift=4-Math.min(...offs),
   texW=srcW+8,texH=Math.ceil(k*srcH+Math.max(...offs)-Math.min(...offs)+8);
  const texture=this.textures.createCanvas(key,texW,texH),ctx=texture.getContext();
  ctx.imageSmoothingEnabled=true;
  // Each side has the same transform at the shared front edge, so no gap.
  for(const [slope,x0,x1] of [[bl,0,pivot],[br,pivot,srcW]]){
   ctx.save();ctx.beginPath();ctx.rect(4+x0,0,x1-x0+.15,texH);ctx.clip();
   ctx.setTransform(1,slope,0,k,4,shift-slope*pivot);ctx.drawImage(image,0,0);ctx.restore();
  }
  texture.refresh();
  const result={key,width:texW,height:texH,baseX:(pivot+4)/texW,baseY:(k*fy*srcH+shift)/texH,scaleBase:texW/srcW};
  this.aligned.set(key,result);return result
 }
 pruneAligned(){
  const active=new Set(this.objects.filter(o=>o.texture).map(o=>o.texture.key));
  if(this.ghost?.texture)active.add(this.ghost.texture.key);
  for(const key of this.aligned.keys())if(!active.has(key)){this.textures.remove(key);this.aligned.delete(key)}
 }
 alignIrori(p){
  const key='aligned-irori-'+p.rot+'-'+p.u+'-'+p.v;
  if(this.aligned.has(key))return this.aligned.get(key);
  const geom=iroriGeometry(p),
   top=this.textures.get('irori-top').getSourceImage(),side=this.textures.get('irori-side').getSourceImage(),
   kettle=this.textures.get('irori-kettle-r'+p.rot).getSourceImage(),bounds=iroriBounds(geom,kettle),Q=3;
  const width=Math.ceil(bounds.w*Q),height=Math.ceil(bounds.h*Q),
   texture=this.textures.createCanvas(key,width,height),ctx=texture.getContext();
  ctx.imageSmoothingEnabled=true;ctx.scale(Q,Q);ctx.translate(-bounds.x,-bounds.y);
  drawIrori(ctx,geom,top,side,kettle);texture.refresh();
  const [fx,fy]=geom.footprint.front;
  const result={key,width,height,displayW:width/Q,displayH:height/Q,
   baseX:(fx-bounds.x)*Q/width,baseY:(fy-bounds.y)*Q/height};
  this.aligned.set(key,result);return result
 }
 addFloor(p,ghost=false){
  const i=ITEMS[p.type], foot=physicalFootprint(p),[x,y]=foot.center,
   aligned=p.type==='hearth'?this.alignIrori(p):this.alignTexture(p,foot),width=aligned.displayW??foot.width/i.base*aligned.scaleBase,
   height=aligned.displayH??width*aligned.height/aligned.width,[fx,fy]=foot.front,depth=100+fy;
  if(!ghost){
   const shadow=this.add.ellipse(x,y+1,foot.width*.96,Math.max(7,(fy-y)*1.30),0x1a130c,.18).setDepth(depth-.5);
   this.objects.push(shadow)
  }
  const spr=this.add.image(fx,fy,aligned.key).setOrigin(aligned.baseX,aligned.baseY).setDisplaySize(width,height).setDepth(ghost?1000:depth);
  if(ghost){spr.setAlpha(.48);return spr}
  spr.setData('key',p.key).setInteractive({pixelPerfect:true,alphaTolerance:45});this.objects.push(spr);return spr
 }
 addWall(p,ghost=false){
  const w=WALLS.find(q=>q.id===p.wall),key='mount-'+w.id+'-'+p.type,src=this.textures.get(key).getSourceImage();
  const mount=wallPosition(p);
  const spr=this.add.image(mount.x,mount.y,key).setDisplaySize(src.width/3,src.height/3).setDepth(ghost?1000:4);
  if(ghost){spr.setAlpha(.5);return spr}
  spr.setInteractive({pixelPerfect:true,alphaTolerance:45}).setData('key',p.key);this.objects.push(spr);return spr
 }
 drawObjects(){this.destroyObjects();for(const p of placements){if(ITEMS[p.type].kind==='wall')this.addWall(p);else this.addFloor(p)}this.pruneAligned()}
 updateGuide(point){
  this.paths.clear();this.highlight.clear();if(this.ghost){this.ghost.destroy();this.ghost=null}
  if(!selection){this.pruneAligned();return;}
  const d=ITEMS[selection.type];if(d.kind==='floor'){
   // Faint diamond grid only while editing. Occupied footprint yields exact
   // red/green preview instead of a misleading rectangular hit region.
   for(let i=0;i<=N;i++){
    for(const [p,q] of [[project(i,0),project(i,N)],[project(0,i),project(N,i)]]){
     this.paths.lineStyle(1,0xfce1a3,.38);this.paths.beginPath();this.paths.moveTo(...p);this.paths.lineTo(...q);this.paths.strokePath()
    }
   }
   // Mark the center of every legal footprint as a compact green diamond,
   // including on touch screens where there is no mouse hover.
   if(ALCOVE_ITEMS.includes(selection.type))for(const s of ALCOVE_SLOTS){
    const p={key:selection.key,type:selection.type,rot:selection.rot,platform:s.id};
    const legal=validate(p,placements,selection.key),f=platformFootprint(p);
    poly(this.highlight,f.corners,legal?0x90cf87:0xba5d4e,.50,legal?0xeaffdc:0xf19779,1);
   }
   const [w,h]=dims(selection.type,selection.rot);
   for(let u=0;u<=N-w;u++)for(let v=0;v<=N-h;v++){
    const p={key:selection.key,type:selection.type,rot:selection.rot,u,v};
    if(!validate(p,placements,selection.key))continue;
    const [x,y]=center(p);
    poly(this.paths,[[x,y-4],[x+7,y],[x,y+4],[x-7,y]],0x55865a,.75,0xecffdb,.9)
   }
   if(selection.kind==='move'){const cur=placements.find(p=>p.key===selection.key);if(cur)poly(this.highlight,floorQuad(cur),0xf5c567,.19,0xf5c567,.9)}
  }else{
   for(const w of WALLS){
    const p={key:selection.key,type:selection.type,wall:w.id,rot:0},ok=validate(p,placements,selection.key);
    poly(this.highlight,wallQuad(w),ok?0x91c884:0xba5d4e,.22,ok?0xacda9d:0xf19779,.95)
   }
  }
  if(!point){this.pruneAligned();return;}const p=candidate(selection.type,selection.rot,point.x,point.y,selection.key,selection.elevation);
  if(!p){this.pruneAligned();return;}const legal=validate(p,placements,selection.key);
  if(d.kind==='floor'){
   if(!p.platform){const r=rect(p);if(r.u<0||r.v<0||r.u+r.w>N||r.v+r.h>N){this.pruneAligned();return;}}
   poly(this.highlight,floorQuad(p),legal?0x92cc83:0xb75043,.48,legal?0xe8ffd8:0xffb29c,1);
   if(legal)this.ghost=this.addFloor(p,true)
  }else if(legal){this.ghost=this.addWall(p,true)}
  this.pruneAligned();
 }
 pulse(p){
  const target=ITEMS[p.type].kind==='floor'?center(p):[WALLS.find(w=>w.id===p.wall).x,wallPosition(p).y];
  const ring=this.add.ellipse(target[0],target[1],45,16).setStrokeStyle(2,0xf3db9c,.9).setDepth(900);
  this.tweens.add({targets:ring,scale:1.9,alpha:0,duration:360,ease:'Cubic.easeOut',onComplete:()=>ring.destroy()})
 }
}
new Phaser.Game({type:Phaser.AUTO,width:900,height:507,parent:'game',backgroundColor:'#152331',scene:[Room],scale:{mode:Phaser.Scale.FIT,autoCenter:Phaser.Scale.CENTER_BOTH},render:{antialias:true,pixelArt:false,roundPixels:false},input:{touch:{capture:true}}});
