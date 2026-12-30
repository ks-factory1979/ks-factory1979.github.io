export const BASIC=[1,2,3,4,5,6,7,8,9];
export const ANSWERS=[10,12,14,15,16,18,20,21,24,25,27,28,30,32,35,36,40,42,45,48,49,54,56,63,64,72,81];
export const NUMBERS=[...BASIC,...ANSWERS];
export const DOUBLE=new Set([12,16,18,24,36]);
export const EQUATIONS=BASIC.flatMap(a=>BASIC.filter(b=>b>=a).map(b=>({a,b,c:a*b,tiles:[a,b,a*b].sort((x,y)=>x-y)})));
const byTile=new Map(NUMBERS.map(n=>[n,EQUATIONS.filter(e=>e.tiles.includes(n))]));
const counts=xs=>xs.reduce((m,n)=>(m.set(n,(m.get(n)||0)+1),m),new Map());
const sort=xs=>xs.sort((a,b)=>a-b);
export const equationText=e=>e.a+' × '+e.b+' = '+e.c;
export const isOne=e=>e.a===1;
export function deckSize(n){return n<=9?6:2}
export function makeDeck(random=Math.random){
 const d=NUMBERS.flatMap(n=>Array(deckSize(n)).fill(n));
 for(let i=d.length-1;i>0;i--){const j=Math.floor(random()*(i+1));[d[i],d[j]]=[d[j],d[i]];}
 return d;
}
export function removeTiles(cards,needed){
 const out=cards.slice();
 for(const n of needed){const i=out.indexOf(n);if(i<0)return null;out.splice(i,1);}
 return out;
}
export function scoreSets(sets,pair,closed=true,reach=false,method='ロン',dora=0){
 const items=[],add=(name,han)=>items.push([name,han]);
 const all=[...sets.flatMap(e=>e.tiles),pair,pair],squares=sets.filter(e=>e.a===e.b&&e.a!==1).length;
 const common=BASIC.filter(n=>sets.every(e=>e.a===n||e.b===n));
 const sequence=common.some(n=>{const other=sets.map(e=>e.a===n?e.b:e.a).sort((a,b)=>a-b);return other[1]===other[0]+1&&other[2]===other[1]+1;});
 if(closed&&all.every(n=>n<=9))add('ひとケタ縛り',10);
 if(squares===3)add('トリプル平方',10);
 if(items.length)return {items,han:10,total:10,yakuman:true};
 if(closed&&reach)add('リーチ',1);
 if(closed&&method==='ツモ')add('メンゼンツモ',1);
 if(squares)add('ゾロ目かけ',1);
 if(sets.every(e=>e.c%2===0))add('偶数染め',1);
 if(pair>9)add('答えアタマ',1);
 if(sets.some(e=>e.a===9&&e.b===9))add('ハチイチ',2);
 if(sequence)add('一気通貫（連段）',closed?2:1);
 if(all.every(n=>n%2===0))add('完全偶数',2);
 if(common.length)add('同段そろえ',closed?3:2);
 if(sets.reduce((s,e)=>s+e.c,0)>=150)add('ハイスコア',3);
 if(all.every(n=>n%2===1))add('完全奇数',3);
 if(!items.length)return null;
 const d=sets.filter(e=>e.a===dora||e.b===dora).length;
 if(d)add('ドラ段 ×'+d,d);
 const han=items.reduce((s,[_,h])=>s+h,0);
 return {items,han,total:han,yakuman:han>=10};
}
function arrangements(cards,oneLeft){
 if(cards.length===0)return [[]];
 const v=cards[0], out=[];
 for(const e of byTile.get(v)||[]){
  if(isOne(e)&&!oneLeft)continue;
  const rest=removeTiles(cards,e.tiles);
  if(rest)for(const tail of arrangements(rest,oneLeft-Number(isOne(e))))out.push([e,...tail]);
 }
 return out;
}
export function winningForm(cards,opens=[],reach=false,method='ツモ',dora=0,structural=false){
 if(opens.length>3||cards.length!==3*(3-opens.length)+2)return null;
 const used=opens.filter(isOne).length;
 if(used>1)return null;
 let best=null;
 for(const [pair,count] of counts(cards)){
  if(count<2)continue;
  for(const extra of arrangements(sort(removeTiles(cards,[pair,pair])),1-used)){
   const sets=[...opens,...extra],score=scoreSets(sets,pair,opens.length===0,reach,method,dora);
   if(structural)return {sets,pair,score};
   if(score&&(!best||score.han>best.score.han))best={sets,pair,score};
  }
 }
 return best;
}
export function waitingTiles(cards,opens=[],legal=false,dora=0,reach=false){
 if(cards.length!==10-3*opens.length)return [];
 const owned=counts([...cards,...opens.flatMap(e=>e.tiles)]);
 return NUMBERS.filter(n=>(owned.get(n)||0)<deckSize(n)&&winningForm([...cards,n],opens,reach,'ツモ',dora,!legal));
}
export function kakeOptions(cards,discard,opens=[],reach=false){
 if(reach||opens.length>=3||cards.length!==10-3*opens.length)return [];
 const used=opens.some(isOne);
 return (byTile.get(discard)||[]).filter(e=>!(used&&isOne(e))).flatMap(e=>{
  const needed=removeTiles(e.tiles,[discard]);
  return removeTiles(cards,needed)?[{e,needed}]:[];
 });
}
// CPU values completed sets most, then disjoint useful pairs. It never reads opponent hands or future draw order.
const pairMap=new Map();
for(const e of EQUATIONS)for(let i=0;i<3;i++){
 const pair=e.tiles.filter((_,j)=>j!==i),key=pair.join(',');
 if(!pairMap.has(key))pairMap.set(key,[]);
 pairMap.get(key).push({missing:e.tiles[i],one:isOne(e)});
}
const utilityCache=new Map();
function utility(cards,oneLeft){
 if(!cards.length)return 0;
 const key=cards.join(',')+'|'+oneLeft;
 if(utilityCache.has(key))return utilityCache.get(key);
 let best=utility(cards.slice(1),oneLeft)+(cards[0]<=9?1:0.1);
 for(const e of byTile.get(cards[0])||[]){
  if(isOne(e)&&!oneLeft)continue;
  const rest=removeTiles(cards,e.tiles);
  if(rest)best=Math.max(best,100+utility(rest,oneLeft-Number(isOne(e))));
 }
 for(let j=1;j<cards.length;j++){
  if(j>1&&cards[j]===cards[j-1])continue;
  const options=pairMap.get(cards[0]+','+cards[j])||[];
  for(const type of [false,true]){
   if(type&&!oneLeft)continue;
   const k=new Set(options.filter(o=>o.one===type).map(o=>o.missing)).size;
   if(!k)continue;
   const rest=cards.filter((_,i)=>i!==0&&i!==j);
   best=Math.max(best,18+Math.min(k,4)*2+utility(rest,oneLeft-Number(type)));
  }
 }
 if(utilityCache.size>75000)utilityCache.clear();
 utilityCache.set(key,best);return best;
}
export function handQuality(cards,opens=[]){const sorted=sort(cards.slice()),one=opens.some(isOne)?0:1;
 let best=utility(sorted,one);
 for(const [n,c] of counts(sorted))if(c>=2)best=Math.max(best,70+utility(removeTiles(sorted,[n,n]),one));
 return 100*opens.length+best;}
