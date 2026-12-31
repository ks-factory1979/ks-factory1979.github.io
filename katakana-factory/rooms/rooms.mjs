import {N,makeModel} from './model.mjs?v=006';
import {makeRoomBgm} from './room-bgm.mjs?v=130';
import {StaffRoomStorage,STAFFROOM_STORAGE_KEY} from '../src/staffroom/StaffRoomState.js?v=1.3.0';
import {THEMES,lifetimeEarned,unlockedTheme,themeAvailable,placeThemeFurniture,removeThemeFurniture,clearThemeLayout,restoreThemeLayout} from '../src/staffroom/ThemeRoomCatalog.js?v=1.3.0';
import {SOUND_KEY,SOUND_DEFAULTS} from '../src/game/audioAssets.js?v=1.2.7';
const $=id=>document.getElementById(id),safe=Object.keys(THEMES),query=new URLSearchParams(location.search),room=safe.includes(query.get('room'))?query.get('room'):'cafe',theme=THEMES[room],yen=n=>n.toLocaleString('ja-JP')+'円';
document.querySelector('#app').dataset.theme=room;for(const el of document.querySelectorAll('[data-room]'))if(el.dataset.room===room)el.setAttribute('aria-current','page');
const asset='assets/'+room+'/',manifest=await fetch(asset+'manifest.json?v=006').then(r=>{if(!r.ok)throw Error('部屋を開けませんでした。');return r.json()});
const model=makeModel(manifest),{ITEMS,project,dims,rect,validate,example,center,floorQuad,candidate,plan}=model;const storage=new StaffRoomStorage();
let state=storage.read(),locked=!unlockedTheme(state,room),exampleMode=locked,placements=exampleMode?example():state.themeRooms[room].placements,history=[],selection=null,scene=null,busy=false;
$('room-name').textContent=manifest.name;$('shop-title').textContent=manifest.shopName||'家具ショップ';
const say=t=>$('message').textContent=t,clone=x=>JSON.parse(JSON.stringify(x));
const initialMessage=()=>locked?'あと '+yen(Math.max(0,theme.unlockAt-lifetimeEarned(state)))+' 稼ぐと解放！ 完成例を見られるよ。':exampleMode?'完成例を見ているよ。じぶんの家具はそのまま。':'家具を選んで、部屋を飾ろう！';
function settings(){try{return {...SOUND_DEFAULTS,...JSON.parse(localStorage.getItem(SOUND_KEY)||'null')}}catch{return SOUND_DEFAULTS}}
function volume(){const s=settings(),clamp=x=>Math.max(0,Math.min(1,Number.isFinite(x)?x:0));return s.muted?0:Math.min(1,1.5*clamp(s.master)*clamp(s.bgm))}
makeRoomBgm({room,button:$('bgm'),getGain:volume,onMuted:()=>say('工場の音の設定をONにしてね。')});
function refreshState(){state=storage.read();const wasLocked=locked;locked=!unlockedTheme(state,room);if(locked)exampleMode=true;else if(wasLocked){exampleMode=false}placements=exampleMode?example():state.themeRooms[room].placements;}
function redraw(msg){if(msg)say(msg);scene?.drawObjects();scene?.guide(null);update()}
function blocked(){return locked||exampleMode||busy}
async function apply(operation,{remember=true,after=null}={}){
 if(blocked())return false;busy=true;update();let before;
 try{
 const result=await storage.change(s=>{before=clone(s.themeRooms[room].placements);return operation(s)});
 state=result.room;locked=!unlockedTheme(state,room);placements=locked?example():state.themeRooms[room].placements;
 if(result.ok&&remember&&before&&JSON.stringify(before)!==JSON.stringify(placements)){history.push({before,after:clone(placements)});if(history.length>50)history.shift()}
 if(result.ok&&after)after(result);
 redraw(result.message);
 return result.ok;
 }catch{say('保存を かくにんできませんでした。閉じずに もう一度お試しください。');return false}finally{busy=false;update()}
}
function cancel(msg='家具を選んで、部屋を飾ろう！'){selection=null;scene?.guide(null);say(msg);update()}
function selectNew(type){if(blocked())return;const t=theme.items[type];if(!t)return;refreshState();if(locked){redraw(initialMessage());return}const n=themeAvailable(state,room,type);if(n<=0&&state.wallet<t.price){say('あと '+yen(t.price-state.wallet)+' ひつようだよ。');update();return}
 selection={type,rot:0,key:'new',kind:'new'};say(t.name+(n>0?'（収納から無料）':' '+yen(t.price)+'（置くと購入）')+'：置きたい場所にタップ');scene?.guide(null);update()}
