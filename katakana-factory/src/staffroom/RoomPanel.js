import { STAFFROOM_STORAGE_KEY, EXPANSION_PRICE, roomSize, roomConflicts, forSale } from './StaffRoomState.js?v=1.4.0';
import { THEMES, unlockedTheme } from './ThemeRoomCatalog.js?v=1.3.0';
import { seasonalMonthEnd } from './SeasonalCatalog.js?v=1.3.3';
import { roomName } from './RoomEditor.js?v=1.5.0';
import { roomUrl } from './RoomRoute.js';
import { RoomEffects } from './RoomEffects.js?v=1.5.0';

import { RoomViewMode } from './RoomViewMode.js';

const yen=n=>n.toLocaleString('ja-JP')+'円';
const button=(key,label,style='',disabled=false)=>'<button type="button" data-act="'+key+'" class="'+style+'" '+(disabled?'disabled':'')+'>'+label+'</button>';
const art=id=>new URL('../../rooms/assets/preview-'+id+'.png',import.meta.url).href;
const equal=(a,b)=>JSON.stringify(a)===JSON.stringify(b);

export class RoomPanel{
  constructor(root,editor,view,audio,leave,{sample=false,featured}={}){
    Object.assign(this,{root,e:editor,view,audio,leave});
    const e=editor;
    root.className='workroom';root.dataset.theme=e.id;
    root.innerHTML='<header class="wr-head"><h1>'+roomName(e.id)+'</h1><b class="wr-wallet"><span></span></b>'+
      button('rooms','へやをえらぶ','mint')+button('sound','♪ 音')+button('work','おしごとへ','gold')+button('title','タイトルへ')+
      button('hide','ひょうじを かくす')+button('edit','もようがえ','gold')+'</header>'+
      button('restore','ひょうじ')+'<div class="wr-tip" hidden>かぐを タップしてみよう！</div>'+
      '<div class="wr-field"></div><div class="wr-fx" aria-hidden="true"></div>'+
      '<footer class="wr-foot"><div class="wr-info"><span role="status"></span><small></small></div><nav></nav></footer>'+
      '<section class="wr-shop" hidden></section><dialog class="wr-dialog"></dialog>';
    const find=s=>root.querySelector(s);
    this.field=find('.wr-field');this.wallet=find('.wr-wallet span');this.info=find('.wr-info span');
    this.save=find('.wr-info small');this.nav=find('nav');this.drawer=find('section');this.dialog=find('dialog');
    view.monitorArt?.(()=>{
      if(find('[data-act=retry]'))return;
      this.root.insertAdjacentHTML('beforeend','<div class="wr-retry">絵が よみこめないよ。'+button('retry','もういちど')+'</div>');
    });
    this.fx=new RoomEffects(this,find('.wr-fx'));
    this.controller=new AbortController();
    const on=(el,key,fn,options)=>el.addEventListener(key,fn,{...options,signal:this.controller.signal});
    this.life=new RoomViewMode(this,on);
    this.tip=find('.wr-tip');
    on(root,'click',ev=>{
      if(this.multiTouch||ev.pointerType==='touch'&&this.ignoreTouchUntil>performance.now())return;
      const btn=ev.target.closest('button[data-act]');
      if(!btn||btn.disabled||e.busy||this.down||this.fx.blocked)return;
      const key=btn.dataset.act;
      // A second tap on the old card can land on the newly exposed confirmation.
      if(key==='place'&&ev.detail>0&&this.cardTap&&performance.now()-this.cardTap.at<450&&
          Math.hypot(ev.clientX-this.cardTap.x,ev.clientY-this.cardTap.y)<40)return;
      if(key.startsWith('item-'))this.cardTap={at:performance.now(),x:ev.clientX,y:ev.clientY};
      this.act(key);
    });
    on(root,'pointerdown',ev=>{if(ev.isPrimary)audio.unlock?.()});
    on(this.drawer,'wheel',ev=>{
      const row=find('.wr-row');if(!row||Math.abs(ev.deltaX)>Math.abs(ev.deltaY))return;
      row.scrollLeft+=ev.deltaY;ev.preventDefault();
    },{passive:false});
    on(window,'keydown',ev=>{
      if(ev.key==='Escape'&&!this.dialog.open&&!e.busy&&!this.fx.blocked)this.cancel();
    });
    on(this.dialog,'close',()=>{if(!this.dialog.open)this.dialog.replaceChildren()});
    this.pointers(on);
    const sync=()=>{
      this.abortPointer();this.fx.end();this.dialog.close();this.drawer.hidden=true;this.nav.inert=false;
      this.life.reset();e.refresh();e.showSample(e.locked);this.render('へやの きろくを よみなおしたよ。');
    };
    on(window,'storage',ev=>{if(!ev.key||ev.key===STAFFROOM_STORAGE_KEY)sync()});
    on(window,'pagehide',()=>{this.abortPointer();this.fx.end();e.reset()});
    on(window,'pageshow',ev=>{if(ev.persisted)sync()});
    on(window,'blur',()=>this.abortPointer());
    on(document,'visibilitychange',()=>{if(document.hidden){this.abortPointer();this.fx.end()}});
    this.resize=new ResizeObserver(()=>{view.resize?.(this.field);this.life.align();this.draw()});
    this.resize.observe(this.field);
    e.showSample(sample);view.resize?.(this.field);this.life.align();this.render();
    if(featured&&!e.sample)this.shop(false,'all',featured);
  }
  destroy(){
    clearTimeout(this.tipTimer);this.life.destroy();this.e.disposed=true;this.controller.abort();this.resize.disconnect();this.pager?.disconnect();this.fx.end();this.dialog.close();this.root.remove();
  }
  draw(frame){this.view.paint(this.e,frame)}
  display(clean){
    this.root.toggleAttribute('data-clean',clean);
    this.tip.hidden=true;
    this.view.resize?.(this.field);this.life.align();
  }
  setViewing(value){
    if(this.down||this.fx.blocked||!this.drawer.hidden||!this.e.setViewing(value))return;
    this.fx.end();this.life.reset();
    this.root.toggleAttribute('data-view',value);
    this.root.querySelector('[data-act=edit]').textContent=this.e.sample?'完成例へ':'もようがえ';
    this.display(false);
    this.render();
    if(value&&!this.hinted&&this.e.objects().length){
      this.hinted=true;this.tip.hidden=false;
      this.tipTimer=setTimeout(()=>{this.tip.hidden=true},3200);
    }
  }
  cancel(){
    if(this.e.viewing){this.abortPointer();this.display(false);return}
    this.abortPointer();this.fx.end();this.e.reset();this.drawer.hidden=true;this.nav.inert=false;this.dialog.close();
    this.render();this.audio.playSfx('empty_tap');
  }
  render(message){
    const e=this.e,p=e.selection,newItem=p?.kind==='new',item=p&&e.item(p.type),hasUndo=e.history.length>0;
    this.wallet.textContent=yen(e.state.wallet);
    this.save.textContent=e.storage.warning?'⚠ ほぞんできないよ':e.sample?'見学中':'● 自動ほぞん';
    this.save.classList.toggle('warn',!!e.storage.warning);
    let text=e.rug?'ラグを タップしてね。':'かぐを タップすると うごかせるよ。';
    const shop=button('shop','かぐショップ','gold bag'),undo=button('undo','↶ もどす','',!hasUndo);
    const cancel=button('cancel','やめる'),qty=e.items.reduce((n,t)=>n+e.stock(t.id),0);
    let controls=shop+button('stock','もちもの'+(qty?' ×'+qty:''),'mint box')+button('sample','完成例')+(hasUndo?undo:'')+button('more','そのほか');
    if(e.sample){
      text=e.locked?'あと '+yen(THEMES[e.id].unlockAt-e.state.lifetimeEarned)+' かせぐと ひらくよ！':'完成例を 見ているよ。';
      controls=button(e.locked?'home':'back','じぶんのへやへ','mint');
    }else if(p){
      const rotate=item.kind==='wall'?'':button('rotate','むきをかえる');
      if(newItem){
        const valid=e.can(e.target);
        text=item.label+'　'+(p.free?'もっている かぐ ・ 0円':yen(item.price)+'　のこり '+yen(e.state.wallet-item.price))+(valid?'':'　× ここには おけないよ');
        controls=shop+rotate+button('place','ここにおく','mint',!valid)+cancel;
      }else{
        text=item.label+'　'+(item.kind==='wall'?'かべ':'ゆか')+'を タップして うごかそう';
        controls=rotate+button('store','しまう','mint')+undo+cancel;
      }
    }else if(e.rug)controls=cancel;
    else if(!e.objects().length)text='かぐショップで かぐを えらぼう！';
    if(!p&&!e.rug)controls+=button('view','ながめる','mint');
    if(e.viewing){
      controls='';
      this.root.querySelector('[data-act=edit]').textContent=e.sample?'完成例へ':'もようがえ';
    }
    if(this.controls!==controls){this.nav.innerHTML=controls;this.controls=controls}
    this.info.textContent=message||e.storage.warning||text;this.draw();
  }
  modal(title,html){
    this.dialog.innerHTML='<h2>'+title+'</h2>'+html;
    if(!this.dialog.open)this.dialog.showModal();
    this.dialog.scrollTop=0;
  }
  rooms(){
    this.cancel();
    const e=this.e,total=e.state.lifetimeEarned;
    const cards=['home',...Object.keys(THEMES)].map(id=>{
      const goal=THEMES[id]?.unlockAt||0,open=!goal||unlockedTheme(e.state,id);
      const image=art(id);
      return '<article data-theme="'+id+'"><img alt="" src="'+image+'"><strong>'+roomName(id)+'</strong>'+
        (goal?'<span>'+yen(total)+' / '+yen(goal)+'</span><progress value="'+Math.min(goal,total)+'" max="'+goal+'"></progress>':
          '<span>ひろさ Lv.'+e.state.level+'</span><progress value="'+e.state.level+'" max="3"></progress>')+
        '<b>'+(open?id===e.id?'いまのへや':'ひらいているよ':'あと '+yen(goal-total))+'</b>'+
        (open?button('go-'+id,'このへやへ','mint'):'')+button('see-'+id,'完成例をみる')+'</article>';
    });
    this.modal('へやをえらぶ','<p>これまでに かせいだ おかね　'+yen(total)+'　<br>かぐを かっても へらないよ！</p><div class="wr-cards">'+cards.join('')+'</div>'+button('close','とじる'));
  }
  more(){
    const e=this.e,price=EXPANSION_PRICE[e.state.level];
    this.modal('そのほか','<div class="wr-more">'+
      (e.home&&price?button('expand','へやを ひろげる　'+yen(price),'gold'):'')+
      (e.home&&Object.values(e.state.placements).includes('rug')?button('rug','ラグを編集'):'')+
      (e.home&&roomConflicts(e.state).length?button('repair','重なりを なおす'):'')+
      button('clear','ぜんぶ しまう','danger',!e.objects().length)+button('close','とじる')+'</div>');
  }
  sound(){
    const a=this.audio,s=a.settings;
    this.modal('音と うごき','<div class="wr-sound">'+button('mute',s.muted?'音を だす':'音を けす','mint')+
      ['master','bgm','sfx'].map((key,i)=>'<label>'+['ぜんたい','BGM','こうか音'][i]+'<input type="range" value="'+Math.round(s[key]*100)+'" data-vol="'+key+'"></label>').join('')+
      '</div>'+button('close','とじる'));
    const group=this.dialog.querySelector('.wr-sound');
    group.insertAdjacentHTML('beforeend','<label>うごき<select><option value="full">ふつう</option><option value="quiet">ひかえめ</option><option value="off">なし</option></select></label>');
    const select=group.querySelector('select');
    select.value=this.life.mode;
    select.onchange=()=>this.life.setMotion(select.value);
    if(a.bgmButton)this.dialog.querySelector('.wr-sound').prepend(a.bgmButton);
    for(const input of this.dialog.querySelectorAll('input')){
      input.oninput=()=>a.setVolume(input.dataset.vol,+input.value/100);
      input.onchange=()=>a.playSfx('good');
    }
  }
  shop(stock=false,cat='all',featured){
    this.fx.end();const e=this.e;e.reset();this.render();this.drawer.hidden=false;this.nav.inert=true;
    this.stock=stock;
    const cats=e.home?[['lounge','くつろぎ'],['work','おしごと']]:[['large','大きめ'],['small','小さめ']];
    let items=e.items.filter(t=>stock?e.stock(t.id)>0:!e.home||forSale(t.id));
    items=items.filter(t=>cat==='all'||cat===t.category).sort((a,b)=>Number(!!b.month)-Number(!!a.month));
    const cards=items.map(t=>{
      const n=e.stock(t.id),lack=n?0:t.price-e.state.wallet;
      const badge=t.month&&!stock?'<small>今月限定 ・ '+seasonalMonthEnd(t.month)+'</small>':'';
      return button('item-'+t.id,badge+'<img src="'+this.view.icon(t.id)+'" alt=""><b>'+t.label+'</b><span>'+
        (n?'もちもの ×'+n+' ・ 0円':yen(t.price))+'</span>'+(lack>0?'<em>あと'+yen(lack)+'</em>':n&&!stock?'<em>ねだん '+yen(t.price)+'</em>':''),
        'wr-card'+(lack>0?' low':'')+(featured===t.id?' featured':''));
    });
    this.drawer.innerHTML='<div class="wr-tabs">'+button('shop','かぐショップ',stock?'':'gold')+button('stock','もちもの',stock?'mint':'')+
      (stock?'':[['all','ぜんぶ'],...cats].map(([k,v])=>button('cat-'+k,v,k===cat?'mint':'')).join(''))+
      button('cancel','とじる')+'</div><div class="wr-detail" role="status"></div><div class="wr-list">'+
      button('prev','<span aria-label="前のかぐ">◀</span>')+'<div class="wr-row">'+(cards.join('')||'<p>しまった かぐは ここに はいるよ。</p>')+'</div>'+button('next','<span aria-label="つぎのかぐ">▶</span>')+'</div>';
    const row=this.drawer.querySelector('.wr-row');
    const pages=this.drawer.querySelectorAll('.wr-list>button');
    const paginate=()=>{
      const fits=row.scrollWidth<=row.clientWidth+1;
      for(const arrow of pages)arrow.style.visibility=fits?'hidden':'';
      pages[0].disabled=row.scrollLeft<=1;
      pages[1].disabled=row.scrollLeft+row.clientWidth>=row.scrollWidth-1;
    };
    this.pager?.disconnect();this.pager=new ResizeObserver(paginate);this.pager.observe(row);
    row.onscroll=paginate;paginate();
    this.detail=this.drawer.querySelector('.wr-detail');
    this.detail.textContent=stock?'もっている かぐは 何度でも 0円！':'かぐを えらんで、へやに おいてみよう！';
    if(featured&&items.some(t=>t.id===featured))this.describe(featured);
  }
  describe(type){
    const e=this.e,t=e.item(type),lack=t.price-e.state.wallet;
    this.detail.textContent=t.label+'　'+(e.stock(type)>0?'もっている かぐ ・ 0円':yen(t.price)+(lack>0?'　あと '+yen(lack)+' ひつようだよ':'　タップして おいてみよう'));
    for(const b of this.drawer.querySelectorAll('.wr-card'))b.classList.toggle('featured',b.dataset.act==='item-'+type);
  }
  act(key){
    const e=this.e,p=e.selection;
    if(e.viewing&&!['sound','mute','close','rooms','edit','hide','restore','retry'].includes(key)&&!key.startsWith('go-')&&!key.startsWith('see-'))return;
    if(key.startsWith('cat-'))return this.shop(false,key.slice(4));
    if(key.startsWith('item-')){
      const type=key.slice(5);
      e.reset();this.describe(type);
      if(this.stock&&!e.stock(type))return this.shop(true);
      if((e.home&&!e.stock(type)&&!forSale(type))||!e.choose(type)){
        if(e.home&&!forSale(type))this.detail.textContent='はんばいは おわったよ。';
        this.render();return;
      }
      this.drawer.hidden=true;this.nav.inert=false;this.audio.playSfx('empty_tap');this.render();return;
    }
    if(key.startsWith('go-')||key.startsWith('see-')){
      const sample=key.startsWith('see-'),id=key.split('-')[1];
      this.dialog.close();
      if(id!==e.id)return this.navigate(roomUrl(id,sample));
      this.life.reset();e.showSample(sample);this.render();return;
    }
    switch(key){
      case 'view':return this.setViewing(true);
      case 'edit':return this.setViewing(false);
      case 'hide':case 'restore':return this.display(key==='hide');
      case 'work':case 'title':return this.navigate(key);
      case 'home':return this.navigate(roomUrl('home'));
      case 'retry':this.root.querySelector('.wr-retry')?.remove();return this.view.retryArt();
      case 'sound':return this.sound();
      case 'mute':this.audio.setMuted(!this.audio.settings.muted);return this.sound();
      case 'rooms':return this.rooms();
      case 'more':return this.more();
      case 'shop':case 'stock':this.audio.playSfx('order_change');return this.shop(key==='stock');
      case 'prev':case 'next':{
        const row=this.drawer.querySelector('.wr-row');row.scrollBy({left:(key==='next'?1:-1)*row.clientWidth*.86,behavior:'smooth'});return;
      }
      case 'sample':case 'back':this.life.reset();e.showSample(key==='sample');return this.render();
      case 'close':return this.dialog.close();
      case 'cancel':return this.cancel();
      case 'clear':return this.modal('かぐを ぜんぶ しまう？','<p>このへやの かぐだけ しまうよ。<br>かった かぐは なくならないよ！</p>'+button('close','やめる')+button('yes-clear','ぜんぶ しまう','danger'));
      case 'expand':{
        const n=roomSize(e.state.level),price=EXPANSION_PRICE[e.state.level],rest=e.state.wallet-price;
        return this.modal('おへやを ひろげる？','<p>'+n+' × '+n+'　→　'+(n+1)+' × '+(n+1)+' マス</p><p>ひつよう　'+yen(price)+'<br>'+(rest<0?'あと '+yen(-rest)+' ひつようだよ':'のこり　'+yen(rest))+'</p>'+button('close','やめる')+button('yes-expand','ひろげる','gold',rest<0));
      }
      case 'rug':this.dialog.close();e.rug=true;return this.render();
      case 'yes-expand':case 'yes-clear':case 'repair':this.dialog.close();return this.apply(key.replace('yes-',''));
      case 'rotate':{
        const rot=(p.rot+1)%4;
        if(p.kind==='move')return this.apply(key,e.home?p:{key:p.key,type:p.type,u:p.u,v:p.v,rot});
        p.rot=rot;
        e.findPositions(e.target&&{...e.target,rot});this.audio.playSfx('empty_tap');return this.render();
      }
      case 'place':if(p?.kind==='new'&&e.can(e.target))return this.apply(key);break;
      case 'undo':case 'store':return this.apply(key);
    }
  }
  navigate(to){
    this.life.reset();this.abortPointer();this.fx.end();this.e.reset();this.dialog.close();this.leave(to);
  }
  async apply(action,target=this.e.target){
    const e=this.e,p=e.selection;
    if(e.viewing||e.busy||this.fx.blocked||e.sample)return;
    this.fx.end();
    const result=await e.commit(action,target);
    if(!result)return;
    if(!result.ok){
      if(e.locked)e.showSample(true);
      else if(action==='rotate'&&!result.warning){
        const obj=e.objects().find(o=>o.key===p.key&&o.type===p.type);
        if(obj)e.choose(obj.type,obj);
      }
      return this.render(result.message);
    }
    const name=p?e.item(p.type).label:'';
    if(['rotate','move'].includes(action)){
      const obj=e.objects().find(o=>o.key===(e.home?target.slot:p.key));
      if(obj)e.choose(obj.type,obj);
    }
    const msg={undo:'ひとつ もどしたよ。',clear:'ぜんぶ しまったよ！',repair:'せいり できたよ！',expand:'おへやが ひろくなった！',
      place:name+(result.spent?'が とどいた！':'を おいたよ！'),store:name+'を しまったよ！'};
    this.render(msg[action]);if(action!=='undo')this.fx.play(action,p,target,result.spent);
  }
  abortPointer(){
    const d=this.down;if(!d)return;
    this.down=null;if(this.field.hasPointerCapture(d.id))this.field.releasePointerCapture(d.id);
    if(!d.look){this.e.target=d.target;this.render()}
  }
  pointers(on){
    const field=this.field,e=this.e,view=this.view;
    const touches=new Set();
    on(window,'pointerdown',ev=>{
      if(ev.pointerType==='touch'){
        touches.add(ev.pointerId);this.multiTouch=touches.size>1;
      }
      if(this.down&&ev.pointerId!==this.down.id)this.abortPointer();
    },{capture:true});
    for(const name of ['pointerup','pointercancel'])on(window,name,ev=>{
      touches.delete(ev.pointerId);
      if(this.multiTouch&&!touches.size){this.multiTouch=false;this.ignoreTouchUntil=performance.now()+250}
    },{capture:true});
    on(window,'blur',()=>{touches.clear();this.multiTouch=false});
    on(field,'pointerdown',ev=>{
      if(this.multiTouch||!ev.isPrimary||ev.button!==0||e.busy||this.fx.blocked||this.down)return;
      if(e.viewing){
        this.down={look:true,id:ev.pointerId,x:ev.clientX,y:ev.clientY};
        field.setPointerCapture(ev.pointerId);return;
      }
      if(e.sample)return;
      if(!this.drawer.hidden)return this.cancel();
      this.fx.end();
      const pt=view.point(ev),hit=e.selection?.kind==='new'?null:view.hit(pt,e);
      const fresh=hit&&hit.key!==e.selection?.key;
      if(fresh){
        e.choose(hit.type,hit);this.render();this.fx.play('pick',hit,hit,0);
      }
      if(!e.selection)return;
      const p=e.selection,anchor=p.kind==='move'?view.center(p):e.target&&view.center(e.target);
      const grab=hit||p.kind==='new'&&e.target&&view.onGhost(pt,e.target);
      this.down={id:ev.pointerId,x:ev.clientX,y:ev.clientY,target:e.target,hit,dx:grab?anchor.x-pt.x:0,dy:grab?anchor.y-pt.y:0};
      field.setPointerCapture(ev.pointerId);
    });
    const update=ev=>{
      const d=this.down,p=e.selection;
      if(!d||d.id!==ev.pointerId)return;
      if(Math.hypot(ev.clientX-d.x,ev.clientY-d.y)>6)d.drag=true;
      if(d.look||!p)return;
      if(!d.drag&&ev.type==='pointermove')return;
      if(d.hit&&!d.drag)return;
      const pt=view.point(ev),rect=field.getBoundingClientRect();
      const q=ev.clientX<rect.left||ev.clientX>rect.right||ev.clientY<rect.top||ev.clientY>rect.bottom?null:
        view.candidate(p,pt.x+(d.drag?d.dx:0),pt.y+(d.drag?d.dy:0));
      if(!equal(e.target,q)){
        this.fx.end();e.target=q;this.render();
        if(d.drag)this.info.textContent=e.can(q)?'ここに おけるよ！':'× べつの ばしょを えらんでね。';
      }
    };
    on(field,'pointermove',update);
    on(field,'pointerup',ev=>{
      const d=this.down;if(!d||d.id!==ev.pointerId)return;
      update(ev);this.down=null;
      if(d.look){
        if(!d.drag&&e.viewing){
          const hit=view.hit(view.point(ev),e);
          if(hit){this.tip.hidden=true;this.life.tap(hit)}
          else if(this.root.hasAttribute('data-clean'))this.display(false);
        }
        return;
      }
      if(!e.selection||d.hit&&!d.drag)return;
      if(e.selection.kind==='new'){
        if(d.drag&&!e.target)e.target=d.target;
        this.render();return;
      }
      const q=e.target;e.target=d.target;
      if(!e.can(q))return this.render('× ここには おけないよ。');
      const p=e.selection;
      if(e.home?q.slot===p.slot:q.u===p.u&&q.v===p.v)return this.render();
      this.apply('move',q);
    });
    for(const key of ['pointercancel','lostpointercapture'])on(field,key,ev=>{if(this.down?.id===ev.pointerId)this.abortPointer()});
  }
}
