/* Presentation layer only. No game-state or network changes. */
(function(){
 const shell=document.querySelector('.shell'),table=document.querySelector('.tabletop'),center=table?.querySelector('.center'),mast=shell?.querySelector('.mast'),stats=shell?.querySelector('.summary');
 if(!center||!mast||!stats)return;
 const menu=document.createElement('details');menu.className='table-menu';
 menu.innerHTML='<summary aria-label="設定と操作メニュー">☰ メニュー</summary><div class="table-menu-panel"></div>';
 const panel=menu.lastElementChild;const playing=document.querySelector('#playing');const online=!!playing;
 const moveBack=[];const moveIntoMenu=n=>{if(!n)return;const marker=document.createComment('table-menu-origin');n.before(marker);moveBack.push({n,marker});panel.append(n);};
 const actions=mast.querySelector('.head-actions');
 if(actions)panel.append(actions);
 const sound=document.getElementById('gameSound');if(sound&&!online)panel.append(sound);
 const toggle=stats.querySelector('.toggle');if(toggle)panel.append(toggle);
 const cpu=stats.querySelector('.cpu-level');if(cpu)panel.append(cpu);
 const num=stats.querySelector('#num')?.parentElement;if(num)panel.append(num);
 const roomPin=stats.querySelector('#roomPin')?.parentElement;if(roomPin)panel.append(roomPin);
 const footer=shell.querySelector('footer');if(footer&&!online)panel.append(footer);
 
 mast.append(menu);
 const reach=document.getElementById('reach');if(reach){reach.textContent='リーチ';reach.setAttribute('aria-label','リーチして捨てる');reach.title='リーチして捨てる';}
 center.prepend(stats);
 const close=()=>menu.open=false;
 panel.addEventListener('click',ev=>{if(ev.target.closest('a,button')&&!ev.target.closest('#gameSound'))close()});
 document.addEventListener('pointerdown',ev=>{if(menu.open&&!menu.contains(ev.target))close()});
 menu.addEventListener('keydown',ev=>{if(ev.key==='Escape'){close();menu.firstElementChild.focus()}});
 const history=center.querySelector('.history');const guide=center.querySelector('.kj-yaku');
 for(const d of [history,guide])if(d)d.addEventListener('toggle',()=>{if(d.open){if(d===guide&&history)history.open=false;if(d===history&&guide)guide.open=false}});
 if(online){
  let active=false;
  const update=()=>{
   const next=!playing.hidden;
   if(next!==active){active=next;menu.open=false;menu.hidden=!active;document.body.classList.toggle('mahjong-view',active);
    if(active){moveIntoMenu(sound);moveIntoMenu(footer);moveIntoMenu(mast.querySelector('.backlink'));for(const id of ['pausePlaying','exitPlaying'])moveIntoMenu(document.getElementById(id));}
    else{for(const {n,marker} of moveBack.splice(0))marker.replaceWith(n);if(guide)guide.open=false;if(history)history.open=false;}
   }
   menu.hidden=!next;const gachi=playing.classList.contains('gachi');
   const familyGuide=document.getElementById('onlineFamilyGuide'),gachiGuide=document.getElementById('onlineGachiGuide'),txt=document.getElementById('onlineGuideTitle');
   if(familyGuide)familyGuide.hidden=gachi;if(gachiGuide)gachiGuide.hidden=!gachi;if(txt)txt.textContent=gachi?'役一覧・点数':'役・ボーナス一覧';
  };
  new MutationObserver(update).observe(playing,{attributes:true,attributeFilter:['hidden','class']});update();
 }else document.body.classList.add('mahjong-view');
})();
