const key='katakana-factory-last-work';
export function rememberMode(mode){
  try{sessionStorage.setItem(key,mode==='advanced'?'advanced':'normal')}catch{}
}
export function resumeMode(app){
  try{if(sessionStorage.getItem(key)==='advanced'&&app.storage.canAccessAdvanced())return 'advanced'}catch{}
  return 'normal';
}
export function roomUrl(id,sample=false){
  const route=id==='home'?'?staffroom=1':'rooms/?room='+id;
  return new URL('../../'+route+(sample?'&sample=1':''),import.meta.url).href;
}
