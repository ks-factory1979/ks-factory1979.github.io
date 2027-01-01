import {setupBgm} from './bgm.mjs?v=0.9.0';
// Controls only the hideout. The shop has its own expressions and timing.
const timing={taps:3,interval:650,log:800,thanks:1650};
const titles={first:'忍びの間',second:'忍具の間',garden:'忍びの庭'};
const labels={first:'一階',second:'二階',garden:'庭'};
const greetings={first:'おかえり！<br>ひと休み|しよう',second:'月が|きれいで<br>ござるなあ',garden:'お庭で| のんびり<br>するでござる'};
const $=id=>document.getElementById(id);
const asset=name=>new URL(name,import.meta.url).href;
const icon=(id,c='icon')=>`<img class="${c}" alt="" src="${asset('ui/'+id+'.svg')}">`;
const face=id=>asset('../assets/characters/ponkichi/ponkichi_'+id+'.png');
const coin=`<img class="coin" alt="小判" src="${asset('../assets/shop/runtime/ninja_koban_front.png')}">`;
const clone=x=>JSON.parse(JSON.stringify(x));
// Japanese UI copy uses authored bunsetsu breaks (|) and explicit lines.
// An entire phrase, a number and its unit, or a furniture name stays together.
const escapeText=value=>String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const jp=value=>String(value).replaceAll('<br>','\n').split('\n').map(line=>line.split('|').filter(Boolean)
 .map(part=>'<span class="jp-unit">'+escapeText(part)+'</span>').join('<wbr>')).join('<br>');
