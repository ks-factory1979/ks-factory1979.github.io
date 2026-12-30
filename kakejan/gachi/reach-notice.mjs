// A riichi declaration is an independent visual cue: later draws/calls cannot replace it.
// No game rules, remote time limits, or network messages are changed.
export function reachTransition(previous,key,players){
 const active=players.filter(p=>p.reach);
 const fresh=previous&&previous.key===key?active.filter(p=>!previous.seats.includes(p.i)):[];
 return {active,fresh,next:{key,seats:active.map(p=>p.i)}};
}
export class ReachNotice{
 constructor({strip,burst,who,word,clock=()=>Date.now(),setTimer=(fn,ms)=>globalThis.setTimeout(fn,ms),clearTimer=id=>globalThis.clearTimeout(id)}){
  Object.assign(this,{strip,burst,who,word,clock,setTimer,clearTimer}); this.previous=null;this.timer=null;this.until=0;this.announced=[];this.activeText='';
 }
 reset(){
  this.previous=null;this.until=0;this.activeText='';this.announced=[];this.clearTimer(this.timer);this.timer=null;
  if(this.strip){this.strip.hidden=true;this.strip.textContent='';}
  if(this.burst){this.burst.hidden=true;this.burst.classList.remove('reach-burst-show');}
 }
 update(key,players,self){
  const changing=this.previous&&this.previous.key!==key;
  if(changing)this.reset();
  const {active,fresh,next}=reachTransition(this.previous,key,players);this.previous=next;
  const name=p=>p.i===self?'あなた':p.name;
  const other=active.filter(p=>p.i!==self);
  const text=active.length?'リーチ中：'+active.map(name).join('・')+(other.length?'　捨て牌に注意！':''):'';
  if(this.strip&&text!==this.activeText){this.strip.textContent=text;this.strip.hidden=!active.length;this.activeText=text;}
  if(!fresh.length)return fresh;
  // If a new player declares during the 2.3s cue, show both, not just the last player.
  const now=this.clock();
  this.announced=now<this.until?this.announced.concat(fresh.filter(p=>!this.announced.some(q=>q.i===p.i))):fresh.slice();
  this.until=now+2300;
  if(this.who)this.who.textContent=this.announced.map(name).join('・')+' が';
  if(this.word)this.word.textContent='リーチ！';
  if(this.burst){this.burst.hidden=false;this.burst.classList.remove('reach-burst-show');void this.burst.offsetWidth;this.burst.classList.add('reach-burst-show');}
  this.clearTimer(this.timer);
  this.timer=this.setTimer(()=>{if(this.burst){this.burst.hidden=true;this.burst.classList.remove('reach-burst-show');}this.announced=[];this.timer=null;},2300);
  return fresh;
 }
 // CPU-only: give the declaration time to register before automatic moves resume.
 // Online never uses this delay; calls and reactions retain their existing deadlines.
 pauseMs(){return Math.max(0,this.until-this.clock());}
}
export const createReachNotice=()=>new ReachNotice({
 strip:document.getElementById('reachNotice'),burst:document.getElementById('reachBurst'),
 who:document.getElementById('reachWho'),word:document.getElementById('reachWord')
});