function selectExisting(key){if(blocked())return;const p=placements.find(x=>x.key===key);if(!p)return;selection={...p,kind:'move'};say(ITEMS[p.type].name+'を選んだよ');scene?.guide(null);update()}
async function put(q){if(!selection||!q||blocked())return;const moving=selection.kind==='move',key=moving?selection.key:(globalThis.crypto?.randomUUID?.()||Date.now()+'-'+Math.random());const p={...q,key};if(!validate(p,placements,key)){say('壁やほかの家具と重ならない場所を選んでね');return}
 await apply(s=>placeThemeFurniture(s,room,p,{existing:moving}),{after:()=>{selection=null}})}
async function rotate(){if(!selection||blocked())return;const rot=(selection.rot+1)%4;if(selection.kind==='new'){selection.rot=rot;scene?.guide(scene.hover);say('むき '+rot*90+'°');update();return}
 const p=placements.find(x=>x.key===selection.key);if(!p)return;const q={...p,rot};if(!validate(q,placements,p.key)){say('そのむきだとほかの家具や壁にぶつかるよ');return}
 await apply(s=>placeThemeFurniture(s,room,q,{existing:true}),{after:()=>{selection={...q,kind:'move'}}})}
$('rotate').onclick=rotate;$('cancel').onclick=()=>cancel();
$('store').onclick=async()=>{if(selection?.kind!=='move'||blocked())return;const k=selection.key;await apply(s=>removeThemeFurniture(s,room,k),{after:()=>{selection=null}})};
$('undo').onclick=async()=>{if(blocked()||!history.length)return;const a=history.at(-1);const ok=await apply(s=>restoreThemeLayout(s,room,a.after,a.before),{remember:false,after:()=>{selection=null;history.pop()}});if(!ok){history=[];update()}};
$('sample').onclick=()=>{if(locked||busy)return;exampleMode=!exampleMode;selection=null;refreshState();redraw(initialMessage())};
$('clear').onclick=()=>{if(!blocked()&&placements.length)void apply(s=>clearThemeLayout(s,room),{after:()=>{selection=null}})};
function buildCards(){$('cards').replaceChildren(...Object.entries(ITEMS).map(([id,d])=>{const button=document.createElement('button');button.className='card';button.dataset.item=id;button.setAttribute('aria-label',d.name+'を置く');const img=document.createElement('img');img.src=asset+id+'-r0.webp?v=006';img.alt='';const label=document.createElement('span');label.textContent=d.name;const price=document.createElement('small');price.className='cost';button.append(img,label,price);button.onclick=()=>selectNew(id);return button}));update()}
function update(){const s=selection,enabled=!blocked(),remaining=Math.max(0,theme.unlockAt-lifetimeEarned(state));$('room-wallet').textContent='しょじきん '+yen(state.wallet);
 $('selected').textContent=locked?'🔒 あと '+yen(remaining)+' で解放！':exampleMode?'完成例（見るだけ）':s?ITEMS[s.type].name+(s.kind==='new'?'を置く':'を選択中')+' '+s.rot*90+'°':'かざりたい家具を選ぼう';
 $('unlock-progress').textContent='今まで稼いだ '+yen(lifetimeEarned(state))+' / 解放 '+yen(theme.unlockAt);
 $('rotate').disabled=!enabled||!s;$('store').disabled=!enabled||s?.kind!=='move';$('cancel').disabled=!enabled||!s;$('undo').disabled=!enabled||!history.length;$('sample').disabled=locked||busy;$('sample').textContent=exampleMode&&!locked?'じぶんの部屋へ':'完成例をみる';$('clear').disabled=!enabled||!placements.length;
 $('save-note').textContent=storage.warning?'⚠ '+storage.warning:locked?'🔒 まだ解放されていません':exampleMode?'完成例を見るだけ':'自動保存';
 for(const el of document.querySelectorAll('[data-room]')){const id=el.dataset.room,on=unlockedTheme(state,id);el.classList.toggle('locked',!on);el.title=on?'解放ずみ':'累計 '+yen(THEMES[id].unlockAt)+'で解放';el.textContent=(on?'':'🔒 ')+({cafe:'🌿 ',coast:'⚓ ',astro:'🌙 '})[id]+THEMES[id].name}
 for(const el of $('cards').querySelectorAll('.card')){const type=el.dataset.item,available=themeAvailable(state,room,type),price=theme.items[type].price;el.disabled=!enabled;el.setAttribute('aria-pressed',String(s?.kind==='new'&&s.type===type));el.querySelector('.cost').textContent=available>0?'収納 '+available+'こ（無料）':yen(price);el.querySelector('.cost').classList.toggle('owned',available>0)}
}
window.addEventListener('storage',e=>{if(e.key===STAFFROOM_STORAGE_KEY&&!busy){selection=null;history=[];refreshState();redraw('ほかのタブの保存を読み込んだよ。')}});
function poly(g,ps,fill,a,line){g.beginPath();g.moveTo(...ps[0]);for(const p of ps.slice(1))g.lineTo(...p);g.closePath();if(fill!==null){g.fillStyle(fill,a);g.fillPath()}if(line!==null){g.lineStyle(1,line,.8);g.strokePath()}}
class Room extends Phaser.Scene{
 constructor(){super('Room');this.objects=[];this.texturesUsed=new Set();this.hover=null;this.down=null}
 preload(){this.load.image('room',asset+'room.webp');for(const id of Object.keys(ITEMS))for(let rot=0;rot<4;rot++)this.load.image(id+'-r'+rot,asset+id+'-r'+rot+'.webp?v=006')}
 create(){scene=this;this.add.image(450,253.5,'room').setDisplaySize(900,507);this.paths=this.add.graphics().setDepth(5);this.highlight=this.add.graphics().setDepth(8);this.drawObjects();this.guide(null);buildCards();say(initialMessage());
 this.input.on('pointerdown',(p,over)=>{if(blocked())return;const hit=over.find(o=>o.getData('key'));this.down={x:p.x,y:p.y,key:hit?.getData('key')||null,drag:false};if(!selection&&this.down.key){selectExisting(this.down.key);this.down.justSelected=true}});
 this.input.on('pointermove',p=>{if(blocked())return;if(this.down&&p.isDown&&this.down.key&&!this.down.drag&&Math.hypot(p.x-this.down.x,p.y-this.down.y)>7){if(selection?.key!==this.down.key)selectExisting(this.down.key);this.down.drag=true}this.hover={x:p.x,y:p.y};if(selection)this.guide(this.hover)});
 this.input.on('pointerup',p=>{if(blocked())return;const d=this.down;this.down=null;if(!d)return;if(selection&&!(d.justSelected&&!d.drag)){if(!d.drag&&selection.kind==='move'&&d.key===selection.key){cancel();return}const q=candidate(selection.type,selection.rot,p.x,p.y,selection.key);if(q)put(q);else say('床の空いたところを選んでね')}this.guide(this.hover)});
 this.input.on('pointerupoutside',()=>{this.down=null;this.guide(null)});this.input.on('gameout',()=>{this.hover=null;this.guide(null)});
 }
 drawObjects(){for(const o of this.objects)o.destroy();this.objects=[];for(const p of placements)this.drawProp(p);this.prune()}
 drawProp(p,ghost=false){const a=plan(p);let key=p.type+'-r'+p.rot,ax=a.sourceAnchorX,ay=a.sourceAnchorY,w=a.sourceW,h=a.sourceH;const depth=100+a.depth;
 if(a.rigid){const original=key;key='aligned-'+key+'-'+p.u+'-'+p.v;ax=a.anchorX;ay=a.anchorY;w=a.displayW;h=a.displayH;if(!this.texturesUsed.has(key)){const tx=this.textures.createCanvas(key,a.tw,a.th),ctx=tx.getContext();const image=this.textures.get(original).getSourceImage();if(a.faceWarp){
 const {pivot,left,right}=a.faceWarp,sw=image.width,sh=image.height;
 ctx.setTransform(a.xFactor||1,left,0,a.k,3,a.shift-left*pivot);ctx.drawImage(image,0,0,pivot,sh,0,0,pivot,sh);
 ctx.setTransform(a.xFactor||1,right,0,a.k,3,a.shift-right*pivot);ctx.drawImage(image,pivot,0,sw-pivot,sh,pivot,0,sw-pivot,sh);
 }else{ctx.setTransform(1,a.b,0,a.k,3,a.shift);ctx.drawImage(image,0,0)}tx.refresh();this.texturesUsed.add(key)}}
 if(!ghost)this.objects.push(this.add.ellipse(a.center[0],a.center[1]+1,a.width*.9,Math.max(3,a.height*.75),0x17272c,.11).setDepth(depth-.2));
 const s=this.add.image(...a.base,key).setOrigin(ax,ay).setDisplaySize(w,h).setDepth(ghost?1000:depth);
 if(ghost){s.setAlpha(.5);return s}s.setData('key',p.key).setInteractive({pixelPerfect:true,alphaTolerance:45});this.objects.push(s);return s}
 prune(){const active=new Set(this.objects.filter(x=>x.texture).map(x=>x.texture.key));if(this.ghost?.texture)active.add(this.ghost.texture.key);for(const k of this.texturesUsed)if(!active.has(k)){this.textures.remove(k);this.texturesUsed.delete(k)}}
 guide(point){this.paths.clear();this.highlight.clear();if(this.ghost){this.ghost.destroy();this.ghost=null}if(!selection){this.prune();return}
 for(let i=0;i<=N;i++)for(const [a,b] of [[project(i,0),project(i,N)],[project(0,i),project(N,i)]]){this.paths.lineStyle(1,0xf9e8bb,.26);this.paths.beginPath();this.paths.moveTo(...a);this.paths.lineTo(...b);this.paths.strokePath()}
 const [w,h]=dims(selection.type,selection.rot);for(let u=0;u<=N-w;u++)for(let v=0;v<=N-h;v++){const q={key:selection.key,type:selection.type,rot:selection.rot,u,v};if(!validate(q,placements,selection.key))continue;const[x,y]=center(q);poly(this.paths,[[x,y-3],[x+6,y],[x,y+3],[x-6,y]],0x76ac70,.8,0xf0ffd9)}
 if(selection.kind==='move'){const p=placements.find(x=>x.key===selection.key);if(p)poly(this.highlight,floorQuad(p),0xffd867,.18,0xffd867)}
 if(point){const p=candidate(selection.type,selection.rot,point.x,point.y,selection.key);if(p){const r=rect(p);if(r.u>=0&&r.v>=0&&r.u+r.w<=N&&r.v+r.h<=N){const ok=validate(p,placements,selection.key);poly(this.highlight,floorQuad(p),ok?0x90cc78:0xcc684d,.35,ok?0xeaffc5:0xffc19d);if(ok)this.ghost=this.drawProp(p,true)}}}
 this.prune()}
}
new Phaser.Game({type:Phaser.AUTO,width:900,height:507,parent:'game',backgroundColor:'#18282c',scene:[Room],scale:{mode:Phaser.Scale.FIT,autoCenter:Phaser.Scale.CENTER_BOTH},render:{antialias:true,pixelArt:false,roundPixels:false},input:{touch:{capture:true}}});
