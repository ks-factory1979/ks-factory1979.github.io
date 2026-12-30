/* Presentation only: the most recently added discard is brought into view.
   Re-rendering an unchanged river must not move a player who is reading older
   discards. No game actions or network requests. */
(function(){
  "use strict";
  const mq=matchMedia("(min-width:900px) and (min-height:500px) and (orientation:landscape)");
  const opponents=document.getElementById("opponents"), own=document.getElementById("myRiver");
  if(!opponents||!own)return;
  let before=[];
  let priorNodes=[];
  let positions=[];
  document.addEventListener("scroll",e=>{
    if(!mq.matches)return;
    const i=priorNodes.indexOf(e.target);
    if(i!==-1)positions[i]=e.target.scrollTop;
  },true);
  function keepLatest(){
    if(!mq.matches){before=[];priorNodes=[];positions=[];return;}
    const rivers=[...opponents.querySelectorAll(".river"),own];
    const now=rivers.map(r=>Array.from(r.children).map(x=>x.textContent).join(","));
    rivers.forEach((r,i)=>{
      if(before[i]!==now[i]||(priorNodes[i]!==r&&now[i]!==""&&before[i]===undefined)){
        r.scrollTop=r.scrollHeight;
      }else if(priorNodes[i]!==r&&priorNodes[i]){
        // Online render replaces opponent elements even when their river is unchanged.
        r.scrollTop=positions[i]??0;
      }
      positions[i]=r.scrollTop;
    });
    positions.length=rivers.length;
    before=now;priorNodes=rivers;
  }
  const watcher=new MutationObserver(keepLatest);
  watcher.observe(opponents,{childList:true,subtree:true});
  watcher.observe(own,{childList:true,subtree:true});
  mq.addEventListener("change",keepLatest);
  keepLatest();
})();
