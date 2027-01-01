(function () {
  "use strict";
  const app = MapSymbolNinja, catalog = app.TrainingBackgrounds;

  const problems = { stale: "所持数が変わったよ。もう一度えらんでね。", insufficient: "小判が足りないよ。",
    expired: "今月の販売は終了したよ。", "save-failed": "保存できませんでした。小判を確認してね。", unowned: "まだ持っていない場所だよ。" };
  const roomStore = () => { try { return window.localStorage; } catch (_) { return null; } };
  const noModal = () => !document.querySelector("#training-background-shop,#save-info,#sound-settings,#orientation-overlay.active");
  const hasTexture = (scene,item) => !item.month || scene.textures.exists(item.textureKey);
  function open(scene, notice) {
    if (!noModal() || scene.transitionLock || !scene.input.enabled || !scene.scene.isActive()) return false;
    const previousFocus = document.activeElement, nav = scene.navigation, wasNav = nav?.enabled, wasInput = scene.input.enabled;
    scene.input.enabled = false; nav?.setEnabled(false);
    const shade = document.createElement("div"); shade.id = "training-background-shop";
    shade.innerHTML = `<section class="training-bg-card" role="dialog" aria-modal="true" aria-labelledby="training-bg-heading">
      <header><h2 id="training-bg-heading" tabindex="-1"></h2><button type="button" data-close aria-label="閉じる">×</button></header>
      <div class="training-bg-body"></div><footer><p role="status" id="training-bg-status"></p>
      <button type="button" data-close>とじる</button></footer></section>`;
    const siblings = Array.from(document.body.children).map(element => ({ element, inert: element.inert }));
    siblings.forEach(({element}) => { element.inert = true; });
    const body = shade.querySelector(".training-bg-body"), status = shade.querySelector("[role=status]");
    let closed = false, busy = false, unsub = null, selected = null;
    function close(restore) {
      if (closed || (busy && restore)) return;
      closed = true; unsub?.(); shade.remove();
      siblings.forEach(({element,inert}) => { element.inert = inert; });
      scene.events.off("shutdown", shutdown);
      if (restore) { scene.input.enabled = wasInput; nav?.setEnabled(wasNav !== false); if (previousFocus?.isConnected) previousFocus.focus?.({preventScroll:true}); }
    }
    const shutdown = () => close(false);
    shade.querySelectorAll("[data-close]").forEach(el => el.onclick = () => close(true));
    shade.addEventListener("keydown", e => {
      e.stopPropagation();
      if(e.repeat){ e.preventDefault(); return; }
      if (e.key === "Escape") { e.preventDefault(); close(true); return; }
      if (e.key !== "Tab") return;
      const focusables = [...shade.querySelectorAll("button:not(:disabled),[tabindex='0']")];
      if (!focusables.length) return;
      const index = focusables.indexOf(document.activeElement);
      if (e.shiftKey ? index <= 0 : index < 0 || index === focusables.length - 1) {
        e.preventDefault(); focusables[e.shiftKey ? focusables.length - 1 : 0].focus();
      }
    });
    for (const event of ["pointerdown","pointermove","pointerup","click","keyup"]) shade.addEventListener(event,e=>e.stopPropagation());
    function button(text, action) {
      const el = document.createElement("button"); el.type="button"; el.textContent=text; el.onclick=action; return el;
    }
    function preview(item) {
      const image = document.createElement("img"); image.alt = item.name + "の背景プレビュー"; image.src = item.path;
      image.onerror = () => { image.removeAttribute("src"); image.alt = "背景を読み込めません"; };
      return image;
    }
    function text(tag, value, className="") { const node=document.createElement(tag); node.textContent=value; if(className)node.className=className; return node; }
    function render(state) {
      if (closed) return;
      const active = document.activeElement, activeId = active?.dataset?.bgId, keepAction = active?.id === "training-bg-action";
      const items = catalog.forDisplay(state).filter(i=>state.ownedBackgrounds.includes(i.id));
      if (!items.some(item => item.id === selected)) selected = state.equippedBackground;
      if (!items.some(item => item.id === selected)) selected = catalog.defaultId;
      const item = catalog.get(selected), owned = state.ownedBackgrounds.includes(item.id), equipped = state.equippedBackground === item.id;
      const scroll = body.querySelector(".training-bg-list")?.scrollTop || 0;
      body.replaceChildren();
      const wallet = text("p","持っている修行場は、いつでも無料でかえられるよ。","training-bg-wallet");
      const cols = document.createElement("div"); cols.className="training-bg-columns";
      const list = document.createElement("div"); list.className="training-bg-list"; list.setAttribute("role","group"); list.setAttribute("aria-label","持っている修行場をえらぶ");
      for (const option of items) {
        const b=button("",()=>{selected=option.id;status.textContent="";render(app.economy.getState());});
        b.append(text("span",option.name),text("small",state.equippedBackground===option.id?"使用中":"持っている"));
        b.disabled=busy; b.dataset.bgId=option.id; b.setAttribute("aria-pressed",String(option.id===selected)); list.append(b);
      }
      const details=document.createElement("div"); details.className="training-bg-preview";
      details.append(preview(item),text("h3",item.name));
      const available = hasTexture(scene,item);
      const action = button(equipped?"使用中":"ここにかえる",async()=>{
        if(busy || !owned || equipped) return;
        busy=true; render(app.economy.getState());
        let result;
        try { result=await app.economy.equipBackground(item.id,state.revision); }
        catch { result={status:"save-failed"}; }
        busy=false;
        if(closed)return;
        if(result.persisted && result.status==="equipped"){close(true);return;}
        status.textContent=problems[result.status] || "記録を確認してね。";
        render(app.economy.getState());
      });
      action.id="training-bg-action"; action.disabled=busy||equipped||!owned||Boolean(state.problem)||state.checking||!available;
      details.append(action);
      if(!available)details.append(text("p","背景を読み込めないよ。ページを開きなおしてね。"));
      if(state.problem)details.append(text("p",state.problem));
      const go = button("忍具屋で見る",visitShop); go.disabled=busy;
      list.append(go); cols.append(list,details);body.append(wallet,cols);
      list.scrollTop = scroll;
      const chosen=list.querySelector('[aria-pressed="true"]');
      if(chosen && (!activeId || activeId===selected))chosen.scrollIntoView({block:"nearest"});
      if(activeId) list.querySelector("[data-bg-id='"+activeId+"']")?.focus({preventScroll:true});
      else if(keepAction&&!action.disabled)action.focus({preventScroll:true});
    }
    function visitShop(){
      if(busy||closed)return;
      const from=scene.scene.key;
      close(true);
      app.UI.transition(scene,"SwordSelectScene",{from,tab:"background",rank:scene.rank,notice:scene.notice,focus:nav?.index});
    }
    if (notice) {
      const item = notice; shade.querySelector("h2").textContent="今月の修行場がとどいたよ！";
      body.classList.add("training-bg-notice");
      body.append(preview(item), text("h3",item.name), text("p",Number(item.month.slice(-2))+"月限定・小判"+item.price+"枚。\n買ったら ずっと使えるよ。"),
        button("忍具屋で見る",visitShop));
    } else {
      shade.querySelector("h2").textContent="修行場をかえる";
      app.economy.load(); render(app.economy.getState());
      unsub=app.economy.subscribe(render); app.economy.checkAvailability();
    }
    scene.events.once("shutdown",shutdown); document.body.append(shade);
    shade.querySelector("h2").focus({preventScroll:true}); return true;
  }
  function maybeAnnounce(scene) {
    const item=catalog.current();
    if(!item || app.economy.development || !hasTexture(scene,item))return;
    const show=()=>{const storage=roomStore();if(!catalog.noticeSeen(item.id,storage)&&catalog.current()?.id===item.id&&open(scene,item))catalog.markSeen(item.id,storage);};
    try {
      if(window.navigator?.locks?.request)window.navigator.locks.request(catalog.seenKey,show).catch(()=>show());
      else show();
    } catch (_) { show(); }
  }
  // Share the shop's actual room, mascot, keyboard handling and transaction lock.
  class Counter {
    constructor(scene) {
      this.scene=scene;
      this.id=catalog.current()?.id || app.economy.getState().equippedBackground;
      this.board=document.createElement("section");
      this.board.className="stock-board place-board";
      this.board.setAttribute("aria-label","修行場の売り場");
      this.board.innerHTML=`
        <div class="place-feature">
          <header><h2></h2><span class="stamp"></span></header>
          <div class="landscape"><img alt=""></div>
          <div class="place-buy"><p></p><button class="crest" data-place-action="select"></button></div>
        </div>
        <div class="place-options"><h3>修行場えらび</h3>
          <div class="place-list" role="group" aria-label="修行場の一覧"></div></div>
        <div class="place-status" role="status"></div>`;
      scene.items.root.append(this.board);
      this.q=s=>this.board.querySelector(s);
      this.photo=this.q(".landscape img");
      this.photo.onload=()=>{ if(!this.board.hidden)this.render(); };
      this.photo.onerror=()=>{ if(!this.board.hidden)this.render(); };
      const check=()=>{
        if(scene.tab!=="background" || scene.busy || !scene.panel.isConnected)return;
        if(this.month!==catalog.getMonth()){
          if(scene.purchaseDialog)scene.closePurchase();
          this.id=catalog.current()?.id || app.economy.getState().equippedBackground;
          this.render("月がかわったよ。ページを開きなおしてね。");
        }
      };
      this.watch=setInterval(check,15000);
      document.addEventListener("visibilitychange",check,{signal:scene.abort.signal});
    }
    destroy(){clearInterval(this.watch);this.photo.onload=this.photo.onerror=null;}
    greet(){
      const s=app.economy.getState(), offer=catalog.current();
      this.q(".place-list").scrollTop=0;
      this.id=offer?.id || s.equippedBackground;
      if(offer&&!s.ownedBackgrounds.includes(offer.id)&&s.wallet<offer.price)
        this.scene.items.say("troubled","あと "+(offer.price-s.wallet)+"枚で 買えるよ",4000);
      else this.scene.items.say("recommend",offer&&!s.ownedBackgrounds.includes(offer.id)?"今月は「"+offer.name+"」"+(offer.name.length>5?"\n":"")+"でござる！":"どこで 修行するでござる？",5000);
    }
    select(id){
      if(this.scene.tab!=="background"||this.scene.busy||this.scene.purchaseDialog)return;
      const s=app.economy.getState();
      if(!catalog.forDisplay(s).some(i=>i.id===id))return;
      this.id=id;this.render();
      const item=catalog.get(id),owned=s.ownedBackgrounds.includes(id),lack=item.price-s.wallet;
      if(!owned&&lack>0)this.scene.items.say("troubled","あと "+lack+"枚で 買えるよ");
      else this.scene.items.say("recommend",owned?"いつでも 無料でかえられるよ":"買ったら ずっと使えるよ！");
    }
    render(message){
      const s=app.economy.getState(), room=this.scene.items;
      this.month=catalog.getMonth();
      const offer=catalog.current(),items=catalog.forDisplay(s);
      if(offer && items.includes(offer))items.unshift(...items.splice(items.indexOf(offer),1));
      if(!items.some(i=>i.id===this.id))this.id=s.equippedBackground;
      const item=catalog.get(this.id)||catalog.get(catalog.defaultId);
      const owned=s.ownedBackgrounds.includes(item.id),equipped=s.equippedBackground===item.id;
      const fail=["saved-data-unavailable","storage-unavailable"].includes(s.problemCode);
      room.q(".purse span").textContent=fail?"—":s.wallet.toLocaleString("ja-JP");
      room.q(".purse").classList.toggle("long",s.wallet>9999999);
      const list=this.q(".place-list");
      const key=items.map(i=>i.id).join(",");
      if(key!==this.listKey){
        this.listKey=key;
        list.replaceChildren(...items.map(i=>{
          const row=document.createElement("button");
          row.dataset.place=i.id;
          row.innerHTML='<img alt=""><b></b><span></span>';
          row.firstChild.src=i.path;
          row.children[1].textContent=i.name;
          return row;
        }));
      }
      items.forEach((i,j)=>{
        const row=list.children[j],using=i.id===s.equippedBackground;
        row.setAttribute("aria-pressed",String(i===item));
        row.lastChild.textContent=using?"使用中":s.ownedBackgrounds.includes(i.id)?"持っている":i.price+"枚";
        row.classList.toggle("in-use",using);
      });
      this.q("h2").textContent=item.name;
      const stamp=this.q(".stamp");
      stamp.textContent=owned?(equipped?"使用中":"持っている"):Number(item.month.slice(-2))+"月限定";
      stamp.classList.toggle("owned",owned);
      if(this.photo.getAttribute("src")!==item.path)this.photo.src=item.path;
      this.photo.alt=item.name;
      const available=hasTexture(this.scene,item)&&this.photo.complete&&this.photo.naturalWidth>0;
      const action=this.q("[data-place-action]"),short=!owned&&s.wallet<item.price;
      this.q(".place-buy p").textContent=owned?"いつでも 無料で変更":"買ったら ずっと使えるよ";
      action.textContent=equipped?"使用中":owned?"ここにかえる":item.price+"枚で買う";
      action.disabled=!!(s.problem||s.checking||this.scene.busy||equipped||!available||short||(!owned&&!catalog.isForSale(item.id)));
      const error=(s.problem?"保存先を確認してね。今は変更できないよ。":"")||(!available&&this.photo.complete?"背景を読み込めないよ。もう一度 開きなおしてね。":"");
      this.q(".place-status").textContent=error||message||(short?"あと "+(item.price-s.wallet)+"枚で 買えるよ！":"景色がかわるよ。強さや点数は そのまま！");
    }
    act(){
      const scene=this.scene,s=app.economy.getState(),item=catalog.get(this.id);
      if(scene.tab!=="background"||scene.busy||scene.purchaseDialog||!item||this.q("[data-place-action]").disabled)return;
      if(s.ownedBackgrounds.includes(item.id))return this.save(false);
      if(!catalog.isForSale(item.id))return this.render("今月の販売は終了したよ。");
      scene.confirmId=item.id; scene.confirmRevision=s.revision; scene.restoreFocus=document.activeElement;
      const box=document.createElement("div");
      box.className="sword-effects-backdrop shop-confirm field-confirm";
      box.innerHTML=`<section class="sword-effects-dialog" role="dialog" aria-modal="true" aria-labelledby="purchase-title">
        <h2 id="purchase-title"></h2><img class="shop-confirm-art" alt="">
        <p class="shop-confirm-price"><img src="${app.ShopAssetData.ninja_koban_front}" alt="小判">${item.price}枚</p>
        <p>小判　${s.wallet}枚 → <b>${s.wallet-item.price}枚</b></p>
        <p>買うと この修行場にかわるよ。</p>
        <div class="shop-confirm-actions"><button data-sword-action="purchase-cancel">やめる</button>
        <button class="sword-equip" data-sword-action="purchase-confirm">かう！</button></div></section>`;
      box.querySelector("h2").textContent=item.name+"を 買う？";
      box.querySelector(".shop-confirm-art").src=item.path;
      for(const child of scene.panel.children)child.inert=true;
      scene.purchaseDialog=box;scene.panel.append(box);
      box.querySelector("button").focus({preventScroll:true});
    }
    async save(buy){
      const scene=this.scene,id=buy?scene.confirmId:this.id;
      if(scene.busy||!id||scene.tab!=="background")return;
      const rev=buy?scene.confirmRevision:app.economy.getState().revision;
      scene.busy=true;scene.confirmId=null;
      scene.purchaseDialog?.querySelectorAll("button").forEach(el=>el.disabled=true);
      scene.panel.focus({preventScroll:true});
      this.render("保存しているよ…");
      let result;
      try { result=await app.economy[buy?"purchaseBackground":"equipBackground"](id,rev); }
      catch {result={status:"save-failed"};}
      if(!this.board.isConnected)return;
      scene.busy=false;
      if(buy)scene.closePurchase();
      const ok=result.changed&&result.persisted&&result.status===(buy?"purchased":"equipped");
      if(ok){
        if(buy)try{window.ninjaAudio.play("shopCoin");}catch{}
        scene.items.say("happy",buy?"まいどありでござる！":"ここで 修行でござるな！");
        this.render(catalog.get(id).name+" にかえたよ！");
      } else {
        scene.items.say("troubled","記録を たしかめてね");
        this.render(problems[result.status]||"変更を確認できないよ。記録を確認してね。");
      }
      this.q('.place-list [aria-pressed="true"]')?.focus({preventScroll:true});
    }
  }

  app.TrainingBackgroundShop = Object.freeze({open,maybeAnnounce,Counter});
})();
