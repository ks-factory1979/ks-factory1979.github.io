// Pseudonyms only; no spaces, punctuation, contact details, or control characters.
export const NICKNAME_KEY='kakejan-nickname-v1';
export const MAX_NAME=8;
const pattern=/^[ぁ-ゖァ-ヺー・A-Za-z0-9]{1,8}$/u;
export function nickname(value){
 if(typeof value!=='string')return '';
 const n=value.normalize('NFKC').trim();
 return pattern.test(n)?n:'';
}
export function seatName(n,i){return nickname(n)?(i+1)+'：'+nickname(n):'プレイヤー'+(i+1);}
export function joinNickname(value){return typeof value==='string'&&value.startsWith('v07:')?nickname(value.slice(4)):'';}
export function isJoinVersion(value){return value==='v07'||!!joinNickname(value);}
export function joinValue(value){const n=nickname(value);return n?'v07:'+n:'v07';}
export function removeLast(s){return Array.from(s).slice(0,-1).join('');}
const marks={
 '゛':{'か':'が','き':'ぎ','く':'ぐ','け':'げ','こ':'ご','さ':'ざ','し':'じ','す':'ず','せ':'ぜ','そ':'ぞ','た':'だ','ち':'ぢ','つ':'づ','て':'で','と':'ど','は':'ば','ひ':'び','ふ':'ぶ','へ':'べ','ほ':'ぼ','う':'ゔ','ぱ':'ば','ぴ':'び','ぷ':'ぶ','ぺ':'べ','ぽ':'ぼ'},
 '゜':{'は':'ぱ','ひ':'ぴ','ふ':'ぷ','へ':'ぺ','ほ':'ぽ','ば':'ぱ','び':'ぴ','ぶ':'ぷ','べ':'ぺ','ぼ':'ぽ'},
 '小':{'あ':'ぁ','い':'ぃ','う':'ぅ','え':'ぇ','お':'ぉ','や':'ゃ','ゆ':'ゅ','よ':'ょ','つ':'っ','わ':'ゎ'}
};
export function editKana(s,key){
 if(key==='←')return removeLast(s);
 if(marks[key]){
  const last=Array.from(s).at(-1);
  if(!last)return s;
  const entry=marks[key][last];
  if(entry)return removeLast(s)+entry;
  // Press the same modifier twice to return to the base form.
  const reverse=Object.keys(marks[key]).find(k=>marks[key][k]===last);
  return reverse?removeLast(s)+reverse:s;
 }
 if(Array.from(s).length>=MAX_NAME)return s;
 return s+key;
}
export function loadName(storage){
 try{return nickname(storage?.getItem(NICKNAME_KEY));}catch{return '';}
}
export function saveName(storage,value){
 const valid=nickname(value);
 try{if(valid)storage?.setItem(NICKNAME_KEY,valid);else storage?.removeItem(NICKNAME_KEY);}catch{}
 return valid;
}
