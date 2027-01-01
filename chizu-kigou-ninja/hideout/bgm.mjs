// Single gapless Web Audio loop. User gestures unlock it; preferences are
// independent of furniture saves. Never start another source while loading.
export const BGM_KEY='chizu-ninja-hideout-bgm-v1';
export function setupBgm({button,doc=document,win=window,storage,fetchAudio=globalThis.fetch}={}){
 let enabled=true,ctx=null,buffer=null,source=null,loading=null,started=false,error=false;
 let gainValue=0.34,muted=false;
 try{
  storage ??= win.localStorage;
  const prefs=JSON.parse(storage.getItem('chizuKigouNinja_audio_v1'));
  muted=storage.getItem('chizu-kigou-ninja-muted')==='1'||prefs?.bgmEnabled===false;
  if(Number.isFinite(prefs?.bgmVolume))gainValue*=Math.max(0,Math.min(.5,prefs.bgmVolume))/.22;
 }catch{}
 try{enabled=storage.getItem(BGM_KEY)!=='off'}catch{}
 const render=()=>{
  button.setAttribute('aria-pressed',String(enabled));
  button.textContent=muted||!gainValue?'♪ 本編で消音':enabled?'♪ BGM ON':'♪ BGM OFF';
  button.disabled=muted||!gainValue;button.title=button.disabled?'本編の音設定を確認してね':enabled?(error?'BGMを再試行するには部屋をタップ':started?'BGMを止める':'最初のタップでBGM再生'):'BGMを再生';
  button.dataset.playing=String(!!source&&ctx?.state==='running'&&!doc.hidden);
 };
 function stop(){
  if(source){try{source.stop()}catch{}try{source.disconnect()}catch{}source=null}
  render();
 }
 async function begin(){
  if(muted||!gainValue||!enabled||doc.hidden)return;
  try{
   if(!ctx){const C=win.AudioContext||win.webkitAudioContext;if(!C)throw Error('Web Audio unavailable');ctx=new C();ctx.addEventListener?.('statechange',render)}
   // Request resume synchronously inside the user's interaction.
   if(ctx.state!=='running')await ctx.resume();
   if(muted||!gainValue||!enabled||doc.hidden)return;
   if(!buffer){
    if(!loading)loading=(async()=>{
      const reply=await fetchAudio(new URL('assets/hearth-loop.mp3?v=060',import.meta.url));
      if(!reply.ok)throw Error('BGM download failed');
      return ctx.decodeAudioData(await reply.arrayBuffer());
    })().finally(()=>loading=null);
    buffer=await loading;
   }
   if(!enabled||doc.hidden||source)return;
   const gain=ctx.createGain();gain.gain.value=gainValue;gain.connect(ctx.destination);
   const node=ctx.createBufferSource();node.buffer=buffer;node.loop=true;node.loopStart=0;node.loopEnd=buffer.duration;node.connect(gain);
   node.onended=()=>{try{gain.disconnect()}catch{}};
   source=node;node.start();started=true;error=false;render();
  }catch{error=true;render()}
 }
 function gesture(e){if(button.contains(e.target)||!enabled)return;if(!source||ctx?.state!=='running')void begin()}
 button.addEventListener('click',()=>{
  enabled=!enabled;try{storage.setItem(BGM_KEY,enabled?'on':'off')}catch{}
  render();if(enabled)void begin();else stop();
 });
 doc.addEventListener('pointerup',gesture,true);
 doc.addEventListener('click',gesture,true);
 doc.addEventListener('keydown',gesture,true);
 doc.addEventListener('visibilitychange',()=>{
  if(doc.hidden){if(ctx?.state==='running')void ctx.suspend().catch(()=>{});render()}
  else if(started&&enabled){void begin();render()}
 });
 win.addEventListener('pagehide',()=>{stop();if(ctx)void ctx.suspend().catch(()=>{})});
 win.addEventListener('pageshow',()=>{if(started&&enabled)void begin()});
 render();
 return {get enabled(){return enabled},get playing(){return !!source&&ctx?.state==='running'&&!doc.hidden},get duration(){return buffer?.duration||0}};
}
