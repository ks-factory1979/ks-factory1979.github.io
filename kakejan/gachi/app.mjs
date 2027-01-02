import {createDealerRoulette} from '../dealer-roulette.mjs?v=094';
import {createReachNotice} from './reach-notice.mjs';
import {sfx,mountSoundControls} from './sfx.mjs';
import {Game,DOUBLE,EQUATIONS,equationText,winningForm,waitingTiles,kakeOptions,cpuKake,cpuTurn,bestDiscard,removeTiles} from './game.mjs?v=094';
const $=id=>document.getElementById(id);
const reachNotice=createReachNotice();
const dealerRoulette=createDealerRoulette();
let game=null,selected=-1,help='',reaction=null,timer=null,version=0;
let hints=true,reorderMode=false,reorderFrom=-1,pointerDrag=null,suppressClickUntil=0;
let scene=null;
const htmlCache=new WeakMap();
function updateHTML(el,markup){if(htmlCache.get(el)===markup)return;el.innerHTML=markup;htmlCache.set(el,markup);}
const reduceMotion=()=>globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches===true;
function motion(el,keyframes,options){if(!reduceMotion())el?.animate?.(keyframes,options);}
function showTableCue(text,kind){
 const node=$('tableEffect');node.textContent=text;node.className='table-effect '+kind;
 node.getAnimations?.().forEach(a=>a.cancel());
 motion(node,[{opacity:0,transform:'translate(-50%,-55%) scale(.72)'},{opacity:1,transform:'translate(-50%,-50%) scale(1.04)',offset:.17},{opacity:1,transform:'translate(-50%,-50%) scale(1)',offset:.57},{opacity:0,transform:'translate(-50%,-58%) scale(.97)'}],{duration:870,easing:'ease-out'});
}
function sceneFeedback(){
 const next={game,round:game.round,honba:game.honba,pending:game.pending,drawn:game.players[0].drawn,deck:game.deck.length,
  reach:game.players.map(p=>p.reach),opens:game.players.map(p=>p.opens.length)};
 const prev=scene;scene=next;
 if(!prev||prev.game!==game||prev.round!==next.round||prev.honba!==next.honba)return;
 if(next.pending&&next.pending!==prev.pending){
  const pawn=game.players[next.pending.from];
  const river=next.pending.from===0?$('myRiver'):document.querySelector('.opponent:nth-child('+next.pending.from+') .river');
  motion(river?.querySelector?.('.mini-tile:last-child'),[{opacity:.4,translate:'0 -12px',scale:'.91'},{opacity:1,translate:'0 1px',scale:'1.04',offset:.76},{opacity:1,translate:'0 0',scale:'1'}],{duration:230,easing:'ease-out'});
  if(pawn.reach&&!prev.reach[next.pending.from]){sfx.play('reach');}else sfx.play('discard');
 }
 if(next.opens.some((n,i)=>n>prev.opens[i])){
  const i=next.opens.findIndex((n,j)=>n>prev.opens[j]);showTableCue(game.players[i].name+'　カケ！','kake');sfx.play('kake');
 }
 if(next.drawn!==null&&next.deck<prev.deck&&game.current===0){sfx.play('draw');
  motion($('hand').querySelector?.('.tile.drawn'),[{opacity:0,translate:'14px -14px',scale:'.9'},{opacity:1,translate:'0 0',scale:'1'}],{duration:260,easing:'cubic-bezier(.2,.8,.2,1)'});
 }
}

