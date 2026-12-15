(function(){
  "use strict";
  window.NinjaCore=window.NinjaCore||{};
  const tiers=["high","mid","low"];
  const patterns={random:"ランダム",row:"横一列",slope:"斜め一列",fan:"扇状",cross:"交差"};
  const names={high:"高",mid:"中",low:"低"};
  const defaults={mode:"B",debug:false,high:30,mid:45,low:25,
    highMin:20,highMax:30,midMin:35,midMax:45,lowMin:50,lowMax:60,
    highSpeed:100,midSpeed:100,lowSpeed:100,gravity:100,
    random:70,row:10,slope:10,fan:5,cross:5,count:3,gap:220};
  const fields=[];
  for(const [i,k] of tiers.entries()){
    const a=15*i+18;
    fields.push([k,names[k]+"飛翔の割合",0,100],[k+"Min",names[k]+"・頂点の上端",a,a+13],
      [k+"Max",names[k]+"・頂点の下端",a,a+13],[k+"Speed",names[k]+"・速度補正",85,115]);
  }
  for(const [k,v] of Object.entries(patterns)) fields.push([k,v+"の割合",0,100]);
  fields.push(["count","配置枚数",2,4,"枚"],["gap","札の中心間隔",165,275,"px"],["gravity","重力補正",85,120]);
  function normalize(raw={}){
    const t={...defaults};
    if(!raw) return t;
    if(["O","A","B"].includes(raw.mode)) t.mode=raw.mode;
    t.debug=raw.debug===true;
    for(const [k,,lo,hi] of fields) if(Number.isFinite(raw[k])) t[k]=Math.max(lo,Math.min(hi,Math.round(raw[k])));
    for(const k of tiers)t[k+"Max"]=Math.max(t[k+"Max"],t[k+"Min"]);
    for(const keys of [tiers,Object.keys(patterns)]){
      const sum=keys.reduce((n,k)=>n+t[k],0);
      let total=0;
      for(const k of keys){
        const before=total;
        total+=sum?t[k]*100/sum:defaults[k];
        t[k]=Math.round(total)-Math.round(before);
      }
    }
    return t;
  }
  const rand=(lo,hi)=>lo+(hi-lo)*Math.random();
  function pick(weights,keys){
    let n=Math.random()*keys.reduce((v,k)=>v+weights[k],0);
    return keys.find(k=>(n-=weights[k])<0)||keys[0];
  }

  // Waveの予定枠を使い、方向と高さを並べ替える。追加の札は発行しない。
  function plan(system,t,test){
    const o=system.options,w=o.width,h=o.height,queue=system.queue;
    const z=system._tuning();
    const dirs=queue.map(e=>system._directionalEntry(e,z).direction);
    const heights=[];
    const offset=Math.random();
    for(let i=0;i<queue.length;i++){
      const v=(i+offset)*100/queue.length;
      heights.push(v<t.high?"high":v<t.high+t.mid?"mid":"low");
    }
    const take=(list,wanted)=>{
      const i=list.indexOf(wanted);
      return list.splice(i<0?Math.floor(Math.random()*list.length):i,1)[0];
    };
    let last="",batch=0,lastHigh=Math.random()<.5;
    for(let start=0;start<queue.length;){
      const wave=queue[start].wave;
      let n=1;
      while(n<t.count && queue[start+n]?.wave===wave)n++;
      let kind=t.mode==="B"?pick(t,Object.keys(patterns)):"random";
      if(kind===last && kind!=="random" && t.random) kind="random";
      if(test)kind=patterns[test]?test:"random";
      if(n<2)kind="random";
      if(kind==="cross"){
        if(dirs.includes("left") && dirs.includes("right")) n=2;
        else kind="random";
      }
      if(kind==="row" && !test && !["mid","low"].some(k=>heights.filter(v=>v===k).length>=n))kind="random";
      if(kind==="slope" && !test && !tiers.every(k=>heights.includes(k)))kind="random";
      const group=queue.slice(start,start+n);
      const sign=Math.random()<.5?-1:1;
      const center=kind==="slope"?(sign>0?w*.19+(n-1)*t.gap/2:w*.81-(n-1)*t.gap/2):rand(.435,.565)*w;
      const rowTier=(test || heights.filter(v=>v==="mid").length>=n) ? "mid":"low";
      const fraction=Math.random();
      const begin=group[0].atMs;
      const stagger=Math.min(52,(group[n-1].atMs-begin)/Math.max(1,n-1));
      batch++;
      group.forEach((entry,i)=>{
        const offset=i-(n-1)/2;
        const want=kind==="row"?rowTier:kind==="slope"?tiers[Math.round((.5+sign*offset/(n-1))*2)]:
          kind==="cross"?(i?"low":"mid"):kind==="fan"?(Math.abs(offset)<.6?"low":"mid"):undefined;
        const tier=tiers.includes(test)?test:test&&want?want:take(heights,want);
        const side=kind==="cross"?(i?"right":"left"):kind==="random"?undefined:kind==="fan"?"bottom":
          offset<0?"left":offset>0?"right":"bottom";
        const direction=take(dirs,side);
        const bottom=direction==="bottom",left=direction==="left";
        const y=bottom?h+82:h*z.height+rand(-30,30);
        const target=t[tier+"Min"]+(t[tier+"Max"]-t[tier+"Min"])*(kind==="row"||kind==="slope"?fraction:Math.random());

        const pace=o.velocityScale/.88*t[tier+"Speed"]/100*Math.sqrt(t.gravity/100);
        const time=Math.max(.68,Math.min(1.06,((kind==="random" ? (bottom ? .965 : .875) : .975-i*stagger/1000))/pace));
        let vx=bottom?entry.launch.vx:(left?1:-1)*510*z.sideSpeed*rand(.91,1.09)*54/z.angle;
        let x=bottom?entry.launch.laneRatio*w:left?-110:w+110;
        let peak=x+vx*time;
        if(kind!=="random"){
          // 短い時間差で同じ組を打ち上げ、頂点付近に斬撃の通り道を作る。
          entry.atMs=begin+i*stagger;
          peak=center+offset*t.gap;
          if(kind==="cross") peak=w*(left?.56:.44);
          if(kind==="fan" && bottom) x=center+offset*t.gap*.32;
          else if(bottom) x=peak-offset*55;
          peak=Math.max(w*.105,Math.min(w*.895,peak));
          vx=(peak-x)/time;
        }
        if(tier==="high" && kind==="random"){
          lastHigh=bottom?!lastHigh:left;
          peak=w*(lastHigh?rand(.125,.211):rand(.789,.875));
          if(bottom)x=peak-vx*time;
          else vx=(peak-x)/time;
        }
        // 中央にはCHAIN等がある。HIGHは左右の空間へ逃がす。
        if(tier==="high" && peak>w*.215 && peak<w*.785){
          peak=w*(peak<w*.5?.18:.82);
          if(bottom)x=peak-vx*time;
          else vx=(peak-x)/time;
        }
        if(bottom && (x<.08*w || x>.92*w)){
          x=Math.max(.08*w,Math.min(.92*w,x));
          vx=(peak-x)/time;
        }
        const central=peak>w*.215 && peak<w*.785;
        const top=Math.max(h*(tier==="high" ? .23 : tier==="mid"&&central ? .376 : .20),h*target/100);
        const gravity=2*(y-top)/(time*time);
        entry.direction=direction;
        entry.flight={tier,kind,batch,top,gravity,time};
        entry.launch={x,y,vx,vy:-gravity*time,angularVelocity:bottom?0:rand(-.42,.42)};
      });
      start+=n;
      if(n>1)last=kind;
    }
  }
  function panel(t){
    const select=(k,title,choices)=>'<label class="dev-row"><span>'+title+'</span><select style="min-height:40px;font:inherit" data-flight="'+k+'">'+
      Object.entries(choices).map(([v,label])=>'<option value="'+v+'" '+(String(t[k])===v?'selected':'')+'>'+label+'</option>').join("")+'</select></label>';
    return '<h3>ZONE 飛翔比較</h3>'+select("mode","次のZONE", {O:"O 従来",A:"A 高・中・低",B:"B 高低差＋配置"})+
      select("debug","軌道・実測表示",{false:"OFF",true:"ON"})+
      '<p class="dev-hint">「ZONE発動」で選んだ飛翔を試せます。個別テストは今回だけ有効です。締めの2枚は共通です。</p>'+
      '<div class="dev-preview-grid">'+Object.entries({start:"ZONE発動",high:"高だけ",mid:"中だけ",low:"低だけ",...patterns}).map(([k,v])=>
        '<button type="button" data-flight-test="'+k+'">'+v+'</button>').join("")+'</div>'+
      '<details data-flight-detail><summary>高さ・速度・配置の調整</summary><p class="dev-hint">頂点は画面上端からの割合。高さと配置の比率はそれぞれ合計100%に補正します。</p>'+
      fields.map(([k,label,min,max,unit])=>'<label class="dev-row"><span>'+label+'</span><span><input style="width:84px" type="number" min="'+min+'" max="'+max+'" data-flight="'+k+'" value="'+t[k]+'"> '+(unit||"％")+'</span></label>').join("")+'</details>';
  }
  function change(t,el){
    const key=el.dataset.flight;
    t[key]=key==="mode"?el.value:key==="debug"?el.value==="true":el.valueAsNumber;
    return normalize(t);
  }
  class Guide{
    constructor(scene){
      this.s=scene;
      this.lines=scene.add.graphics().setDepth(805);
      this.label=scene.add.text(8,120,"",{fontSize:"16px",backgroundColor:"#031426dd",padding:{x:6,y:4}}).setDepth(806);
      this.count=0;this.totals={high:0,mid:0,low:0};
    }
    add(c,e){
      this.count++;
      const f=c.__flight,g=f.gravity??this.s.spawnSystem.gravity;
      const a=e.flight;
      if(a)this.totals[a.tier]++;
      this.kind=e.finisher?"締め":a?patterns[a.kind]:"従来";
      c.__guide={x:c.x,y:c.y,vx:f.vx,vy:f.vy,g,time:-f.vy/g,min:c.y,px:c.x};
    }
    draw(){
      const s=this.s,p=s.zoneSpawnSystem,active=s.spawnSystem.getActive(),l=this.lines;
      const h=p.options.height,w=p.options.width;
      l.clear().lineStyle(1,0xffffff,.48).strokeRect(w*.08,h*.23,w*.84,h*.68)
        .strokeRect(w*.215,h*.23,w*.57,h*.146);
      for(const c of active){
        const a=c.__guide;if(!a)continue;
        if(c.y<a.min){a.min=c.y;a.px=c.x;}
        const color=({high:0xffdb55,mid:0x6fffd9,low:0xff85be})[c.__zoneArc?.tier]||0xffffff;
        l.lineStyle(2,color,.67).beginPath().moveTo(a.x,a.y);
        for(let i=1;i<=24;i++){
          const t=a.time*i/12;
          l.lineTo(a.x+a.vx*t,a.y+a.vy*t+a.g*t*t/2);
        }
        l.strokePath().strokeCircle(a.x+a.vx*a.time,a.y+a.vy*a.time/2,9)
          .fillStyle(color,1).fillCircle(a.px,a.min,4);
      }
      const t=this.totals;
      const text='Wave '+p.wave+'  '+(this.kind||"")+'  出現 '+this.count+'  残 '+active.length+'  上限見送り '+p.skips+
        '\n高 黄 '+t.high+'　中 緑 '+t.mid+'　低 桃 '+t.low+'\n○ 予定頂点　● 実測最高点';
      if(this.label.text!==text)this.label.setText(text);
    }
    destroy(){this.lines.destroy();this.label.destroy();}
  }
  window.NinjaCore.ZoneFlight={defaults,fields,normalize,plan,patterns,names,panel,change,Guide};
})();
