// Release registry. The owner-approved monthly update adds exactly one
// actual furniture item & its asset first, then registers the notice entry.
// Example shape: {id:'season-2027-01-kadomatsu',month:'2027-01',label:'ミニ門松',icon:'assets/staffroom/season-2027-01-kadomatsu-0.png'}
// Keep prior entries so previously obtained furniture remains compatible.
export const SEASONAL_CATALOG=Object.freeze([Object.freeze({"id":"season-2027-01-kadomatsu","month":"2027-01","label":"ミニ門松","icon":"assets/staffroom/season-2027-01-kadomatsu-0.png","kind":"floor","category":"lounge","price":650})]);
export function jstMonth(date=new Date()){
  const parts=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Tokyo',year:'numeric',month:'2-digit'}).formatToParts(date);
  const values=Object.fromEntries(parts.map(p=>[p.type,p.value]));return values.year+'-'+values.month;
}
export function seasonalActive(date=new Date(),catalog=SEASONAL_CATALOG){
  const month=jstMonth(date);
  return catalog.find(item=>item.month===month)??null;
}
export function seasonalMonthEnd(month){
  const [year,num]=month.split('-').map(Number);
  return num+'月'+new Date(Date.UTC(year,num,0)).getUTCDate()+'日まで';
}
export const SEASONAL_SEEN_KEY='katakana-factory-seasonal-notice-v1';
const volatileSeen=new Set();
export function seasonalSeen(id,backend=()=>localStorage){
  if(volatileSeen.has(id))return true;
  try{return JSON.parse(backend().getItem(SEASONAL_SEEN_KEY)||'[]').includes(id);}catch{return false;}
}
export function markSeasonalSeen(id,backend=()=>localStorage){
  volatileSeen.add(id);
  try{
    const store=backend(),old=JSON.parse(store.getItem(SEASONAL_SEEN_KEY)||'[]');
    store.setItem(SEASONAL_SEEN_KEY,JSON.stringify([...new Set([...(Array.isArray(old)?old:[]),id])]));
  }catch{}
}
