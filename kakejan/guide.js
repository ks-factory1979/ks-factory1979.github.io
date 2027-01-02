/* Read-only presentation helper. It does not pause or interact with game logic. */
(function(){
  "use strict";
  const guide=document.getElementById("yakuReference");
  if(!guide)return;
  const byId=id=>document.getElementById(id);
  const reaction=byId("reaction"),phase=byId("phasePill"),status=byId("status"),playing=byId("playing");
  const summary=guide.querySelector("summary"),body=guide.querySelector(".kj-reference-body");
  guide.addEventListener("toggle",()=>{if(guide.open){body.scrollTop=0;body.focus({preventScroll:true});}});
  const playerControls=["draw","discard","tsumo"].map(byId);
  const visible=el=>!!el&&!el.hidden;
  function snapshot(){
    const inGame=!playing||!playing.hidden;
    const call=inGame&&visible(reaction);
    return {inGame,call,callKey:call?String(status.textContent)+"/"+String(phase.textContent):"",own:inGame&&playerControls.some(visible)};
  }
  let before=snapshot();
  function closeGuide(target){
    if(!guide.open)return;
    const focusInside=body.contains(document.activeElement);
    guide.open=false;
    if(focusInside)summary.focus({preventScroll:true});
    if(target&&typeof target.scrollIntoView==="function")target.scrollIntoView({block:"nearest",inline:"nearest",behavior:"auto"});
  }
  guide.querySelector(".kj-close-reference").addEventListener("click",()=>closeGuide(summary));
  guide.addEventListener("keydown",e=>{if(e.key==="Escape"&&guide.open){e.preventDefault();closeGuide(summary);}});
  function onChange(){
    const now=snapshot();
    if(!now.inGame)closeGuide();
    else if(now.call&&(!before.call||now.callKey!==before.callKey))closeGuide(reaction);
    else if(now.own&&!before.own)closeGuide(status);
    before=now;
  }
  const observer=new MutationObserver(onChange);
  [reaction,...playerControls].filter(Boolean).forEach(el=>observer.observe(el,{attributes:true,attributeFilter:["hidden"]}));
  [phase,status].filter(Boolean).forEach(el=>observer.observe(el,{childList:true,characterData:true,subtree:true}));
  if(playing)observer.observe(playing,{attributes:true,attributeFilter:["hidden","class"]});
})();