export function bestDiscard(cards,opens=[],random=Math.random){
 let best=-Infinity, choices=[];
 for(let i=0;i<cards.length;i++){
  const rest=cards.filter((_,j)=>i!==j),waits=waitingTiles(rest,opens,true);
  const val=handQuality(rest,opens)+(waits.length?1000+waits.length*2:0);
  if(val>best+1e-7){best=val;choices=[i];}else if(Math.abs(val-best)<1e-7)choices.push(i);
 }
 return {index:choices[Math.floor(random()*choices.length)],quality:best};
}
export function cpuKake(player,discard,random=Math.random){
 const before=handQuality(player.hand,player.opens)+(waitingTiles(player.hand,player.opens,true).length?1000:0);
 let best=null;
 for(const opt of kakeOptions(player.hand,discard,player.opens,player.reach)){
  const rest=removeTiles(player.hand,opt.needed),q=bestDiscard(rest,[...player.opens,opt.e],random).quality;
  const improvement=q-before;
  // Preserve self-draw bonus unless the call materially improves the hand.
  if(improvement>20&&(!best||improvement>best.improvement))best={...opt,improvement};
 }
 return best;
}
export class Game{
 constructor(n=4,random=Math.random,difficulty="normal"){
  if(![2,3,4].includes(n))throw Error('2〜4人');
  this.n=n;this.random=random;this.difficulty=difficulty;this.players=Array.from({length:n},(_,i)=>({name:i===0?'あなた':'CPU '+i,score:25000}));
  this.initialDealer=Math.floor(random()*n);this.round=0;this.honba=0;this.pool=0;this.startRound();
 }
 log(s){this.events.unshift(s);this.events=this.events.slice(0,8);}
 startRound(){
  this.dealer=(this.initialDealer+this.round)%this.n;
  this.current=this.dealer;this.deck=makeDeck(this.random);
  this.players.forEach(p=>{p.hand=sort(this.deck.splice(0,10));p.opens=[];p.river=[];p.discarded=[];p.reach=false;p.drawn=null;p.reachRiver=-1;});
  this.players[this.dealer].hand.push(this.deck.shift());this.players[this.dealer].drawn=10;
  const held=[];while(this.deck.length){const t=this.deck.pop();if(t<=9){this.dora=t;break;}held.push(t);}this.deck.push(...held);for(let j=this.deck.length-1;j>0;j--){const i=Math.floor(this.random()*(j+1));[this.deck[i],this.deck[j]]=[this.deck[j],this.deck[i]];}
  this.events=[];this.pending=null;this.result=null;this.phase='discard';
  this.log('東'+(this.round+1)+'局：'+this.players[this.dealer].name+'が親・ドラ '+this.dora+'の段');
 }
 otherOrder(from){return Array.from({length:this.n-1},(_,i)=>(from+i+1)%this.n);}
 // Reorder only changes presentation, not tile counts or the identity of a drawn tile.
 reorderHand(i,from,to){
  if(i<0||i>=this.n||!['draw','discard','react'].includes(this.phase)||(i!==0&&(this.current!==i||this.phase==='react')))return false;
  const p=this.players[i];
  if(p.reach||![from,to].every(x=>Number.isInteger(x)&&x>=0&&x<p.hand.length))return false;
  if(from===to)return true;
  const order=Array.from({length:p.hand.length},(_,j)=>j);
  order.splice(to,0,order.splice(from,1)[0]);
  p.hand=order.map(j=>p.hand[j]);
  p.drawn=p.drawn===null?null:order.indexOf(p.drawn);
  return true;
 }
 sortHand(i){
  if(i<0||i>=this.n||!['draw','discard','react'].includes(this.phase)||(i!==0&&(this.current!==i||this.phase==='react')))return false;
  const p=this.players[i];if(p.reach)return false;
  if(p.drawn===null){sort(p.hand);}
  else{const drawn=p.hand.splice(p.drawn,1)[0];sort(p.hand);p.hand.push(drawn);p.drawn=p.hand.length-1;}
  return true;
 }
 draw(){
  if(this.phase!=='draw')return false;
  if(!this.deck.length){this.endDraw();return true;}
  const p=this.players[this.current];p.hand.push(this.deck.shift());p.drawn=p.hand.length-1;
  this.phase='discard';this.log(p.name+'がツモ');return true;
 }
 canReach(index){
  const p=this.players[this.current];return this.phase==='discard'&&!p.reach&&!p.opens.length&&p.score>=1000&&index>=0&&index<p.hand.length&&waitingTiles(p.hand.filter((_,j)=>j!==index),p.opens).length>0;
 }
 discard(index,declare=false){
  if(this.phase!=='discard')return false;
  const p=this.players[this.current];
  if(!Number.isInteger(index)||index<0||index>=p.hand.length||(p.reach&&index!==p.drawn))return false;
  if(declare&&!this.canReach(index))return false;
  let value=p.hand.splice(index,1)[0];if(this.current!==0)sort(p.hand);p.drawn=null;p.river.push(value);p.discarded.push(value);
  if(declare){p.reach=true;p.score-=1000;this.pool+=1000;p.reachRiver=p.river.length-1;this.log(p.name+'がリーチ！');}
  this.log(p.name+'が '+value+' を捨てた');
  this.pending={from:this.current,value,skippedRon:new Set(),skippedKake:new Set()};
  this.phase='react';return true;
 }
 ronCandidates(){
  if(this.phase!=='react')return [];
  const {from,value,skippedRon}=this.pending;
  return this.otherOrder(from).filter(i=>!skippedRon.has(i)&&!this.players[i].discarded.includes(value)&&winningForm([...this.players[i].hand,value],this.players[i].opens,this.players[i].reach,'ロン',this.dora));
 }
 kakeCandidates(){
  if(this.phase!=='react'||this.ronCandidates().length)return [];
  const {from,value,skippedKake}=this.pending;
  return this.otherOrder(from).filter(i=>!skippedKake.has(i)&&kakeOptions(this.players[i].hand,value,this.players[i].opens,this.players[i].reach).length);
 }
 decline(i,type){
  if(this.phase!=='react')return;
  this.pending[type==='ron'?'skippedRon':'skippedKake'].add(i);
 }
 claimRon(i){
  if(this.ronCandidates()[0]!==i)return false;
  const {from,value}=this.pending;this.players[from].river.pop();
  const p=this.players[i];p.hand.push(value);
  this.finishWin(i,'ロン',from);return true;
 }
 claimKake(i,optionIndex){
  if(this.kakeCandidates()[0]!==i)return false;
  const {from,value}=this.pending,p=this.players[i],opts=kakeOptions(p.hand,value,p.opens,p.reach),opt=opts[optionIndex];
  if(!opt)return false;
  this.players[from].river.pop();p.hand=removeTiles(p.hand,opt.needed);if(i!==0)sort(p.hand);p.opens.push(opt.e);p.drawn=null;
  this.current=i;this.pending=null;this.phase='discard';this.log(p.name+'がカケ！ '+equationText(opt.e));return true;
 }
 closeReaction(){
  if(this.phase!=='react'||this.ronCandidates().length||this.kakeCandidates().length)return false;
  this.current=(this.pending.from+1)%this.n;this.pending=null;this.phase='draw';return true;
 }
 tsumo(){
  if(this.phase!=='discard')return false;
  const p=this.players[this.current];
  if(p.drawn===null||!winningForm(p.hand,p.opens,p.reach,'ツモ',this.dora))return false;
  this.finishWin(this.current,'ツモ',null);return true;
 }
 finishWin(i,method,from){
  const p=this.players[i],form=winningForm(p.hand,p.opens,p.reach,method,this.dora);
  if(!form)throw Error('アガリ不成立');
  const deltas=Array(this.n).fill(0),pay=payment(form.score.han,i===this.dealer);
  if(method==='ロン')deltas[from]-=pay.ron;
  else for(const j of this.otherOrder(i)){
   const amount=this.n===2?pay.ron:this.n===3?Math.ceil(pay.ron/200)*100:(j===this.dealer?pay.dealer:pay.child);
   deltas[j]-=amount;
  }
  deltas[i]=-deltas.reduce((sum,d)=>sum+d,0)+this.pool;
  this.pool=0;this.players.forEach((x,j)=>x.score+=deltas[j]);
  this.result={winner:i,method,from,form,deltas,repeat:i===this.dealer};this.current=i;this.phase='result';this.pending=null;
  this.log(p.name+'が'+method+'！ ＋'+deltas[i]+'点');
 }
 endDraw(){
  const tenpai=this.players.map(p=>waitingTiles(p.hand,p.opens).length>0);
  const n=tenpai.filter(Boolean).length,deltas=tenpai.map(t=>!n||n===this.n?0:t?3000/n:-3000/(this.n-n));
  this.players.forEach((p,i)=>p.score+=deltas[i]);
  this.result={winner:null,method:'流局',tenpai,deltas,repeat:tenpai[this.dealer]};
  this.phase='result';this.pending=null;this.log('流局：テンパイ '+n+'人');
 }
 chonbo(i){
  if(!['draw','discard','react'].includes(this.phase)||!this.players[i])return false;
  const deltas=this.players.map((_,j)=>j===i?-2000*(this.n-1):2000);
  this.players.forEach((p,j)=>p.score+=deltas[j]);
  this.result={winner:null,method:'チョンボ',deltas,repeat:true};this.phase='result';this.pending=null;return true;
 }
 nextRound(){
  if(this.phase!=='result')return false;
  if(!this.result.repeat){this.round++;this.honba=0;}else this.honba++;
  if(this.round===this.n||this.players.some(p=>p.score<0)){
   if(this.pool){const top=this.players.reduce((a,b)=>a.score>=b.score?a:b);top.score+=this.pool;this.pool=0;}
   this.phase='matchover';return true;
  }
  this.startRound();return true;
 }
 allTiles(){return [...this.deck,this.dora,...this.players.flatMap(p=>[...p.hand,...p.river,...p.opens.flatMap(e=>e.tiles)])];}
}
export function payment(han,dealer){
 const rank=han>=10?6:han>=7?5:han>=5?4:han-1;
 const child=[300,500,1000,2000,3000,4000,8000][rank],parent=[500,1000,2000,4000,6000,8000,16000][rank];
 return dealer?{ron:[1500,3000,6000,12000,18000,24000,48000][rank],child:parent,dealer:parent}:{ron:[1000,2000,4000,8000,12000,16000,32000][rank],child,dealer:parent};
}
// Deterministic CPU actions usable for headless tests and UI scheduling.
export function cpuTurn(g){
 if(g.phase==='draw')return g.draw();
 if(g.phase==='discard'){
  const p=g.players[g.current];if(g.tsumo())return true;
  if(p.reach)return g.discard(p.drawn);
  let i=bestDiscard(p.hand,p.opens,g.random).index;
  if(g.difficulty==='easy'&&g.random()<0.32)i=Math.floor(g.random()*p.hand.length);
  if(g.difficulty==='hard'&&g.players.some((q,j)=>j!==g.current&&q.reach)&&!g.canReach(i)){
   const riichi=g.players.filter((q,j)=>j!==g.current&&q.reach);
   const safe=p.hand.map((n,j)=>({j,safe:riichi.every(q=>q.discarded.includes(n)),q:handQuality(p.hand.filter((_,k)=>k!==j),p.opens)})).filter(x=>x.safe).sort((a,b)=>b.q-a.q)[0];
   if(safe&&safe.q>=handQuality(p.hand.filter((_,j)=>j!==i),p.opens)-35)i=safe.j;
  }
  return g.discard(i,g.canReach(i)&&(g.difficulty!=='easy'||g.random()<.65));
 }
 if(g.phase==='react'){
  const r=g.ronCandidates();if(r.length)return g.claimRon(r[0]);
  const k=g.kakeCandidates();
  if(k.length){const i=k[0],p=g.players[i],opt=cpuKake(p,g.pending.value,g.random);
   if(opt){const ix=kakeOptions(p.hand,g.pending.value,p.opens,p.reach).findIndex(o=>o.e===opt.e);return g.claimKake(i,ix);}
   g.decline(i,'kake');return true;
  }
  return g.closeReaction();
 }
 return false;
}