const jpSet=(node,value)=>{node.innerHTML=jp(value)};
const button=(id,t,c='action')=>`<button id="${id}" class="${c}">${t}</button>`;
export function startRoom(room,{ITEMS,validate,example,normalize,candidate,wallLevel,WALL_LEVELS,ALCOVE_ITEMS}){
 const {EconomyManager,HideoutRooms:rooms,HideoutCatalog}=MapSymbolNinja;
 const first=room==='first',garden=room==='garden',noun=garden?'庭具':'家具';
 const economy=new EconomyManager({development:false});
 const catalog=first?HideoutCatalog.items:rooms.rooms[room].items;
 const image=id=>'assets/'+id+(ITEMS[id].kind==='wall'?'.png':'-r0.webp');
 const stage=$('stage');
 stage.className='a r'+Object.keys(labels).indexOf(room);
 stage.innerHTML=`<div class="backdrop"></div><div class="mist"></div>
 <div id="game" class="island" aria-label="${titles[room]}"></div>
 <div class="title su">${icon('cloud','wisp')}${titles[room]}${icon('cloud','wisp')}<span class="stamp">忍</span></div>
 ${button('exit',icon('back')+'修行へ','classic back')}
 <div class="wallet">${coin}<b id="wallet"></b><span>枚</span></div>
 ${button('bgm-toggle','♪ BGM ON')}
 <nav id="rooms" aria-label="部屋の切替">${Object.keys(labels).map(id=>`<button data-room="${id}" aria-pressed="${room===id}">${icon(id==='first'?'home':id)}<span>${labels[id]}<small></small></span></button>`).join('')}</nav>
 <aside class="actions">
 ${button('view',icon('eye')+'ながめる','action sun')}
 <section id="edit"><b id="selection-name"></b><small id="counts"></small>
 ${button('rotate','むきを変える')}${button('store','しまう')}${button('cancel','やめる')}</section>
 ${button('sample',icon('star')+'おまかせ') }${button('undo','↶ もどす')}
 ${button('clear','全部しまう')}${button('progress',icon('list')+'解放状況')}
 ${button('help','？ 使い方')}${button('more','そのほか')}
 <small id="save-note"></small></aside>
 ${button('return',icon('chest')+'もようがえ','return action')}
 <button class="friend" id="pon"><span class="greet"></span><img alt="ぽん吉"><span class="tag">ぽん吉</span></button>
 ${button('summon',`<img src="${face('welcome')}" alt="">ぽん吉`,'summon action')}
 <div id="message" role="status"></div>
 <nav class="panel" aria-label="${noun}帳"><div class="side"><div class="su">${noun}帳</div>
 <div class="tabs" ${garden?'hidden':''}>${button('floor-tab','床','')}${button('wall-tab','壁','')}</div></div>
 <div id="cards" class="catalog"></div>${button('next','›','')}</nav>
 <div id="room-locked" hidden></div>
 <dialog id="sheet" aria-labelledby="heading"><div class="dialogue"><div class="greet"></div><img alt="ぽん吉"><span class="tag">ぽん吉</span></div><section class="sheet"></section></dialog>
 <div id="portrait">端末を横にしてね<br><small>横にすると、続きを遊べるよ。</small></div>`;
 const dialog=$('sheet'),pon=$('pon'),cards=$('cards');
 // Only the room slice varies. Wallet and revision come from the single manager.
 const storeFor=s=>first?s.hideout:s.hideoutRooms[room];
 let state=economy.getState(),placements=clone(storeFor(state).layout),history=[],selection=null,currentTab='floor',scene=null,busy=false;
 let view=new URLSearchParams(location.search).get('view')==='1',leaving=false,offer=null;
 let guardPoint=null;
 let taps=0,last=0,timer,msgTimer,previous,postpone=0;
 const stock=()=>storeFor(state).inventory;
 const available=id=>stock()[id]-placements.filter(p=>p.type===id).length;
 const unlocked=id=>id==='first'||rooms.unlocked(id,state.rewardReceipts);
 const healthy=()=>!state.problem&&!state.checking&&unlocked(room);
 const portrait=matchMedia('(orientation:portrait)');
 const blocked=()=>busy||leaving||dialog.open||portrait.matches||view||!healthy();
 const lockedMessage=()=>say('今は|保存できないよ。|記録を|確認してね。');
 function say(text){
  clearTimeout(msgTimer);jpSet($('message'),text);
  msgTimer=setTimeout(()=>$('message').textContent='',2900);
 }
 function resetPon(){clearTimeout(timer);taps=0;pon.classList.remove('log')}
 function shrink(){resetPon();pon.hidden=true;$('summon').hidden=false}
 function show(mood='welcome',line=greetings[room]){
  resetPon();pon.hidden=false;$('summon').hidden=true;
  pon.dataset.face=mood;pon.querySelector('img').src=face(mood);
  jpSet(pon.firstElementChild,line);pon.classList.toggle('log',mood==='log');
 }
 $('summon').onclick=()=>show();
 pon.onclick=()=>{
  if(view||busy||leaving||dialog.open||pon.classList.contains('log'))return;
  const now=performance.now();taps=now-last<timing.interval?taps+1:1;last=now;
  if(taps>=timing.taps){show('log','どろん！');timer=setTimeout(()=>show(),timing.log)}
 };
 function interrupt(){
  if(scene){scene.down=scene.hover=null;scene.updateGuide(null)}
 }
 function resize(){
  interrupt();
  $('bgm-toggle').style.right=(stage.clientWidth-document.querySelector('.wallet').offsetLeft+8)+'px';
  if(scene){scene.scale.refresh();scene.scale.updateBounds()}
  overflow();
 }
 function mode(next){
  if(dialog.open||busy||leaving||!unlocked(room))return;
  view=next;selection=null;shrink();say('');
  const url=new URL(location.href);
  if(view)url.searchParams.set('view','1');else url.searchParams.delete('view');
  window.history.replaceState(null,'',url);
  updateUI();resize();if(!view)celebrate();
 }
 $('view').onclick=()=>mode(true);$('return').onclick=()=>mode(false);
 function travel(id){
  if(leaving||busy||dialog.open||id===room)return;
  if(id&&!unlocked(id)){progress(id);return}
  leaving=true;interrupt();resetPon();
  const dest=id?asset((id==='first'?'./':id+'/')+(view?'?view=1':'')):asset('../');
  if(!id&&pon.dataset.face!=='goodbye')show('goodbye','修行、<br>がんばってね！');
  updateUI();
  if(id)location.assign(dest);
  else requestAnimationFrame(()=>requestAnimationFrame(()=>location.assign(dest)));
 }
 // Show the farewell on press, without delaying navigation for a timer.
 const goodbye=new Image();goodbye.src=face('goodbye');
 function farewell(){
  if(!view&&!leaving&&!busy&&!dialog.open)show('goodbye','修行、<br>がんばってね！');
 }
 function stay(){
  if(!leaving&&pon.dataset.face==='goodbye')selection?shrink():show();
 }
 $('exit').onpointerdown=farewell;
 $('exit').onpointerenter=e=>{if(e.pointerType==='mouse')farewell()};
 $('exit').onpointerleave=stay;
 $('exit').onpointercancel=stay;
 $('exit').onblur=stay;
 $('exit').onclick=()=>travel();
 const nav=[...document.querySelectorAll('[data-room]')];
 nav.forEach(el=>el.onclick=()=>travel(el.dataset.room));
 function refresh(s,external=false){
  const changed=JSON.stringify(placements)!==JSON.stringify(storeFor(s).layout);
  state=s;placements=clone(storeFor(s).layout);
  if(external&&changed){history=[];selection=null;interrupt();scene?.drawObjects();say('別の画面で|配置が|変わったよ。')}
  if(!healthy()||selection?.kind==='new'&&available(selection.type)<=0) {selection=null;interrupt()}
  if(offer&&(offer.revision!==s.revision||!healthy()))invalidate('記録が変わったよ。|閉じて、|もう一度|確認してね。');
  $('wallet').textContent=s.wallet;
  $('wallet').parentElement.classList.toggle('large',String(s.wallet).length>6);
  for(const el of nav){
   const id=el.dataset.room,lock=!unlocked(id);
   el.querySelector('small').textContent=lock?'未解放':'';
   el.title=lock?remaining(id).replaceAll('|',''):titles[id];
  }
  if(!unlocked(room)){
   view=false;
   $('room-locked').innerHTML=`${jp(titles[room]+'は未解放')}<br>${jp(remaining(room))}<br>${button('to-first','一階へ','action sun')}`;
   $('to-first').onclick=()=>travel('first');
  }
  buildCards();
  if(scene)celebrate();
 }
 function updateUI(){
  const lock=!unlocked(room),off=blocked();
  stage.classList.toggle('view',view);stage.classList.toggle('selected',!!selection);
  stage.classList.toggle('locked',lock);
  $('bgm-toggle').style.right=(stage.clientWidth-document.querySelector('.wallet').offsetLeft+8)+'px';
  $('rooms').className=view?'dots':'roomnav';
  $('room-locked').hidden=!lock;
  $('edit').hidden=!selection;
  $('save-note').textContent=state.problem?'保存できません':state.checking?'確認中…':busy?'保存中…':'自動保存';
  if(state.problem){clearTimeout(msgTimer);jpSet($('message'),'保存できないよ。|画面を|開き直してね。')}
  if(selection){
   const {type,rot}=selection,wall=ITEMS[type].kind==='wall',n=available(type);
   jpSet($('selection-name'),ITEMS[type].name+'| '+(wall?WALL_LEVELS[wallLevel(selection)]:rot*90+'°'));
   $('counts').innerHTML=`飾っている ${stock()[type]-n}<br>しまっている ${n}`;
   $('rotate').textContent=wall?'高さを変える':'むきを変える';
  }
  for(const el of [...nav,$('exit'),$('view'),$('return'),$('more'),$('help'),$('progress'),pon,$('summon')])el.disabled=busy||leaving;
  $('rotate').disabled=off||!selection;
  $('store').disabled=off||selection?.kind!=='move';$('cancel').disabled=busy||!selection;
  $('undo').disabled=off||!history.length;
  $('sample').disabled=off;$('clear').disabled=off||!placements.length;
  for(const el of cards.querySelectorAll('button')) {
   el.disabled=off;
   if(el.dataset.item)el.setAttribute('aria-pressed',String(selection?.type===el.dataset.item));
  }
  if(scene)scene.input.enabled=!off;
 }
 function overflow(){
  const count=Math.max(1,Math.floor((cards.clientWidth+1)/(innerHeight<=560||innerWidth<=880?144:157)));
  cards.style.setProperty('--tile',((cards.clientWidth-6-7*(count-1))/count-.2)+'px');
  const end=cards.scrollWidth-cards.clientWidth;
  $('next').style.visibility=end>2?'visible':'hidden';
  const back=cards.scrollLeft>=end-3;
  $('next').textContent=back?'‹':'›';$('next').ariaLabel=back?'最初に戻る':'次の家具';
  $('next').onclick=()=>cards.scrollLeft=back?0:cards.scrollLeft+cards.clientWidth*.8;
 }
 cards.onscroll=overflow;
 let gesture=null;
 cards.onpointerdown=e=>gesture={x:e.clientX,y:e.clientY,start:cards.scrollLeft};
 cards.onpointermove=e=>{
  if(!gesture||!e.buttons)return;
  if(Math.hypot(e.clientX-gesture.x,e.clientY-gesture.y)>8){
   gesture.moved=true;
   if(e.pointerType==='mouse')cards.scrollLeft=gesture.start+gesture.x-e.clientX;
  }
 };
 cards.addEventListener('click',e=>{
  if(e.detail&&gesture&&(gesture.moved||Math.abs(gesture.start-cards.scrollLeft)>8))e.stopImmediatePropagation();
  gesture=null;
 },true);
 function buildCards(){
  for(const tab of ['floor','wall'])$(tab+'-tab').setAttribute('aria-pressed',String(tab===currentTab));
  const x=cards.scrollLeft,focus=document.activeElement;
  cards.replaceChildren();
  for(const id of Object.keys(catalog).filter(id=>ITEMS[id].kind===currentTab)){
   const {price,limit}=catalog[id],{name}=ITEMS[id],n=stock()[id],free=available(id);
   const tile=document.createElement('div');tile.className='tile';
   tile.innerHTML=`<button class="card" data-item="${id}"><img alt="" draggable="false" src="${image(id)}"><span class="jp-name">${name}</span>
    <small class="${free?'stock':''}">${jp(n?'置ける '+free+'|／持っている '+n:'未所持')}</small></button>
    <button class="buy" data-buy="${id}" aria-label="${name}を買う">${n>=limit?'上限 '+limit+'個':'買う '+price+'枚'}</button>`;
   tile.firstElementChild.onclick=()=>{
    if(free)selectNew(id);
    else if(n)selectExisting(placements.find(p=>p.type===id).key);
    else openPurchase(id);
   };
   tile.lastElementChild.onclick=()=>openPurchase(id);
   cards.append(tile);
  }
  updateUI();cards.scrollLeft=x;overflow();
  for(const k of ['item','buy'])if(focus?.dataset[k])cards.querySelector('[data-'+k+'="'+focus.dataset[k]+'"]')?.focus({preventScroll:true});
 }



async function commit(next,msg,{record=true}={}){
 if(blocked()){lockedMessage();return false}
 const ok=normalize(next);if(!ok){say('置けないよ。|空いているところを|選んでね。');return false}
 const before=clone(placements);busy=true;updateUI();
 let result;
 try{result=await (first?economy.setHideoutLayout(ok,state.revision):economy.setRoomLayout(room,ok,state.revision))}
 catch{result={status:'save-failed'}}
 busy=false;refresh(result.state||economy.getState());
 const success=['placed','unchanged'].includes(result.status)&&result.persisted;
 if(!success){selection=null;if(result.status==='stale')history=[];scene?.drawObjects();scene?.updateGuide(null);say(result.status==='stale'?'ほかの画面で|記録が|変わったよ。|もう一度|操作してね。':'配置を|保存できなかったよ。|記録を|確認してね。');updateUI();return false}
 if(record&&result.status==='placed'){history.push(before);if(history.length>50)history.shift()}
 $('save-note').textContent='自動保存済み';say(msg);scene?.drawObjects();updateUI();return true;
}
function selectNew(type){
 if(blocked()){lockedMessage();return}
 if(available(type)<=0){openPurchase(type);return}
 shrink();selection={type,rot:0,kind:'new',key:'new'};say(ITEMS[type].name+'：|置きたい場所を|選んでね');scene?.updateGuide(null);updateUI();
}
function selectExisting(key){if(blocked())return;const obj=placements.find(p=>p.key===key);if(!obj)return;shrink();selection={...obj,kind:'move'};say(ITEMS[obj.type].name+(ITEMS[obj.type].kind==='wall'?'：|移動・高さ調整・収納が|できるよ':'：|移動・回転・収納が|できるよ'));scene?.updateGuide(null);updateUI();}
function cancel(msg='家具を選んで、|隠れ家を|飾ろう！'){if(busy)return;selection=null;scene?.updateGuide(null);say(msg);updateUI();}
async function put(q){
 if(blocked()||!selection||!q)return false;
 if(selection.kind==='new'&&available(selection.type)<=0){say('しまってある家具が|ないよ。');return false}
 let key=selection.kind==='move'?selection.key:makeKey();const proposed={...q,key};
 if(!validate(proposed,placements,key)){say('空いている場所に|置いてね。');return false}
 const next=placements.filter(p=>p.key!==key).concat(proposed),name=ITEMS[proposed.type].name;
 selection=null;if(!await commit(next,name+'を置いたよ！'))return false;
 scene?.updateGuide(null);if(!matchMedia('(prefers-reduced-motion: reduce)').matches)scene?.pulse(proposed);return true;
}
function makeKey(){return globalThis.crypto?.randomUUID?.()||Date.now()+'-'+Math.random().toString(36).slice(2)}
async function rotate(){
 if(blocked()||!selection)return;
 if(ITEMS[selection.type].kind==='wall'){
  const elevation=(wallLevel(selection)+1)%3,label=WALL_LEVELS[elevation];
  if(selection.kind==='new'){selection.elevation=elevation;scene?.updateGuide(scene?.hover);say('高さ：'+label+'。|壁を|選んでね');updateUI();return}
  const obj=placements.find(p=>p.key===selection.key);if(!obj)return;
  const changed={...obj,elevation};if(!validate(changed,placements,obj.key))return;
  selection={...changed,kind:'move'};await commit(placements.map(q=>q.key===obj.key?changed:q),ITEMS[obj.type].name+'の高さを変えたよ！（'+label+'）');scene?.updateGuide(null);return;
 }
 const r=(selection.rot+1)%4;
 if(selection.kind==='new'){selection.rot=r;scene?.updateGuide(scene?.hover);say('むきを変えたよ（'+(r*90)+'°）。|置きたい場所を|選ぼう！');updateUI();return}
 const obj=placements.find(p=>p.key===selection.key);if(!obj)return;
 const next={...obj,rot:r},p=validate(next,placements,obj.key)?next:null;
 if(!p){say('そのむきだと、|ほかの家具や壁に|ぶつかるよ。');return}
 selection={...p,kind:'move'};await commit(placements.map(q=>q.key===p.key?p:q),ITEMS[p.type].name+'のむきを変えたよ！（'+(r*90)+'°）');scene?.updateGuide(null);
}
$('rotate').onclick=rotate;
$('store').onclick=async()=>{if(blocked()||selection?.kind!=='move')return;const k=selection.key;selection=null;await commit(placements.filter(p=>p.key!==k),'しまったよ。|いつでも無料で|出せるよ！');scene?.updateGuide(null)};
$('cancel').onclick=()=>cancel();
$('undo').onclick=async()=>{if(blocked()||!history.length)return;const p=history.at(-1);selection=null;if(await commit(p,'ひとつ前に|戻したよ。',{record:false}))history.pop();scene?.updateGuide(null);updateUI()};
$('sample').onclick=async()=>{
 if(blocked())return;selection=null;const counts=clone(stock());
 // Show an attractive layout using only already-owned furniture; no purchase.
 const next=example().filter(p=>counts[p.type]-- >0);
 await commit(next,'持っているものだけで|飾ったよ。');scene?.updateGuide(null)
};

 // A quick second tap on a dismissed dialog must not land on the room.
 dialog.addEventListener('pointerdown',e=>{guardPoint={x:e.clientX,y:e.clientY,time:performance.now()}});
 function close(){
  if(busy||!dialog.open)return;
  offer=null;dialog.close();updateUI();
  if(previous?.isConnected)previous.focus({preventScroll:true});
 }
 function sheet(title,body,actions=[],mood='',line=''){
  if(dialog.open||busy||leaving)return;
  previous=document.activeElement;
  interrupt();if(pon.dataset.face!=='welcome'&&!pon.hidden)show();resetPon();say('');
  const host=dialog.firstElementChild;
  host.hidden=!mood||view;
  if(!host.hidden){jpSet(host.firstElementChild,line);host.querySelector('img').src=face(mood)}
  const panel=dialog.lastElementChild;
  panel.innerHTML=`<button class="x" aria-label="とじる">×</button><h2 id="heading">${jp(title)}</h2>${body}<div class="foot"></div>`;
  panel.firstElementChild.onclick=close;
  for(const [text,fn,primary,id] of actions){
   const b=document.createElement('button');b.className='action'+(primary?' sun':'');b.textContent=text;
   if(id)b.id=id;
   b.onclick=()=>{if(!busy&&dialog.open)(fn||close)()};
   panel.lastElementChild.append(b);
  }
  dialog.showModal();updateUI();
  panel.firstElementChild.focus();
 }
 dialog.oncancel=e=>{e.preventDefault();close()};
 document.addEventListener('keydown',e=>{
  if(e.repeat&&['Enter',' '].includes(e.key)){e.preventDefault();return}
  if(!dialog.open){
   if(e.key==='Escape'&&!busy){if(view)mode(false);else if(selection)cancel()}
   return;
  }
  if(e.key==='Tab'){
   const a=[...dialog.querySelectorAll('button:enabled')],i=a.indexOf(document.activeElement);
   e.preventDefault();a[(i+(e.shiftKey?-1:1)+a.length)%a.length]?.focus();
  }
 });
 function invalidate(msg){
  offer=null;$('confirm').disabled=true;jpSet($('purchase-status'),msg);
 }
 function openPurchase(id){
  if(blocked()||performance.now()<postpone)return;
  const {price,limit}=catalog[id],n=stock()[id],full=n>=limit,diff=price-state.wallet;
  const can=!full&&diff<=0;
  const desc=full?jp('上限の '+limit+'個を|持っているよ'):diff>0?jp('あと '+diff+'枚| 必要だよ'):`${coin} ${jp(state.wallet+'枚　→|　'+(state.wallet-price)+'枚')}`;
  const line=full?'もう| いっぱいでござる！':diff>0?'あと '+diff+'枚で<br>買えるよ！':'お目が高い|でござるな！';
  const name=ITEMS[id].name;
  sheet(name,`<img class="hero" alt="${name}" src="${image(id)}"><p>${jp('持っている　|'+n+(can?' → '+(n+1):'')+'個')}</p>
   <div class="mini">${jp('飾っている '+(n-available(id))+'　|／　しまっている '+available(id))}</div>
   <p class="line">${desc}</p><div id="purchase-status" role="status"></div>`,
   [['やめる'],[price+'枚で買う',purchase,true,'confirm']],full?'surprised':can?'recommend':'troubled',line);
  $('confirm').disabled=!can;
  if(can)offer={id,revision:state.revision};
 }
 async function purchase(){
  if(!offer||!dialog.open||busy||view||!healthy())return;
  // Do not substitute the latest revision for the one on the visible offer.
  const {id,revision}=offer;offer=null;busy=true;
  dialog.querySelectorAll('button').forEach(el=>el.disabled=true);
  $('purchase-status').textContent='保存中…';updateUI();
  let result;
  try{result=await (first?economy.purchaseFurniture(id,revision):economy.purchaseRoomFurniture(room,id,revision))}
  catch{result={status:'save-failed'}}
  busy=false;
  refresh(result.state||economy.getState(),true);
  if(result.status==='purchased'&&result.persisted){
   close();cards.querySelector('[data-item="'+id+'"]')?.focus({preventScroll:true});postpone=performance.now()+350;selectNew(id);
   show('happy','まいどありで<br>ござる！');timer=setTimeout(shrink,timing.thanks);
   say(ITEMS[id].name+'を買ったよ！| 置きたい場所を|選ぼう。');
  }else{
   dialog.querySelectorAll('button').forEach(el=>el.disabled=false);
   invalidate(result.status==='stale'?'記録が変わったよ。|もう一度|確認してね。':'購入を|確認できなかったよ。|記録を|確認してね。');
  }
 }
 const total=()=>rooms.total(state.rewardReceipts);
 const remaining=id=>'累計 '+rooms.rooms[id].threshold+'枚まで| あと '+Math.max(0,rooms.rooms[id].threshold-total())+'枚';
 const preview=id=>`<img class="preview r${id==='garden'?2:1}" src="${asset(id+'/assets/room.webp')}" alt="">`;
 function progress(id){
  const goal=rooms.rooms[id].threshold,next=id==='second'?'garden':'second';
  sheet(titles[id]+(unlocked(id)?'|　解放済み':'まで| あと'+(goal-total())+'枚'),
   preview(id)+`<p>${jp('集めた小判　|'+total()+' / '+goal+'枚')}</p><div class="track"><div style="width:${Math.min(100,100*total()/goal)}%"></div></div>
   <p class="mini">${jp('小判を使っても、|集めた数は|へらないよ。')}</p>`,
   [[labels[next]+'を見る',()=>{close();progress(next)}],unlocked(id)&&room!==id?[labels[id]+'へ行く',()=>{close();travel(id)},true]:['もどる',close,true]],
   'recommend','修行で| 小判を<br>集める|でござる！');
 }
 function celebrate(){
  if(!healthy()||dialog.open||view||leaving||portrait.matches)return;
  for(const id of Object.keys(rooms.rooms)){
   const key='hideout-celebrate-'+id;
   let run;
   try{run=sessionStorage.getItem(key);if(run)sessionStorage.removeItem(key)}catch{return}
   if(!run)continue;
   const i=state.rewardReceipts.findIndex(r=>r.runId===run);
   const openAt=n=>rooms.unlocked(id,state.rewardReceipts.slice(0,n));
   if(i<0||openAt(i)||!openAt(i+1)||!unlocked(id))continue;
   sheet(titles[id]+'が ひらいたよ！',preview(id),[['もどる'],[labels[id]+'へ行く',()=>{close();travel(id)},true]],'happy','やったね！<br>さっそく| 行こう！');
   break;
  }
 }
 $('progress').onclick=()=>progress(!unlocked('second')||unlocked('garden')?'second':'garden');
 const clear=async()=>{if(blocked())return;selection=null;interrupt();await commit([],"全部しまったよ。|持ち物は|そのままだよ！")};
 $('clear').onclick=()=>{
  if(blocked())return;
  const rev=state.revision;
  sheet('全部しまう？','<p>'+jp('しまっても、|持ち物は|消えないよ。<br>また無料で|置けるよ。')+'</p>',[['やめる'],['全部しまう',()=>{
    close();if(state.revision!==rev)say('記録が変わったよ。|もう一度|確認してね。');else clear();
  },true]]);
 };
 $('help').onclick=()=>sheet('もようがえのコツ',
  '<div class="left"><p>'+jp('① 絵を押して、|緑の場所に|置こう。<br>② 飾ったものは、|指で|動かせるよ。<br>③ 「買う」で|持ち物を|増やそう。<br>④ 「もどす」で|戻るのは|配置だけだよ。')+'</p></div>',[['わかった',close,true]]);
 $('more').onclick=()=>sheet('そのほか','', ['sample','undo','clear','progress','help','view'].map(id=>[id==='sample'?'おまかせ配置':$(id).textContent,()=>{close();$(id).click()},false,'opt-'+id]).filter(a=>!$(a[3].slice(4)).disabled));
 for(const tab of ['floor','wall'])$(tab+'-tab').onclick=()=>{
  if(blocked())return;currentTab=tab;cards.scrollLeft=0;buildCards();
 };
 function attach(s){
  scene=s;
  // Phaser maps each pointer to 900 x 507. No viewport scale enters the model.
  s.input.on('pointerdown',(p,over)=>{
   if(blocked()||s.down||p.x<0||p.y<0||p.x>900||p.y>507)return;
   const e=p.event?.changedTouches?.[0]||p.event;
   if(guardPoint&&performance.now()-guardPoint.time<360&&Math.hypot(guardPoint.x-e?.clientX,guardPoint.y-e?.clientY)<30)return;
   const key=over.find(o=>o.getData('key'))?.getData('key');
   s.down={id:p.id,x:p.x,y:p.y,key,drag:false};
   if(!selection&&key){selectExisting(key);s.down.justSelected=true}
   else if(selection)shrink();
  });
  s.input.on('pointermove',p=>{
   if(blocked()||s.down&&s.down.id!==p.id)return;
   const d=s.down;
   if(d&&p.isDown&&d.key&&!d.drag&&Math.hypot(p.x-d.x,p.y-d.y)>7){
    if(selection?.key!==d.key)selectExisting(d.key);
    d.drag=true;
   }
   s.hover={x:p.x,y:p.y};if(selection)s.updateGuide(s.hover);
  });
  s.input.on('pointerup',p=>{
   const d=s.down;if(!d||d.id!==p.id)return;s.down=null;
   if(blocked()||!selection||d.justSelected&&!d.drag||p.x<0||p.y<0||p.x>900||p.y>507)return;
   if(!d.drag&&selection.kind==='move'&&d.key===selection.key){cancel();return}
   const q=candidate(selection.type,selection.rot,p.x,p.y,selection.key,selection.elevation);
   if(q)put(q);else say('緑の場所を|選んでね。');
   s.updateGuide(s.hover);
  });
  s.input.on('pointerupoutside',interrupt);s.input.on('gameout',interrupt);
  new ResizeObserver(resize).observe($('game'));
  refresh(state);resize();
 }
 setupBgm({button:$('bgm-toggle')});
 for(const event of ['pointercancel','touchcancel','blur'])window.addEventListener(event,interrupt,true);
 window.addEventListener('resize',()=>{updateUI();resize()});
 portrait.addEventListener('change',()=>{if(portrait.matches)close();updateUI();resize();if(scene)celebrate()});
 window.addEventListener('pagehide',()=>{resetPon();interrupt();clearTimeout(msgTimer);$('message').textContent=''});
 document.addEventListener('visibilitychange',()=>{if(document.hidden)interrupt()});
 window.addEventListener('pageshow',e=>{
  if(!e.persisted)return;
  if(dialog.open&&!busy)close();
  leaving=false;selection=null;interrupt();show();refresh(economy.load(),true);resize();
 });
 economy.subscribe(s=>{if(!busy)refresh(s,true)});
 show();refresh(state);economy.checkAvailability();
 return {attach,get placements(){return placements},get selection(){return selection}};




}
