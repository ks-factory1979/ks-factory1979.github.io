(function(app){
  "use strict";
  // Values copied verbatim from the supplied JSON. No fetch on file://.
  const rig = {
  "canvasPx": [
    1024,
    1024
  ],
  "anchorPx": [
    535,
    957
  ],
  "parts": [
    {
      "file": "ponkichi_tail.png",
      "z": 0,
      "positionPx": [
        339,
        605
      ],
      "origin": [
        0.3310546875,
        0.5908203125
      ],
      "scale": 1,
      "rotationDeg": [
        -3,
        3
      ]
    },
    {
      "file": "ponkichi_body.png",
      "z": 1,
      "positionPx": [
        535,
        957
      ],
      "origin": [
        0.5224609375,
        0.9345703125
      ],
      "scale": 1,
      "rotationDeg": [
        0,
        0
      ],
      "blinkFile": "ponkichi_body_blink.png"
    },
    {
      "file": "ponkichi_leaf.png",
      "z": 2,
      "positionPx": [
        548,
        153
      ],
      "origin": [
        0.53515625,
        0.1494140625
      ],
      "scale": 1,
      "rotationDeg": [
        -5,
        5
      ]
    }
  ]
};
  app.PonkichiConfig = {logChance:.05, logMs:800, tapCooldown:900, greetMs:2100, reactionMs:1750};
  const path = "./assets/characters/ponkichi/ponkichi_";
  const reduced = () => window.__NINJA_REDUCED_MOTION || app.EffectPreferences.load().id !== "standard";
  const tabs = '<nav aria-label="売り場"><button data-tab="sword">刀</button><button data-tab="item">忍具</button><button data-tab="background" aria-haspopup="dialog">修行の場所</button></nav>';
  const config=app.PonkichiConfig;
  const list=app.ItemCatalog.items;
  class ItemShop {
    constructor(scene,saved) {
      this.scene=scene;
      this.id=saved.equippedItem || list[0].id;
      this.root=document.createElement("section");
      this.root.className="item-room";
      this.root.setAttribute("aria-label","ぽん吉の忍具屋");
      this.root.innerHTML=`
        <button class="shop-back crest" data-sword-action="back">もどる</button>
        <h1>忍具屋</h1>
        <div class="purse"><img src="${app.ShopAssetData.ninja_koban_front}" alt="所持小判"><span></span>枚</div>
        <p class="talk" role="status"></p>
        <button class="pon" aria-label="ぽん吉に あいさつ">
          <span class="rig">${rig.parts.map(p=>`<img alt="" src="./assets/characters/ponkichi/parts/${p.file}" style="transform-origin:${p.origin.map(n=>n*100+'%').join(' ')}" class="layer${p.z}">`).join("")}</span>
          <img alt="" class="pose">
        </button>
        <strong class="pon-name">ぽん吉</strong>
        ${tabs}
        <div class="stock-board">
          <div class="item-list" role="group" aria-label="忍具をえらぶ">
          ${list.map(i=>`<button data-item="${i.id}"><img alt="" src="${i.image}"><span><b>${i.name}</b><small><span class="count"></span><em></em></small></span><strong>${i.price} 枚</strong></button>`).join("")}
          </div>
          <section class="item-info">
            <h2></h2><img class="item-art" alt="">
            <p class="brief"></p><button data-tool="more">くわしく</button>
            <div class="amount"></div>
            <div class="actions"><button class="crest" data-tool="buy">買う</button><button data-tool="equip"></button></div>
          </section>
          <div class="item-state" aria-live="polite"></div>
          <div class="item-note">修行中に 自動で発動！ つかうと 1こ へるよ</div>
        </div>`;
      this.q=s=>this.root.querySelector(s);
      scene.panel.append(this.root);
      scene.panel.querySelector(".sword-header h1").insertAdjacentHTML("afterend",tabs);
      this.body=this.q(".layer1");
      this.blink=new Image();this.blink.src=path.replace(/ponkichi_$/,"parts/")+rig.parts[1].blinkFile;
      this.open=this.body.src;
      // Keep a complete pose visible until every idle layer is available on a cold load.
      const layers=Array.from(this.root.querySelectorAll(".rig img"));
      const ready=()=>{
        if(!layers.every(img=>img.complete && img.naturalWidth))return;
        this.layersReady=true;
        if(this.root.dataset.face==="idle"){
          this.q(".rig").hidden=false;
          this.q(".pose").hidden=true;
        }
      };
      layers.forEach(img=>img.addEventListener("load",ready,{once:true,signal:scene.abort.signal}));
      ready();
      this.images=["welcome","recommend","happy","surprised","troubled","goodbye","log"].map(key=>{
        const img=new Image();img.src=path+key+".png";return img;
      });
      this.lastTap=-Infinity;
      this.q(".pon").addEventListener("click",()=>{
        const now=performance.now();
        if(scene.busy || scene.transitionLock || now-this.lastTap<config.tapCooldown)return;
        this.lastTap=now;
        if(Math.random()<config.logChance)this.say("log","ドロン！",config.logMs);
        else this.say("happy","ぽんっ！ 呼んだでござるか？",750);
      },{signal:scene.abort.signal});
      this.fit();
    }
    fit(){
      this.root.style.setProperty("--fit",Math.min(innerWidth/1366,innerHeight/768));
    }
    stop(){
      clearTimeout(this.timer);clearTimeout(this.blinkTimer);
      this.body.src=this.open;
    }
    say(face,line,duration=config.reactionMs) {
      this.stop();
      const idle=face==="idle",quiet=reduced();
      this.root.dataset.face=face;
      this.root.classList.toggle("quiet",!!quiet);
      const showLayers=idle && this.layersReady===true;
      this.q(".rig").hidden=!showLayers;
      const img=this.q(".pose");img.hidden=showLayers;
      if(!idle)img.src=path+face+".png";
      else if(!showLayers)img.src=path+"welcome.png";
      this.q(".talk").textContent=line;
      if(idle && !quiet){
        const blink=()=>{
          if(this.layersReady && this.blink.complete && this.blink.naturalWidth)this.body.src=this.blink.src;
          this.blinkTimer=setTimeout(()=>{this.body.src=this.open;this.blinkTimer=setTimeout(blink,3250);},135);
        };
        this.blinkTimer=setTimeout(blink,2100);
      }
      if(!idle && duration)this.timer=setTimeout(()=>this.say("idle","ゆっくり 見ていってね"),duration);
    }
    select(id){
      if(!app.ItemCatalog.get(id))return;
      this.id=id;this.render();
      const state=app.economy.getState(), item=app.ItemCatalog.get(id);
      if(state.problem)this.say("troubled","保存を たしかめてね");
      else if(state.inventory[id]>=item.limit)this.say("surprised","もう いっぱいでござる！");
      else if(state.wallet<item.price)this.say("troubled","あと "+(item.price-state.wallet)+"枚で 買えるよ");
      else this.say("recommend","お目が高いでござるな！");
    }
    render(message){
      const s=app.economy.getState(), item=app.ItemCatalog.get(this.id), n=s.inventory[this.id];
      const fail=["saved-data-unavailable","storage-unavailable"].includes(s.problemCode);
      const locked=s.problem || s.checking || this.scene.busy;
      const full=n>=item.limit, short=item.price-s.wallet, equipped=s.equippedItem===this.id;
      const worn=app.ItemCatalog.get(s.equippedItem);
      this.q(".purse span").textContent=fail?"—":s.wallet.toLocaleString("ja-JP");
      this.q(".purse").classList.toggle("long",s.wallet>9999999);
      for(const row of this.root.querySelectorAll("[data-item]")){
        const id=row.dataset.item,active=id===this.id;
        row.setAttribute("aria-pressed",String(active));
        row.querySelector(".count").textContent="所持 "+(fail?"—":s.inventory[id])+"個";
        row.querySelector("em").textContent=[active?"選択中":"",id===s.equippedItem?"装備中":""].filter(Boolean).join(" ・ ");
      }
      this.q("h2").textContent=item.name;
      const art=this.q(".item-art");
      if(art.getAttribute("src")!==item.image){art.classList.remove("glint");art.src=item.image;}
      this.q(".brief").textContent=item.brief.replace("！ ","！\n").replace(" ミスを","\nミスを");
      this.q(".amount").textContent=item.price+"枚　｜　所持 "+(fail?"—":n)+"個";
      this.q("[data-tool=buy]").disabled=!!locked || full || short>0;
      const equip=this.q("[data-tool=equip]");
      equip.disabled=!!locked || !n;
      equip.textContent=equipped?"はずす":"装備する";
      const status=s.problem?"保存を確認してね":s.checking?"確認中…":this.scene.busy?"保存中…":message ||
        (full?"上限の "+item.limit+"個です":short>0?"あと "+short+"枚で 買えるよ":"");
      this.q(".item-state").textContent=(worn?"装備中　"+worn.name:"忍具なし")+(status?"　｜　"+status:"");
    }
    async equip(){
      const s=app.economy.getState(), id=this.id, scene=this.scene;
      if(!s.inventory[id] || s.problem || s.checking || scene.busy)return;
      scene.busy=true;this.render();
      const result=await app.economy.equipItem(s.equippedItem===id?null:id,s.revision);
      if(!this.root.isConnected)return;
      scene.busy=false;
      this.render(result.persisted && result.changed ? (result.id?"装備したよ！":"はずしたよ"):"所持品を確認してね");
      this.q("[data-tool=equip]").focus({preventScroll:true});
    }
    purchased(){
      this.say("happy","まいどありでござる！");
      this.render("１個 買ったよ！");
      if(!reduced()){
        const art=this.q(".item-art");art.classList.remove("glint");void art.offsetWidth;art.classList.add("glint");
      }
      this.q("[data-tool=equip]").focus({preventScroll:true});
    }
  }
  app.ItemShop=ItemShop;
})(MapSymbolNinja);