const setup=$('setup'),ruleDialog=$('ruleDialog'),resultDialog=$('resultDialog');
const fmt=n=>n.toLocaleString('ja-JP');
const badge=p=>p.reach?'<span class="reach-badge">リーチ中</span>':'';
const dealer=i=>game.dealer===i?'<span class="dealer">親</span>':'';
function mini(n,latest=false,reach=false){return '<span class="mini-tile'+(n===game.dora?' special':'')+(latest?' latest':'')+(reach?' reach-tile':'')+'"'+(reach?' aria-label="リーチ宣言牌 '+n+'"':'')+'>'+n+'</span>'}
function river(p,i){return p.river.map((n,j)=>mini(n,game.pending?.from===i&&j===p.river.length-1,j===p.reachRiver)).join('')}
function openHTML(e){return '<span class="open-set"><em>公開式</em>'+equationText(e)+'</span>'}
function factorHint(n){return EQUATIONS.filter(e=>e.c===n&&e.a>1).map(e=>e.a+'×'+e.b).join(' / ')}
function tile(n,i,active,p,canArrange){
 const selectedClass=reorderMode?(reorderFrom===i?' moving':''):(selected===i?' selected':''),isDrawn=p.drawn===i;
 const disabled=reorderMode?!canArrange:(!active||p.reach);
 const type=n===game.dora?'ドラ段':n<=9?'基本':'答え';
 return '<button type="button" class="tile '+(n>9?'answer':'')+(n===game.dora?' special':'')+(isDrawn?' drawn':'')+selectedClass+(p.reach&&!isDrawn?' locked':'')+'" data-index="'+i+'" '+(disabled?'disabled ':'')+'aria-label="'+n+'、'+type+(isDrawn?'、引いた牌':'')+'" aria-pressed="'+(reorderMode?reorderFrom===i:selected===i)+'"><span class="type">'+type+'</span><b>'+n+'</b>'+(hints&&factorHint(n)?'<small class="factor">'+factorHint(n)+'</small>':'')+'</button>';
}
function render(){
 if(!game)return;
 const p=game.players[0],active=game.phase==='discard'&&game.current===0,draw=game.phase==='draw'&&game.current===0;
 const won=active?(p.drawn!==null&&winningForm(p.hand,p.opens,p.reach,'ツモ',game.dora)):null;
 const canArrange=['draw','discard','react'].includes(game.phase)&&!p.reach&&!reaction;
 const autoReach=(active||draw)&&p.reach&&!won;
 if(!canArrange){reorderMode=false;reorderFrom=-1;}
 $('reorder').disabled=!canArrange;$('sortHand').disabled=!canArrange;
 $('reorder').setAttribute('aria-pressed',String(reorderMode));
 $('reorder').textContent=reorderMode?'並べ替え完了':'並べ替え';
 $('hand').classList.toggle('reorder-mode',reorderMode);
 $('round').textContent='東'+Math.min(game.round+1,game.n)+'局'+(game.honba?' '+game.honba+'連荘':'');$('dora').textContent=game.dora+'の段';$('pool').textContent=fmt(game.pool);
 $('deck').textContent=game.deck.length;$('num').textContent=game.n+'人';
 updateHTML($('opponents'),game.players.slice(1).map((cpu,j)=>{
  const i=j+1,activeClass=game.current===i&&['draw','discard'].includes(game.phase)?' active':'';
  return '<article class="opponent'+activeClass+(cpu.reach?' reach-state':'')+'"><div class="opponent-head"><span><span class="cpu-symbol">'+i+'</span>'+cpu.name+dealer(i)+badge(cpu)+'</span><b>'+fmt(cpu.score)+'点</b></div><div class="backs" aria-label="手牌 '+cpu.hand.length+'枚">'+Array(cpu.hand.length).fill('<i class="back"></i>').join('')+'</div><div class="river-area"><span class="zone-label">捨て牌</span><div class="river">'+river(cpu,i)+'</div></div><div class="opens">'+cpu.opens.map(openHTML).join('')+'</div></article>';
 }).join(''));
 document.querySelector('.player-area').classList.toggle('active',active||draw||!!reaction);
 $('playerBadge').innerHTML=dealer(0)+badge(p);$('myScore').textContent=fmt(p.score)+' 点';
 $('handCount').textContent='　'+p.hand.length+'枚 / 公開'+p.opens.length+'組';
 updateHTML($('myRiver'),river(p,0));updateHTML($('myOpens'),p.opens.map(openHTML).join(''));
 const focusedIndex=document.activeElement?.closest?.('.tile')?.dataset?.index;
 updateHTML($('hand'),p.hand.map((n,i)=>tile(n,i,active,p,canArrange)).join(''));
 if(focusedIndex!==undefined){const focused=$('hand').querySelector?.('[data-index="'+focusedIndex+'"]');if(focused&&!focused.disabled)focused.focus({preventScroll:true});}
 $('pickLabel').textContent=reorderMode?(reorderFrom<0?'移動元の牌をタップ、またはドラッグ':'移動先の牌をタップ（選んだ牌：'+p.hand[reorderFrom]+'）'):p.reach?(won?'アガリ！':'リーチ中：自動進行'):(active?(selected>=0?'選択中：'+p.hand[selected]:'数字をタップして捨て牌を選択'):'3組＋アタマ＋役をそろえよう');
 const status={draw:draw?['あなたの番','ツモ（引く）を押そう！','山札から1枚引きます。']:['ツモ','CPUが引いています…',''],discard:active?['あなたの番',won?'アガリ！ 3組＋アタマ完成！':'いらない牌を1枚選ぼう',won?'ツモアガリ！ を押して得点しよう。':'手牌の数字から九九の式3組・アタマ・役を狙おう。']:['打牌',game.players[game.current].name+'が考え中…','相手の捨て牌からカケ・ロンができることも。'],react:['捨て牌',game.players[game.pending?.from]?.name+' が '+game.pending?.value+' を捨てた',''],result:['結果','局が終了しました',''],matchover:['対局終了','おつかれさま！','']}[game.phase];
 if(autoReach){
  status[0]='リーチ中・自動';
  status[1]=draw?'自動でツモしています…':'アガリでなければ自動でツモ切り…';
  status[2]='ロンやツモでアガれるときに止まるよ。';
 }
 if(reorderMode&&(active||draw)){
  status[0]='並べ替え中';
  status[1]='式を作りやすい順番にしよう';
  status[2]='移動しても捨て牌にはなりません。';
 }
 if(reaction){
  status[0]=reaction.type==='ron'?'ロンのチャンス！':'カケのチャンス！';
  status[1]=game.players[game.pending.from].name+' の「'+game.pending.value+'」';
  status[2]=reaction.type==='ron'?'役のあるアガリ形が完成！ ロンできます。':'どの式を完成させる？ スキップもできるよ。';
 }
 $('phasePill').textContent=status[0];$('status').textContent=status[1];$('substatus').textContent=status[2];
 $('turnIndicator').textContent=game.phase==='result'||game.phase==='matchover'?'':game.players[game.current]?.name+' の手番';
 $('history').innerHTML=game.events.map(x=>'<li>'+x+'</li>').join('');
 $('reaction').hidden=!reaction;
 $('reaction').innerHTML=reaction?'<div class="reaction-actions"><span class="call-card">'+game.pending.value+'</span>'+(reaction.type==='ron'?'<button class="gold" data-action="ron">ロン！</button>':reaction.options.map((o,i)=>'<button class="call-choice" data-action="kake" data-index="'+i+'">'+equationText(o.e)+'</button>').join(''))+'<button class="secondary" data-action="pass">スキップ</button></div>':'';
 $('draw').hidden=!draw||p.reach||reorderMode;$('discard').hidden=!active||p.reach||reorderMode;$('discard').disabled=selected<0;
 $('tsumo').hidden=!won||reorderMode;$('reach').hidden=!active||p.reach||reorderMode;$('reach').disabled=!active||p.reach||selected<0||!game.canReach(selected);
 $('hint').hidden=!(active||draw)||p.reach||reorderMode;$('helpLine').textContent=help||(autoReach?'手牌固定・自動ツモ切り中':'');
 reachNotice.update(String(game.round)+':'+(game.honba||0),game.players.map((x,i)=>({i,name:x.name,reach:x.reach})),0);
 sceneFeedback();
}
function clearPick(){selected=-1;help='';reaction=null;reorderMode=false;reorderFrom=-1;pointerDrag=null;}
function stopTimer(){clearTimeout(timer);timer=null;}
function schedule(){
 stopTimer();
 if(!game||setup.open||ruleDialog.open||resultDialog.open||dealerRoulette.open)return;
 if(game.phase==='result'||game.phase==='matchover'){showResult();return;}
 if(reaction)return;
 if(game.current===0){
  const p=game.players[0];
  if(game.phase==='draw'&&!p.reach)return;
  if(game.phase==='discard'&&(!p.reach||(p.drawn!==null&&winningForm(p.hand,p.opens,p.reach,'ツモ',game.dora)))){render();return;}
 }
 const v=version;
 timer=setTimeout(()=>{if(v!==version)return;step()},Math.max(game.phase==='react'?260:450,reachNotice.pauseMs()));
}
function step(){
 if(!game||setup.open||ruleDialog.open||resultDialog.open||dealerRoulette.open)return;
 const arranging=reorderMode,oldFrom=reorderFrom,oldHand=game.players[0].hand.slice();
 if(game.phase==='react'){
  const r=game.ronCandidates();
  if(r.length){if(r[0]===0){reaction={type:'ron'};render();return;}game.claimRon(r[0]);}
  else{
   const k=game.kakeCandidates();
   if(k.length){const i=k[0],p=game.players[i],opts=kakeOptions(p.hand,game.pending.value,p.opens,p.reach);
    if(i===0){reaction={type:'kake',options:opts};render();return;}
    const opt=cpuKake(p,game.pending.value,game.random);
    if(opt)game.claimKake(i,opts.findIndex(o=>o.e===opt.e));else game.decline(i,'kake');
   }else game.closeReaction();
  }
 }else if(['draw','discard'].includes(game.phase)&&game.current!==0)cpuTurn(game);
 else if(game.current===0&&game.players[0].reach){
  const p=game.players[0];
  if(game.phase==='draw')game.draw();
  else if(game.phase==='discard'&&!(p.drawn!==null&&winningForm(p.hand,p.opens,p.reach,'ツモ',game.dora)))game.discard(p.drawn);
 }
 const stillWaiting=game.current!==0||game.phase==='react';
 const unchanged=oldHand.length===game.players[0].hand.length&&oldHand.every((n,i)=>n===game.players[0].hand[i]);
 if(arranging&&stillWaiting&&unchanged&&!reaction&&!game.players[0].reach&&['draw','discard','react'].includes(game.phase)){selected=-1;help='';reorderFrom=oldFrom;}else clearPick();
 render();schedule();
}
function newGame(n,difficulty){
 stopTimer();reachNotice.reset();version++;game=new Game(n,Math.random,difficulty);clearPick();render();dealerRoulette.show(game.players.map((p,i)=>i===0?'あなた':p.name),game.dealer,{onFinish:schedule});
}
function playerAction(action){
 if(!game||dealerRoulette.open||game.current!==0||reaction||reorderMode)return;
 let ok=false;
 if(action==='draw')ok=game.draw();
 else if(action==='discard')ok=game.discard(selected);
 else if(action==='reach')ok=game.discard(selected,true);
 else if(action==='tsumo')ok=game.tsumo();
 if(ok){clearPick();render();schedule();}
}
function showHint(){
 if(!game)return;
 const p=game.players[0];
 if(game.phase==='draw'&&game.current===0){
  const w=waitingTiles(p.hand,p.opens);
  help=w.length?'形の待ち（役・フリテン別）：'+w.join('・'):'まだテンパイではありません。次の牌を引いてみよう。';
 }else if(game.phase==='discard'&&game.current===0){
  if(p.reach){help='リーチ中。引いた牌で完成していなければ、そのまま捨てよう。';}
  else if((p.drawn!==null&&winningForm(p.hand,p.opens,p.reach,'ツモ',game.dora))){help='役あり！ ツモできます。';}
  else{
   const i=selected>=0?selected:bestDiscard(p.hand,p.opens).index;
   const rest=p.hand.filter((_,j)=>j!==i),w=waitingTiles(rest,p.opens);
   const e=EQUATIONS.filter(e=>removeTiles(rest,e.tiles)&&!(p.opens.some(s=>s.a===1)&&e.a===1)).sort((a,b)=>Number(a.a===1)-Number(b.a===1))[0];
   help=w.length?p.hand[i]+' を捨てると形の待ち：'+w.join('・'):(e?'例えば '+equationText(e)+' が作れるよ。':'かける数2枚と答えの組み合わせを探そう。');
   if(selected<0){selected=i;help='捨て候補 '+p.hand[i]+'。'+help;}
  }
 }
 render();
}
function showResult(){
 stopTimer();
 const total=game.phase==='matchover',next=$('nextRound');
 const isWin=!total&&game.result?.winner!==null;
 const yourWin=isWin&&game.result.winner===0;
 resultDialog.className=isWin?(yourWin?'win-result your-win':'win-result cpu-win'):total?'match-result':'draw-result';
 $('resultMedallion').textContent=isWin?game.result.method:total?'終局':'流局';
 $('resultTitle').textContent=total?'対局終了':'東'+(game.round+1)+'局 結果';
 if(total){
  const top=Math.max(...game.players.map(p=>p.score)),names=game.players.filter(p=>p.score===top).map(p=>p.name);
  $('resultHeading').textContent=names.length===game.n?'みんな同点！':names.join('・')+' が優勝！';
  $('resultContent').innerHTML='<div class="scoreboard">'+game.players.slice().sort((a,b)=>b.score-a.score).map(p=>'<div class="'+(p.score===top?'winner':'')+'"><span>'+p.name+'</span><b>'+fmt(p.score)+' 点</b></div>').join('')+'</div><p class="fine">おつかれさま！ また九九をつくって遊ぼう。</p>';
  next.textContent='もう一度遊ぶ';
 } else {
  const {winner,method,form,deltas,tenpai,repeat}=game.result;
  const scoreChanges='<div class="scoreboard">'+game.players.map((p,i)=>'<div><span>'+p.name+(tenpai?(tenpai[i]?'（テンパイ）':'（ノーテン）'):'')+'</span><b>'+(deltas[i]>0?'+':'')+fmt(deltas[i])+' → '+fmt(p.score)+'点</b></div>').join('')+'</div>';
  $('resultHeading').textContent=winner===null?method:game.players[winner].name+' が '+method+'！';
  $('resultContent').innerHTML=(winner===null?'':'<p class="result-win">完成した九九の3組とアタマ</p><div class="result-sets">'+form.sets.map(e=>'<span class="open-set">'+equationText(e)+'</span>').join('')+'<span class="open-set">アタマ '+form.pair+'・'+form.pair+'</span></div><ul class="result-list">'+form.score.items.map(([n,v])=>'<li><span>'+n+'</span><b>'+(v===10?'役満':v+'翻')+'</b></li>').join('')+'</ul><div class="result-total">'+(form.score.yakuman?'役満':form.score.han+'翻')+' ・ ＋'+fmt(deltas[winner])+'点</div>')+scoreChanges;
  next.textContent=game.players.some(p=>p.score<0)||(!repeat&&game.round+1===game.n)?'最終結果':repeat?'親の連荘':'次の局';
 }
 if(!resultDialog.open){if(isWin)sfx.play('agari');resultDialog.showModal();motion(resultDialog,[{opacity:0,transform:'translateY(12px) scale(.98)'},{opacity:1,transform:'translateY(0) scale(1)'}],{duration:240,easing:'ease-out'});}
}
function applyReorder(from,to){
 if(!game||!reorderMode)return;
 if(game.reorderHand(0,from,to)){reorderFrom=-1;selected=-1;help='';render();}
}
$('reorder').addEventListener('click',()=>{
 reorderMode=!reorderMode;reorderFrom=-1;selected=-1;help='';render();
});
$('sortHand').addEventListener('click',()=>{
 if(game?.sortHand(0)){reorderFrom=-1;selected=-1;help='数字順にそろえました。';render();}
});
$('hand').addEventListener('click',ev=>{
 if(Date.now()<suppressClickUntil)return;
 const t=ev.target.closest('.tile');if(!t||t.disabled)return;
 sfx.play('select');const idx=Number(t.dataset.index);
 if(reorderMode){
  if(reorderFrom<0){reorderFrom=idx;help='';render();}
  else if(reorderFrom===idx){reorderFrom=-1;render();}
  else applyReorder(reorderFrom,idx);
  return;
 }
 selected=selected===idx?-1:idx;help='';render();
});
// Mouse or touch drag is optional; the two-tap action also works without dragging.
const handEl=$('hand');
handEl.addEventListener('pointerdown',ev=>{
 const t=ev.target.closest('.tile');if(!reorderMode||!t||t.disabled||ev.button!==0)return;
 pointerDrag={id:ev.pointerId,from:Number(t.dataset.index),x:ev.clientX,y:ev.clientY,active:false,target:t};
});
handEl.addEventListener('pointermove',ev=>{
 if(!pointerDrag||pointerDrag.id!==ev.pointerId)return;
 if(!pointerDrag.active&&Math.hypot(ev.clientX-pointerDrag.x,ev.clientY-pointerDrag.y)>9){
  pointerDrag.active=true;handEl.setPointerCapture(ev.pointerId);pointerDrag.target.classList.add('moving');
 }
 if(pointerDrag.active)ev.preventDefault();
});
handEl.addEventListener('pointerup',ev=>{
 if(!pointerDrag||pointerDrag.id!==ev.pointerId)return;
 const d=pointerDrag;pointerDrag=null;
 if(!d.active)return;
 if(handEl.hasPointerCapture(ev.pointerId))handEl.releasePointerCapture(ev.pointerId);
 suppressClickUntil=Date.now()+220;
 const t=document.elementFromPoint(ev.clientX,ev.clientY)?.closest('.tile');
 if(t&&handEl.contains(t)&&!t.disabled){applyReorder(d.from,Number(t.dataset.index));}
 else render();
});
handEl.addEventListener('pointercancel',()=>{if(pointerDrag?.active)render();pointerDrag=null;});
$('reaction').addEventListener('click',ev=>{
 const b=ev.target.closest('[data-action]');if(!b||!reaction)return;
 if(b.dataset.action==='ron')game.claimRon(0);
 else if(b.dataset.action==='kake')game.claimKake(0,Number(b.dataset.index));
 else game.decline(0,reaction.type);
 clearPick();render();schedule();
});
for(const action of ['draw','discard','reach','tsumo'])$(action).addEventListener('click',()=>playerAction(action));
$('hint').addEventListener('click',showHint);
$('factorHints').addEventListener('change',ev=>{hints=ev.target.checked;render()});
$('rules').addEventListener('click',()=>{stopTimer();ruleDialog.showModal()});
$('closeRules').addEventListener('click',()=>ruleDialog.close());
ruleDialog.addEventListener('close',schedule);
$('restart').addEventListener('click',()=>{stopTimer();$('cancelSetup').hidden=false;setup.returnValue='';setup.showModal()});
setup.addEventListener('cancel',ev=>{if(!game)ev.preventDefault()});
setup.addEventListener('close',()=>{if(setup.returnValue==='start')newGame(+setup.querySelector('input[name="players"]:checked').value,setup.querySelector('input[name="difficulty"]:checked').value);else if(game)schedule();else setup.showModal()});
resultDialog.addEventListener('cancel',ev=>ev.preventDefault());
$('nextRound').addEventListener('click',()=>{
 if(game.phase==='matchover'){resultDialog.close();$('cancelSetup').hidden=false;setup.returnValue='';setup.showModal();return;}
 resultDialog.close();game.nextRound();clearPick();render();schedule();
});
$('cancelSetup').hidden=true;setup.showModal();

for(const id of ['gameSound','setupSound']){const host=document.getElementById(id);if(host)mountSoundControls(host);}

for(const id of ['rules','restart','startGame','cancelSetup','nextRound','create','join','ready','start']){const el=document.getElementById(id);if(el)el.addEventListener('click',()=>{if(!el.disabled)sfx.play('button')});}
