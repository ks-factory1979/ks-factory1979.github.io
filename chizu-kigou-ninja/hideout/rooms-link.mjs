export function updateRoomLinks(state){
 const api=MapSymbolNinja.HideoutRooms,total=api.total(state.rewardReceipts);
 for(const el of document.querySelectorAll('[data-room-link]')){
  const room=el.dataset.roomLink,p=api.rooms[room],name=room==='second'?'二階':'庭',locked=!api.unlocked(room,state.rewardReceipts);
  el.textContent=locked?name+' 🔒'+p.threshold:name+'へ';
  el.classList.toggle('locked',locked);
  el.title=locked?'累計獲得 '+total+' / '+p.threshold+'枚':name+'が解放済み';
  el.setAttribute('aria-label',locked?name+'：累計'+p.threshold+'枚で解放、現在'+total+'枚':name+'へ');
 }
}