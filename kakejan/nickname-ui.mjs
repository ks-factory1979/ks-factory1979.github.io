import {nickname,editKana,loadName,saveName,MAX_NAME} from './nickname.mjs';
const $=id=>document.getElementById(id);
const hiragana=['あいうえお','かきくけこ','さしすせそ','たちつてと','なにぬねの','はひふへほ','まみむめも','や ゆ よ','らりるれろ','わ を ん'];
export function createNicknamePanel(storage){
 let saved=loadName(storage),done=null;
 const dialog=$('nicknameDialog'),input=$('nicknameInput'),message=$('nicknameMessage');
 function updateStored(){
  $('nicknameValue').textContent=saved||'まだ登録していません';
  $('nicknameEdit').textContent=saved?'名前を変える':'名前を登録';
  $('nicknameClear').hidden=!saved;
 }
 function refresh(){
  const valid=nickname(input.value);
  $('nicknameDone').disabled=!valid;
  message.textContent=input.value&&!valid?'8文字まで。ひらがな・カタカナ・英数字などが使えます。':Array.from(input.value).length+' / '+MAX_NAME+'文字';
 }
 function open(callback=null){
  done=callback;
  input.value=saved;refresh();dialog.showModal();
 }
 $('kanaGrid').replaceChildren(...hiragana.flatMap(row=>Array.from(row).map(char=>{
  const button=document.createElement('button');button.type='button';
  if(char===' '){button.className='kana-empty';button.disabled=true;button.setAttribute('aria-hidden','true');}
  else{button.textContent=char;button.className='kana-key';button.onclick=()=>{input.value=editKana(input.value,char);refresh();};}
  return button;
 })));
 for(const b of $('nicknameModifiers').querySelectorAll('button'))b.onclick=()=>{input.value=editKana(input.value,b.dataset.kana);refresh();};
 input.addEventListener('input',refresh);
 input.addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.isComposing){e.preventDefault();$('nicknameDone').click();}});
 $('nicknameDone').onclick=()=>{
  const name=nickname(input.value);
  if(!name)return;
  saved=saveName(storage,name);updateStored();
  const callback=done;done=null;dialog.close();callback?.(name);
 };
 $('nicknameCancel').onclick=()=>{done=null;dialog.close();};
 dialog.addEventListener('cancel',()=>{done=null;});
 $('nicknameEdit').onclick=()=>open();
 $('nicknameClear').onclick=()=>{saved=saveName(storage,'');updateStored();};
 updateStored();
 return {ensure(callback){return saved?callback(saved):open(callback);},open};
}
