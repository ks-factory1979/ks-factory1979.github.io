import {seasonalActive,seasonalMonthEnd,seasonalSeen,markSeasonalSeen} from '../staffroom/SeasonalCatalog.js?v=1.4.0';
import {furniture} from '../staffroom/StaffRoomState.js?v=1.4.0';
import {staffRoomEnabled} from '../game/BuildMode.js';
// The notice is registered only once the actual item has been implemented.
// An absent/broken catalog entry never interrupts game startup.
export function installSeasonalNews(scene,options={}){
  const doc=options.document??document;
  const $=id=>doc.getElementById(id);
  const button=$('seasonal-news-open'),dialog=$('seasonal-news'),image=$('seasonal-news-image');
  const item=staffRoomEnabled()?seasonalActive(options.date??new Date(),options.catalog):null;
  if(!button||!dialog||!item||!furniture(item.id)){if(button)button.hidden=true;return ()=>{};}
  button.hidden=false;
  $('seasonal-news-name').textContent=item.label;
  $('seasonal-news-period').textContent=seasonalMonthEnd(item.month)+"　｜　"+furniture(item.id).price+"円";
  image.src=item.icon;image.alt=item.label;
  let active=true;
  const open=()=>{if(active&&!dialog.open){try{dialog.showModal();}catch{}}};
  const close=()=>{if(dialog.open)dialog.close();};
  const finish=()=>{if(active){markSeasonalSeen(item.id);button.focus();}};
  const go=()=>{markSeasonalSeen(item.id);close();scene.startStaffRoom({featured:item.id});};
  dialog.addEventListener('close',finish);
  button.onclick=open;$('seasonal-news-dismiss').onclick=close;$('seasonal-news-room').onclick=go;
  if(!seasonalSeen(item.id))open();
  return ()=>{active=false;dialog.removeEventListener('close',finish);close();button.onclick=null;$('seasonal-news-dismiss').onclick=null;$('seasonal-news-room').onclick=null;button.hidden=true;};
}
