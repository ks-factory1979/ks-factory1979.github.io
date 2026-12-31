const palette=['#57a99f','#f6cc75','#c67c58','#7799cf'];
export const DEALER_TIME=2400;
export function wheelAngle(count,dealer){return 1440+((360-dealer*360/count)%360);}
export function createDealerRoulette(){
 let dialog=null,timer=null,closeTimer=null,finished=false,onDone=null;
 const el=(tag,classes,text)=>{const n=document.createElement(tag);if(classes)n.className=classes;if(text!==undefined)n.textContent=text;return n;};
 function close(){
  clearTimeout(timer);clearTimeout(closeTimer);
  finished=true;
  if(dialog?.open)dialog.close();
  const cb=onDone;onDone=null;cb?.();
 }
 function cancel(){
  onDone=null;close();
 }
 function show(names,dealer,{ms=DEALER_TIME,allowSkip=true,onFinish=()=>{}}={}){
  cancel();
  if(names.length<2||names.length>4||!Number.isInteger(dealer)||dealer<0||dealer>=names.length){onFinish();return;}
  if(!dialog){
   dialog=el('dialog','kj-dealer-dialog');dialog.setAttribute('aria-labelledby','kj-dealer-heading');
   dialog.addEventListener('cancel',e=>{e.preventDefault();if(dialog.dataset.skip==='yes')close();});
   document.body.append(dialog);
  }
  finished=false;onDone=onFinish;dialog.dataset.skip=allowSkip?'yes':'no';
  const box=el('div','kj-dealer-body'),heading=el('h2','kj-dealer-heading','親（おや）決めルーレット！');heading.id='kj-dealer-heading';
  const desc=el('p','kj-dealer-desc','最初の親はだれかな？'),stage=el('div','kj-wheel-stage'),arrow=el('div','kj-wheel-arrow'),wheel=el('div','kj-roulette-wheel');
  const count=names.length,span=360/count;
  wheel.style.background='conic-gradient(from '+(-span/2)+'deg,'+names.map((_,i)=>palette[i]+' '+(i*span)+'deg '+((i+1)*span)+'deg').join(',')+')';
  names.forEach((_,i)=>{
   const label=el('span','kj-wheel-number',String(i+1));const rad=i*2*Math.PI/count;
   label.style.top=(50-Math.cos(rad)*34)+'%';label.style.left=(50+Math.sin(rad)*34)+'%';wheel.append(label);
  });
  const hub=el('div','kj-wheel-hub','親');stage.append(wheel,hub,arrow);
  const seats=el('div','kj-wheel-seats');seats.style.setProperty('--seats',String(count));seats.dataset.count=String(count);
  const chips=names.map((n,i)=>{const chip=el('span','kj-wheel-seat');chip.style.setProperty('--chip',palette[i]);chip.textContent=n;seats.append(chip);return chip;});
  const status=el('p','kj-dealer-result','抽選中…');status.setAttribute('role','status');status.setAttribute('aria-live','polite');
  const skip=el('button','secondary kj-dealer-skip','演出をスキップ');skip.type='button';skip.hidden=!allowSkip;skip.onclick=close;
  box.append(heading,desc,stage,seats,status,skip);dialog.replaceChildren(box);dialog.showModal();
  const reduce=globalThis.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
  const reveal=()=>{
   if(finished)return;
   wheel.style.transition='none';wheel.style.transform='rotate('+wheelAngle(count,dealer)+'deg)';
   chips[dealer].classList.add('winner');status.textContent=names[dealer]+' が 親！';desc.textContent='対局スタート！';
  };
  const spinMs=Math.max(0,ms-650);
  if(reduce||spinMs<120){reveal();}
  else{
   wheel.style.transform='rotate(0deg)';
   // Layout before transition: the ending angle is calculated from the already selected dealer.
   void wheel.offsetWidth;wheel.style.transition='transform '+spinMs+'ms cubic-bezier(.1,.5,.12,1)';
   wheel.style.transform='rotate('+wheelAngle(count,dealer)+'deg)';
   timer=setTimeout(reveal,spinMs);
  }
  closeTimer=setTimeout(close,Math.max(0,ms));
 }
 return {show,cancel,get open(){return !!dialog?.open&&!finished}};
}
export function shouldShowDealer(previous,next){
 return !!previous&&previous.phase==='lobby'&&!previous.paused&&!!next&&!next.paused&&next.pin===previous.pin&&next.generationExpiresAt===previous.generationExpiresAt&&next.round===0&&['draw','discard'].includes(next.phase)&&Number.isInteger(next.dealer);
}
