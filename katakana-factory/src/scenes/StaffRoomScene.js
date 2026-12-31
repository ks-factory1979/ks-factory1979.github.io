import { $ } from '../UI.js';
import { transitionOnce } from '../game/Transitions.js';
import { THEMES, unlockedTheme } from '../staffroom/ThemeRoomCatalog.js?v=1.3.0';
import { staffRoomEnabled } from '../game/BuildMode.js';
import { FURNITURE, ROOM_SLOTS, slotOpen, furniture, addFurniture, purchaseAndPlace, buyExpansion, ownedAvailable, forSale, EXPANSION_PRICE, moveFurniture, removeFurniture, rotateFurniture, rotationAt, expandRoom, exampleRoom, roomConflicts, repairRoom, MAX_ROOM_LEVEL, STAFFROOM_STORAGE_KEY } from '../staffroom/StaffRoomState.js?v=1.3.3';
import { StaffRoomView, isoFurnitureIcon } from '../staffroom/StaffRoomView.js?v=1.3.3';
import { slotBox, nearestSlot } from '../staffroom/IsoRoomGeometry.js?v=1.3.3';

const yen=n=>n.toLocaleString('ja-JP')+' 円';
export class StaffRoomScene extends Phaser.Scene {
  constructor(){super('StaffRoom');}
  create(){
    this.app=this.registry.get('app');
    if(!staffRoomEnabled()||!this.app.staffRoom){this.scene.start('Title');return;}
    this.app.audio.stop();
    this.app.ui.use(this,'staffroom-screen');
    const screen=$('staffroom-screen'),gesture=()=>{void this.app.audio.unlock();};
    screen.addEventListener('pointerdown',gesture,{capture:true});
    screen.addEventListener('keydown',gesture,{capture:true});
    const visibility=()=>{if(document.hidden)this.app.audio.stopStaffRoom();};
    document.addEventListener('visibilitychange',visibility);
    this.events.once('shutdown',()=>{
      screen.removeEventListener('pointerdown',gesture,{capture:true});screen.removeEventListener('keydown',gesture,{capture:true});
      document.removeEventListener('visibilitychange',visibility);this.app.audio.stopStaffRoom();
    });
    // The title's pointer gesture normally unlocked WebAudio already.
    void this.app.audio.unlock();
    this.view=new StaffRoomView(this);
    this.busy=false;this.selection=null; this.shopCategory='lounge'; this.exampleMode=false; this.shopOpen=false; this.rugMode=false; this.repairBackup=null; this.repairAfter=null;
    this.state=this.app.staffRoom.read();
    this.shopButtons=new Map();this.cellButtons=new Map();
    const shop=$('staff-shop-grid'),cells=$('staff-cell-grid');
    shop.replaceChildren();cells.replaceChildren();
    for(const item of [...FURNITURE].sort((a,b)=>Number(Boolean(b.month&&forSale(b.id)))-Number(Boolean(a.month&&forSale(a.id))))){
      const button=document.createElement('button');button.type='button';button.className='staff-shop-item';
      button.dataset.furniture=item.id;button.dataset.category=item.category;button.hidden=item.category!==this.shopCategory;button.setAttribute('aria-pressed','false');
      const img=document.createElement('img');img.alt='';img.src=isoFurnitureIcon(item.id);
      const info=document.createElement('span');
      const name=document.createElement('strong');name.textContent=item.label;
      const kind=document.createElement('small');kind.textContent=item.price+'円';info.append(name,kind);
      button.append(img,info);button.onclick=()=>this.choose(item.id);shop.append(button);this.shopButtons.set(item.id,button);
    }
    for(const slot of ROOM_SLOTS){
      const button=document.createElement('button');button.type='button';button.className='staff-cell';button.dataset.slot=slot.id;
      button.onclick=()=>{if(!this.suppressClick)this.tapSlot(slot.id);};
      button.addEventListener('pointerdown',e=>{
        if(this.shopOpen||this.exampleMode||!this.state.placements[slot.id]||e.button!==0||this.selection?.kind==='new')return;
        this.drag={slot:slot.id,x:e.clientX,y:e.clientY,id:e.pointerId};
        button.setPointerCapture?.(e.pointerId);
      });
      button.addEventListener('pointerup',async e=>{
        const drag=this.drag;this.drag=null;
        if(!drag||drag.id!==e.pointerId||Math.hypot(e.clientX-drag.x,e.clientY-drag.y)<7)return;
        const box=$('stage').getBoundingClientRect();
        const kind=furniture(this.state.placements[drag.slot])?.kind;
        const target=nearestSlot(ROOM_SLOTS.filter(s=>slotOpen(s,this.state.level)),this.state.level,(e.clientX-box.left)*1280/box.width,(e.clientY-box.top)*720/box.height,kind);
        this.suppressClick=true;setTimeout(()=>{this.suppressClick=false;},0);
        if(target&&target!==drag.slot){this.selection={kind:'move',slot:drag.slot};const result=await this.apply(room=>moveFurniture(room,drag.slot,target));if(result.ok){this.selection={kind:'move',slot:target};this.refresh(result.message);}}
      });
      button.addEventListener('pointercancel',()=>{this.drag=null;});
      cells.append(button);this.cellButtons.set(slot.id,button);
    }
    for(const [id,category] of [['staff-shop-lounge','lounge'],['staff-shop-work','work']])$(id).onclick=()=>{
      this.shopCategory=category;
      for(const i of FURNITURE)this.shopButtons.get(i.id).hidden=i.category!==category||(!forSale(i.id)&&ownedAvailable(this.state,i.id)<=0);
      $('staff-shop-lounge').setAttribute('aria-pressed',String(category==='lounge'));
      $('staff-shop-work').setAttribute('aria-pressed',String(category==='work'));
    };
    $('staff-shop-lounge').setAttribute('aria-pressed','true');$('staff-shop-work').setAttribute('aria-pressed','false');
    $('staff-example').onclick=()=>{
      this.exampleMode=!this.exampleMode;this.selection=null;this.drag=null;this.shopOpen=false;this.rugMode=false;
      this.state=this.exampleMode?exampleRoom():this.app.staffRoom.read();
      this.refresh(this.exampleMode?'完成イメージの おてほん。じぶんの おへやは そのまま！':'じぶんの おへやに もどったよ。');
    };
    $('staff-rug-layer').onclick=()=>{
      if(this.exampleMode)return;this.rugMode=!this.rugMode;this.selection=null;this.shopOpen=false;this.drag=null;
      this.refresh(this.rugMode?'ラグだけ えらべるよ。かぐの 下の ラグも うごかせる！':'ふつうの かぐを えらべるよ。');
    };
    $('staff-repair').onclick=async()=>{
      if(this.exampleMode)return;
      let backup=null;this.selection=null;this.shopOpen=false;this.rugMode=false;
      const result=await this.app.staffRoom.change(room=>{backup=structuredClone(room);return repairRoom(room);});
      this.state=result.room;
      if(result.ok&&backup&&JSON.stringify(backup)!==JSON.stringify(result.room)){
        this.repairBackup=backup;this.repairAfter=JSON.stringify(result.room);
      }
      this.refresh(result.message);
    };
    $('staff-undo-repair').onclick=async()=>{
      if(this.exampleMode||!this.repairBackup)return;
      const backup=this.repairBackup,after=this.repairAfter;
      const result=await this.app.staffRoom.change(room=>JSON.stringify(room)===after?{ok:true,room:backup,message:'せいりする まえに もどしたよ。'}:{ok:false,room,message:'へやが かわったので、もどせないよ。'});
      this.repairBackup=null;this.repairAfter=null;this.state=result.room;this.selection=null;this.refresh(result.message);
    };
    $('staff-shop-toggle').onclick=()=>{if(this.exampleMode)return;this.shopOpen=!this.shopOpen;this.drag=null;this.refresh(this.shopOpen?'かぐを えらんでね。':'かぐショップを とじたよ。');};
    $('staffroom-back').onclick=()=>this.returnTitle();
    $('staff-theme-open').onclick=()=>{if(!this.busy){this.app.audio.stop();location.href='./rooms/?v=130';}};
    $('staff-expand').onclick=()=>this.apply(buyExpansion);
    $('staff-rotate').onclick=()=>{if(this.selection?.kind==='move'){const slot=this.selection.slot;this.apply(room=>rotateFurniture(room,slot));}};
    $('staff-remove').onclick=()=>{if(this.selection?.kind==='move'){const slot=this.selection.slot;this.apply(room=>removeFurniture(room,slot),true);}};
    $('staff-cancel').onclick=()=>{this.selection=null;this.refresh('かぐを えらんで おへやを かざろう！');};
    this.storageListener=e=>{if(e.key===STAFFROOM_STORAGE_KEY){this.repairBackup=null;this.repairAfter=null;}if(!this.exampleMode&&e.key===STAFFROOM_STORAGE_KEY){this.state=this.app.staffRoom.read();if(this.selection?.kind==='move'&&!this.state.placements[this.selection.slot])this.selection=null;this.refresh('ほかの タブの おへやを よみこんだよ。');}};
    window.addEventListener('storage',this.storageListener);
    this.events.once('shutdown',()=>{window.removeEventListener('storage',this.storageListener);shop.replaceChildren();cells.replaceChildren();for(const id of ['staffroom-back','staff-theme-open','staff-expand','staff-rotate','staff-remove','staff-cancel','staff-shop-lounge','staff-shop-work','staff-example','staff-shop-toggle','staff-rug-layer','staff-repair','staff-undo-repair'])$(id).onclick=null;});
    this.refresh('ショップを ひらいて おへやを かざろう！');
  }
  choose(id){
    if(this.exampleMode||this.busy)return;
    const item=furniture(id);if(!item)return;
    if(ownedAvailable(this.state,id)<=0&&(!forSale(id)||this.state.wallet<item.price)){this.refresh(!forSale(id)?'はんばいきかんが おわったよ。':'あと '+(item.price-this.state.wallet)+'円 ひつようだよ。');return;}
    this.selection={kind:'new',item:id};this.shopOpen=false;this.rugMode=item.kind==='rug';
    this.refresh(item.label+' '+(ownedAvailable(this.state,id)>0?'もっている かぐ（無料）':item.price+'円：置くと かいます')+'。みどりの ばしょへ。');
  }
  async tapSlot(id){
    if(this.exampleMode||this.shopOpen||this.busy)return;
    const selection=this.selection;
    this.state=this.app.staffRoom.read();
    if(selection?.kind==='new'){
      const result=await this.apply(room=>purchaseAndPlace(room,selection.item,id));
      if(result.ok){this.selection={kind:'move',slot:id};this.refresh(result.message+'　うごかすことも できるよ。');}
      return;
    }
    if(selection?.kind==='move'){
      if(selection.slot===id){this.selection=null;this.refresh('かぐを えらびなおしたよ。');return;}
      const result=await this.apply(room=>moveFurniture(room,selection.slot,id));
      if(result.ok){this.selection={kind:'move',slot:id};this.refresh(result.message);}
      return;
    }
    if(this.state.placements[id]){
      this.rugMode=furniture(this.state.placements[id])?.kind==='rug';
      this.selection={kind:'move',slot:id};
      this.refresh(furniture(this.state.placements[id]).label+'：いどう・むきかえ・しまう が できるよ。');
    }else this.refresh('ショップから かぐを えらんでね。');
  }
  async apply(operation,clearSelection=false){
    if(this.exampleMode||this.busy)return {ok:false,room:this.state};
    this.busy=true;
    const result=await this.app.staffRoom.change(operation);
    this.busy=false;
    this.state=result.room;
    if(result.ok){this.repairBackup=null;this.repairAfter=null;if(clearSelection)this.selection=null;}
    this.refresh(result.message);
    return result;
  }
  refresh(message){
    const state=this.state,selection=this.selection;
    const selectedItem=selection?.kind==='new'?furniture(selection.item):selection?.kind==='move'?furniture(state.placements[selection.slot]):null;
    $('staff-wallet').textContent=yen(this.exampleMode?this.app.staffRoom.read().wallet:state.wallet);
    const real=this.exampleMode?this.app.staffRoom.read():state;const n=Object.keys(THEMES).filter(id=>unlockedTheme(real,id)).length;$('staff-theme-open').textContent='新しい部屋 '+n+'/3';
    $('staff-level').textContent='おへや Lv.'+state.level+' / '+MAX_ROOM_LEVEL;
    const placedCount=Object.keys(state.placements).length,rugCount=Object.keys(state.placements).filter(id=>id.startsWith('r')&&!id.startsWith('wr')).length;
    const conflictPairs=roomConflicts(state);
    $('staff-count').textContent=(placedCount-rugCount)+' かぐ · ラグ '+rugCount;
    $('staff-repair').hidden=this.exampleMode||!conflictPairs.length;
    $('staff-repair').textContent='重なりを整える（'+conflictPairs.length+'組）';
    $('staff-undo-repair').hidden=this.exampleMode||!this.repairBackup;
    $('staff-rug-layer').disabled=this.exampleMode;
    $('staff-rug-layer').textContent=this.rugMode?'通常の家具へ':'ラグを編集';
    $('staff-rug-layer').setAttribute('aria-pressed',String(this.rugMode));
    $('staff-example').textContent=this.exampleMode?'じぶんのへやへ':'完成例をみる';
    $('staff-example').setAttribute('aria-pressed',String(this.exampleMode));
    $('staff-shop').hidden=!this.shopOpen;
    $('staff-shop-toggle').setAttribute('aria-expanded',String(this.shopOpen));
    $('staff-shop-toggle').textContent=this.shopOpen?'ショップを とじる':'かぐショップを ひらく';
    $('staff-shop-toggle').disabled=this.exampleMode;
    $('staff-expand').disabled=this.exampleMode||state.level>=MAX_ROOM_LEVEL||state.wallet<(EXPANSION_PRICE[state.level]??Infinity);
    $('staff-expand').textContent=state.level>=MAX_ROOM_LEVEL?'さいだいサイズ！':'ひろげる '+EXPANSION_PRICE[state.level]+'円';
    const canRotate=selection?.kind==='move'&&selectedItem&&selectedItem.kind!=='wall';
    $('staff-rotate').disabled=!canRotate;
    $('staff-rotate').setAttribute('aria-label',canRotate?'むきを かえる。いまの むき '+(rotationAt(state,selection.slot)*90)+'度':'むきを かえる（ゆかの かぐのみ）');
    $('staff-remove').disabled=selection?.kind!=='move'||!selectedItem;
    $('staff-cancel').disabled=!selection;
    $('staff-message').textContent=message;
    $('staff-warning').hidden=!this.app.staffRoom.warning;
    $('staff-warning').textContent=this.app.staffRoom.warning;
    for(const item of FURNITURE){const button=this.shopButtons.get(item.id),stored=ownedAvailable(state,item.id);button.hidden=item.category!==this.shopCategory||(!forSale(item.id)&&stored<=0);button.querySelector('small').textContent=stored>0?'もっている '+stored+'こ':item.price+'円'+(item.month?'・'+Number(item.month.slice(-2))+'月限定':'');button.disabled=this.exampleMode;button.setAttribute('aria-pressed',String(selection?.kind==='new'&&selection.item===item.id));}
    const validTargets=new Set(),blockedTargets=new Set();
    for(const slot of ROOM_SLOTS){
      const button=this.cellButtons.get(slot.id),open=slotOpen(slot,state.level),placed=furniture(state.placements[slot.id]);
      const picked=selection?.kind==='move'&&selection.slot===slot.id;
      const candidate=Boolean(open&&selectedItem?.kind===slot.kind&&!picked);
      let canTarget=false;
      if(candidate){
        const trial=selection.kind==='new'?addFurniture(state,selection.item,slot.id):moveFurniture(state,selection.slot,slot.id);
        canTarget=trial.ok;
        (canTarget?validTargets:blockedTargets).add(slot.id);
      }
      // Separate the rug and solid edit hit areas, so each can share a tile.
      const layerVisible=selectedItem?slot.kind===selectedItem.kind:this.rugMode?slot.kind==='rug':slot.kind!=='rug'||Boolean(placed);
      const b=slotBox(slot,state.level,placed?.id??false,Boolean(selection),rotationAt(state,slot.id));
      button.style.left=((b.x-b.w/2)/1280*100)+'%';button.style.top=((b.y-b.h/2)/720*100)+'%';
      button.style.width=(b.w/1280*100)+'%';button.style.height=(b.h/720*100)+'%';
      button.dataset.shape=b.shape;button.style.clipPath=b.clip??'';button.style.zIndex=String(slot.kind==='wall'?1:(!selection&&b.shape==='object'?50+Math.round((b.depth??slot.col+slot.row)*10):(!selection&&b.shape==='rug'?25:5+slot.col+slot.row)));
      button.hidden=!open||!layerVisible;button.disabled=!open||!layerVisible||this.exampleMode||this.shopOpen;
      button.classList.toggle('locked',!open);button.classList.toggle('target',Boolean(canTarget&&!picked));button.classList.toggle('blocked',Boolean(candidate&&!canTarget));button.classList.toggle('picked',Boolean(picked));
      button.setAttribute('aria-pressed',String(Boolean(picked)));
      button.setAttribute('aria-label',(slot.kind==='wall'?(slot.tier==='upper'?(slot.side==='right'?'ランプの よこの かべ':'まどの よこの かべ'):slot.side==='left'?'ひだりの かべ':'みぎの かべ'):slot.kind==='rug'?'ラグの ゆか':'ゆか')+' '+(slot.col+1)+(slot.kind!=='wall'?'、'+(slot.row+1)+' だん':'')+'：'+(!open?'拡張でオープン':placed?placed.label:'あき')+(placed&&placed.kind!=='wall'?'、むき '+(rotationAt(state,slot.id)*90)+'度':'')+(canTarget?'、おける':candidate?'、ぶつかるので おけない':''));
    }
    this.view.render(state,selection,{validTargets,blockedTargets,rugMode:this.rugMode});
  }
  update(){if(!document.hidden)this.app?.audio.startStaffRoom();}
  returnTitle(){if(this.busy)return;transitionOnce(this,()=>this.scene.start('Title'));}
}
