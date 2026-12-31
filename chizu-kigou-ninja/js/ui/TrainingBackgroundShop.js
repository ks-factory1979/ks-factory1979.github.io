(function () {
  "use strict";
  const app = MapSymbolNinja, catalog = app.TrainingBackgrounds;
  const label = item => item.month ? item.month.replace("-", "年") + "月" : "いつでも";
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
      if (closed) return;
      closed = true; unsub?.(); shade.remove();
      siblings.forEach(({element,inert}) => { element.inert = inert; });
      scene.events.off("shutdown", shutdown);
      if (restore) { scene.input.enabled = wasInput; nav?.setEnabled(wasNav !== false); if (previousFocus?.isConnected) previousFocus.focus?.({preventScroll:true}); }
    }
    const shutdown = () => close(false);
    shade.querySelectorAll("[data-close]").forEach(el => el.onclick = () => close(true));
    shade.addEventListener("keydown", e => {
      e.stopPropagation();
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
      const items = catalog.forDisplay(state);
      if (!items.some(item => item.id === selected)) selected = catalog.current()?.id || state.equippedBackground;
      if (!items.some(item => item.id === selected)) selected = catalog.defaultId;
      const item = catalog.get(selected), owned = state.ownedBackgrounds.includes(item.id), equipped = state.equippedBackground === item.id;
      body.replaceChildren();
      const wallet = text("p", "忍小判 " + state.wallet + "枚　｜　背景は見た目だけ。修行の強さや点数は変わらないよ。", "training-bg-wallet");
      const cols = document.createElement("div"); cols.className="training-bg-columns";
      const list = document.createElement("div"); list.className="training-bg-list"; list.setAttribute("role","group"); list.setAttribute("aria-label","修行の場所をえらぶ");
      for (const option of items) {
        const inBag=state.ownedBackgrounds.includes(option.id);
        const b=button(option.name+"　"+(state.equippedBackground===option.id?"使用中":inBag?"持っている":option.price+"枚"),()=>{selected=option.id;status.textContent="";render(app.economy.getState());});
        b.dataset.bgId=option.id; b.setAttribute("aria-pressed",String(option.id===selected)); list.append(b);
      }
      const details=document.createElement("div"); details.className="training-bg-preview";
      const info = item.month ? (owned ? label(item)+"の背景・いつでも装備できるよ" : label(item)+"の販売・"+item.price+"枚") : "無料・いつでも使えるよ";
      details.append(preview(item),text("h3",item.name),text("p",info));
      const available = hasTexture(scene,item);
      const action = button(equipped?"使用中":owned?"この場所で修行する":item.price+"枚で買う",async()=>{
        if (busy) return; busy=true; render(app.economy.getState());
        const result = owned ? await app.economy.equipBackground(item.id,state.revision) : await app.economy.purchaseBackground(item.id,state.revision);
        busy=false; if(closed)return;
        status.textContent = result.status==="purchased" ? "手に入れたよ！ この場所を装備したよ。" :
          result.status==="equipped" ? "修行の場所をかえたよ！" : problems[result.status] || "所持品を確認してね。";
        render(app.economy.getState());
      });
      action.id="training-bg-action";action.disabled=busy||equipped||Boolean(state.problem)||state.checking||!available||(!owned&&(!catalog.isForSale(item.id)||state.wallet<item.price));
      details.append(action);
      if(!available) details.append(text("p","背景を読み込めません。ページを開きなおしてね。"));
      if(!owned && state.wallet<item.price)details.append(text("p","あと "+(item.price-state.wallet)+"枚"));
      if(state.problem)details.append(text("p",state.problem));
      cols.append(list,details);body.append(wallet,cols);
      if(activeId) list.querySelector("[data-bg-id='"+activeId+"']")?.focus({preventScroll:true});
      else if(keepAction&&!action.disabled)action.focus({preventScroll:true});
    }
    if (notice) {
      const item = notice; shade.querySelector("h2").textContent="新しい修行の場所ができたよ";
      body.classList.add("training-bg-notice");
      body.append(preview(item), text("h3",item.name), text("p",label(item)+"の新しい背景が出たよ。買った場所は販売が終わってもいつでも使えるよ。"),
        button("修行の場所を見てみる",()=>{close(true);open(scene,false);}));
    } else {
      shade.querySelector("h2").textContent="修行の場所";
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
  app.TrainingBackgroundShop = Object.freeze({open,maybeAnnounce});
})();
