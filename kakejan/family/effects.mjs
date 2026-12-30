import {sfx} from './sfx.mjs';
// Cosmetic state-transition effects. No rules, network traffic or timing changes.
export function detectTableEffects(before,after){
 if(!before||!after||before.key!==after.key)return [];
 const changes=[];
 if(after.pending&&JSON.stringify(before.pending)!==JSON.stringify(after.pending))changes.push({type:'discard',seat:after.pending.from});
 else {const p=after.players.find(x=>Number.isFinite(x.riverCount)&&x.riverCount>(before.players.find(y=>x.i===y.i)?.riverCount??x.riverCount));if(p)changes.push({type:'discard',seat:p.i});}
 if(after.deckCount<before.deckCount&&after.handCount>before.handCount&&after.drawn!==null&&after.drawn!==undefined)
  changes.push({type:'draw',seat:after.seat});
 for(const p of after.players){
  const old=before.players.find(q=>q.i===p.i);
  if(!old)continue;
  if(p.openCount>old.openCount)changes.push({type:'open',seat:p.i,name:p.name});
  if(p.reach&&!old.reach)changes.push({type:'reach',seat:p.i,name:p.name});
 }
 return changes;
}
const byId=(root,id)=>root.querySelector('#'+id);
export class TableEffects{
 constructor(root=()=>document.querySelector('.tabletop')){
  this.root=root;this.before=null;this.resultKey=null;this.bannerTimer=null;this.resultTimer=null;
 }
 reset(){
  this.before=null;this.resultKey=null;clearTimeout(this.bannerTimer);clearTimeout(this.resultTimer);
  this.root()?.querySelector('.fx-banner')?.remove();
 }
 flash(el,cls,ms){
  if(!el)return;
  el.classList.add(cls);setTimeout(()=>el.classList.remove(cls),ms);
 }
 label(name,word,own){
  const center=this.root()?.querySelector('.center');if(!center)return;
  center.querySelector('.fx-banner')?.remove();clearTimeout(this.bannerTimer);
  const el=document.createElement('div');el.className='fx-banner';el.setAttribute('aria-hidden','true');
  el.textContent=own?word:name+'　'+word;center.append(el);
  this.bannerTimer=setTimeout(()=>el.remove(),1000);
 }
 update(after){
  const changes=detectTableEffects(this.before,after);this.before=after;
  // One sound for the canonical accepted state transition. No replay of initial snapshots or duplicate renders.
  const fx=changes.find(x=>x.type==='reach')||changes.find(x=>x.type==='open')||changes.find(x=>x.type==='discard')||changes.find(x=>x.type==='draw');if(fx)sfx.play(fx.type==='open'?'kake':fx.type);
  const root=this.root();if(!root)return changes;
  for(const event of changes){
   if(event.type==='discard')this.flash(root.querySelector('.mini-tile.latest'),'fx-discard',300);
   else if(event.type==='draw')this.flash(root.querySelector('#hand .tile.drawn'),'fx-draw',320);
   else if(event.type==='open'){
    const opened=event.seat===after.seat?root.querySelector('#myOpens .open-set:last-child'):
     root.querySelector('.opponent[data-seat="'+event.seat+'"] .open-set:last-child');
    this.flash(opened,'fx-open',350);
    this.label(event.name,'カケ！',event.seat===after.seat);
   }else if(event.type==='reach'){
    const p=event.seat===after.seat?byId(root,'playerBadge'):root.querySelector('.opponent[data-seat="'+event.seat+'"]');
    this.flash(p?.querySelector('.reach-badge'),'fx-reach',700);
    // ReachNotice owns the independent larger declaration.
   }
  }
  return changes;
 }
 placeHand(index){
  if(Number.isInteger(index)&&index>=0){sfx.play('draw');this.flash(this.root()?.querySelector('#hand .tile[data-index="'+index+'"]'),'fx-shift',260);}
 }
 result(el,key,kind,win=false){
  if(!el)return;
  el.dataset.result=kind;
  if(this.resultKey===key)return;
  this.resultKey=key;if(win&&this.before)sfx.play('agari');
  // Re-rendering the same remote snapshot must not replay an agari celebration.
  clearTimeout(this.resultTimer);el.classList.remove('fx-result');el.classList.add('fx-result');
  this.resultTimer=setTimeout(()=>el.classList.remove('fx-result'),750);
 }
}
