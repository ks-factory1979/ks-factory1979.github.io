export const BASIC=[1,2,3,4,5,6,7,8,9];
export const ANSWERS=[10,12,14,15,16,18,20,21,24,25,27,28,30,32,35,36,40,42,45,48,49,54,56,63,64,72,81];
export const NUMBERS=[...BASIC,...ANSWERS];
export const CPU_LEVELS={easy:'やさしい',normal:'ふつう',hard:'むずかしい'};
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
export function scoreSets(sets,closed=true,reach=false){
 if(sets.length!==3)throw Error('3組必要');
 const items=[['アガリ基本点',20]];
 if(closed)items.push(['自力ボーナス',10]);
 if(reach)items.push(['リーチ',10]);
 const squares=sets.filter(e=>e.a===e.b&&e.a!==1).length;
 if(squares)items.push(['ゾロ目かけ ×'+squares,squares*10]);
 const doubles=sets.flatMap(e=>e.tiles).filter(n=>DOUBLE.has(n)).length;
 if(doubles)items.push(['ダブル九九 ×'+doubles,doubles*10]);
 if(sets.reduce((s,e)=>s+e.c,0)>=100)items.push(['おおきな答え',20]);
 if(sets.some(e=>e.a===9&&e.b===9))items.push(['ハチイチ',30]);
 const common=BASIC.filter(n=>sets.every(e=>e.a===n||e.b===n));
 if(common.length)items.push(['おなじ段そろえ（'+common.join('・')+'の段）',40]);
 return {total:items.reduce((s,[_n,p])=>s+p,0),items};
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
export function winningForm(cards,opens=[],reach=false){
 if(opens.length>3||cards.length!==3*(3-opens.length))return null;
 const used=opens.filter(isOne).length;
 if(used>1)return null;
 let best=null;
 for(const extra of arrangements(sort(cards.slice()),1-used)){
  const sets=[...opens,...extra],score=scoreSets(sets,opens.length===0,reach);
  if(!best||score.total>best.total)best={sets,score};
 }
 return best;
}
export function waitingTiles(cards,opens=[]){
 if(cards.length!==8-3*opens.length)return [];
 const owned=counts([...cards,...opens.flatMap(e=>e.tiles)]);
 return NUMBERS.filter(n=>(owned.get(n)||0)<deckSize(n)&&winningForm([...cards,n],opens));
}
export function kakeOptions(cards,discard,opens=[],reach=false){
 if(reach||opens.length>=2||cards.length!==8-3*opens.length)return [];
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
export function handQuality(cards,opens=[]){return 100*opens.length+utility(sort(cards.slice()),opens.some(isOne)?0:1);}
// Only public cards are used for the hard CPU. Claimed tiles move from river to open sets.
export function publicTiles(players){
 return players.flatMap(p=>[...p.river,...p.opens.flatMap(e=>e.tiles)]);
}
export function liveWaitCopies(cards,opens,visible=[]){
 // visible contains all rivers and other players' open equations, plus our open equations.
 const seen=counts([...cards,...visible]);
 return waitingTiles(cards,opens).reduce((total,n)=>total+Math.max(0,deckSize(n)-(seen.get(n)||0)),0);
}
function quality(cards,opens,level,visible){
 const waits=waitingTiles(cards,opens);
 if(level==='hard'){
  const live=liveWaitCopies(cards,opens,visible);
  // Prefer live waits over exhausted waits. The count is an upper bound, not a peek at the deck.
  return handQuality(cards,opens)+(live?1000+live*12+waits.length*2:0);
 }
 return handQuality(cards,opens)+(waits.length?1000+waits.length*2:0);
}
export function bestDiscard(cards,opens=[],random=Math.random,level='normal',visible=[]){
 const choices=cards.map((n,index)=>{
  const rest=cards.filter((_,j)=>index!==j);
  return {index,quality:quality(rest,opens,level,[...visible,n])};
 }).sort((a,b)=>b.quality-a.quality);
 const best=choices[0].quality;
 // Easy builds equations but occasionally selects a less useful tile. Never intentionally declines an agari.
 // Always retain a ready hand when possible.
 const tolerance=level==='easy'&&best<1000&&random()<0.55?90:1e-7;
 const candidates=choices.filter(c=>best-c.quality<=tolerance);
 return candidates[Math.floor(random()*candidates.length)];
}
export function cpuKake(player,discard,random=Math.random,level='normal',visible=[]){
 const before=level==='hard'?quality(player.hand,player.opens,level,visible):
  handQuality(player.hand,player.opens)+(waitingTiles(player.hand,player.opens).length?1000:0);
 let best=null;
 for(const opt of kakeOptions(player.hand,discard,player.opens,player.reach)){
  const rest=removeTiles(player.hand,opt.needed);
  // The discarded tile is already public, so add only the two newly exposed tiles.
  const q=bestDiscard(rest,[...player.opens,opt.e],random,level==='easy'?'normal':level,[...visible,...opt.needed]).quality;
  const improvement=q-before;
  const threshold=level==='easy'?70:level==='hard'?30:20;
  if(improvement>threshold&&(!best||improvement>best.improvement))best={...opt,improvement};
 }
 if(best&&level==='easy'&&random()<0.60)return null;
 return best;
}
export function cpuShouldReach(g,index){
 if(!g.canReach(index))return false;
 if(g.difficulty==='easy')return g.random()<0.45;
 if(g.difficulty==='hard'){
  const p=g.players[g.current],rest=p.hand.filter((_,i)=>i!==index);
  return liveWaitCopies(rest,p.opens,[...publicTiles(g.players),p.hand[index]])>0;
 }
 return true;
}
export class Game{
 constructor(n=4,random=Math.random,difficulty='normal'){
  if(!Object.hasOwn(CPU_LEVELS,difficulty))throw Error('CPUの強さが正しくありません');
  this.difficulty=difficulty;
  if(![2,3,4].includes(n))throw Error('2〜4人');
  this.n=n;this.random=random;this.players=Array.from({length:n},(_,i)=>({name:i===0?'あなた':'CPU '+i,score:0}));
  this.initialDealer=Math.floor(random()*n);this.round=0;this.startRound();
 }
 log(s){this.events.unshift(s);this.events=this.events.slice(0,8);}
 startRound(){
  this.dealer=(this.initialDealer+this.round)%this.n;
  this.current=this.dealer;this.deck=makeDeck(this.random);
  this.players.forEach(p=>{p.hand=sort(this.deck.splice(0,8));p.opens=[];p.river=[];p.reach=false;p.drawn=null;p.reachRiver=-1;});
  this.players[this.dealer].hand.push(this.deck.shift());this.players[this.dealer].drawn=8;
  this.events=[];this.pending=null;this.result=null;this.phase='discard';
  this.log('第'+(this.round+1)+'局：'+this.players[this.dealer].name+'が親');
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
  if(!this.deck.length){this.endDraw();return false;}
  const p=this.players[this.current];p.hand.push(this.deck.shift());p.drawn=p.hand.length-1;
  this.phase='discard';this.log(p.name+'がツモ');return true;
 }
 canReach(index){
  const p=this.players[this.current];return this.phase==='discard'&&!p.reach&&index>=0&&index<p.hand.length&&waitingTiles(p.hand.filter((_,j)=>j!==index),p.opens).length>0;
 }
 discard(index,declare=false){
  if(this.phase!=='discard')return false;
  const p=this.players[this.current];
  if(!Number.isInteger(index)||index<0||index>=p.hand.length||(p.reach&&index!==p.drawn))return false;
  if(declare&&!this.canReach(index))return false;
  let value=p.hand.splice(index,1)[0];if(this.current!==0)sort(p.hand);p.drawn=null;p.river.push(value);
  if(declare){p.reach=true;p.reachRiver=p.river.length-1;this.log(p.name+'がリーチ！');}
  this.log(p.name+'が '+value+' を捨てた');
  this.pending={from:this.current,value,skippedRon:new Set(),skippedKake:new Set()};
  this.phase='react';return true;
 }
 ronCandidates(){
  if(this.phase!=='react')return [];
  const {from,value,skippedRon}=this.pending;
  return this.otherOrder(from).filter(i=>!skippedRon.has(i)&&winningForm([...this.players[i].hand,value],this.players[i].opens,this.players[i].reach));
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
  if(!winningForm(p.hand,p.opens,p.reach))return false;
  this.finishWin(this.current,'ツモ',null);return true;
 }
 finishWin(i,method,from){
  const p=this.players[i],form=winningForm(p.hand,p.opens,p.reach);
  if(!form)throw Error('アガリ不成立');
  p.score+=form.score.total;
  this.result={winner:i,method,from,form};this.current=i;this.phase='result';this.pending=null;this.log(p.name+'が'+method+'！ ＋'+form.score.total+'点');
 }
 endDraw(){this.result={winner:null,method:'流局'};this.phase='result';this.pending=null;this.log('山札がなくなったので引き分け');}
 nextRound(){
  if(this.phase!=='result')return false;
  this.round++;
  if(this.round===this.n){this.phase='matchover';return true;}
  this.startRound();return true;
 }
 allTiles(){return [...this.deck,...this.players.flatMap(p=>[...p.hand,...p.river,...p.opens.flatMap(e=>e.tiles)])];}
}
// Deterministic CPU actions usable for headless tests and UI scheduling.
export function cpuTurn(g){
 if(g.phase==='draw')return g.draw();
 if(g.phase==='discard'){
  const p=g.players[g.current];if(g.tsumo())return true;
  if(p.reach)return g.discard(p.drawn);
  const i=bestDiscard(p.hand,p.opens,g.random,g.difficulty,publicTiles(g.players)).index;
  return g.discard(i,cpuShouldReach(g,i));
 }
 if(g.phase==='react'){
  const r=g.ronCandidates();if(r.length)return g.claimRon(r[0]);
  const k=g.kakeCandidates();
  if(k.length){const i=k[0],p=g.players[i],opt=cpuKake(p,g.pending.value,g.random,g.difficulty,publicTiles(g.players));
   if(opt){const ix=kakeOptions(p.hand,g.pending.value,p.opens,p.reach).findIndex(o=>o.e===opt.e);return g.claimKake(i,ix);}
   g.decline(i,'kake');return true;
  }
  return g.closeReaction();
 }
 return false;
}
