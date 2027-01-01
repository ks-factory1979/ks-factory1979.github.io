// Per-room user-supplied instrumental tracks, gapless via decoded Web Audio buffers.
export const TRACKS=Object.freeze({
 cafe:{name:'木漏れ日のカフェ',file:'assets/bgm/cafe-loop.mp3?v=003'},
 coast:{name:'海辺の休憩室',file:'assets/bgm/coast-loop.mp3?v=003'},
 astro:{name:'星空の天文ラウンジ',file:'assets/bgm/astro-loop.mp3?v=003'}
});
export function makeRoomBgm({room,button,doc=document,win=window,fetcher=fetch,getGain=()=>.36,onMuted=()=>{},makeContext=()=>new (win.AudioContext||win.webkitAudioContext)()}){
 const track=TRACKS[room];if(!track)throw Error('Unknown room');
 let context=null,buffer=null,source=null,gain=null,wanted=false,loading=false,generation=0,error=false;
 const paint=()=>{button.textContent='♪ BGM '+(loading?'準備中':wanted?'ON':'OFF');button.setAttribute('aria-pressed',String(wanted));button.setAttribute('aria-label',track.name+'のBGM '+(loading?'準備中。中止する':wanted?'を止める':'を再生する'));button.title=error?'読み込みできませんでした。もう一度お試しください':track.name+'の専用BGM'};
 function stop(){if(source){try{source.stop()}catch{}source.disconnect();source=null}if(gain){gain.disconnect();gain=null}}
 async function enable(){
   if(getGain()<=0){onMuted();return}const ticket=++generation;wanted=true;loading=true;error=false;paint();
   try{
     if(!context||context.state==='closed'){context=makeContext();buffer=null}
     // Resume is invoked synchronously under the click gesture (including iOS).
     await context.resume();
     if(ticket!==generation||!wanted)return;
     if(!buffer){const r=await fetcher(track.file);if(!r.ok)throw Error('BGM download');const decoded=await context.decodeAudioData(await r.arrayBuffer());if(ticket!==generation||!wanted)return;buffer=decoded}
     if(ticket!==generation||!wanted)return;
     stop();source=context.createBufferSource();source.buffer=buffer;source.loop=true;source.loopStart=0;source.loopEnd=buffer.duration;
     gain=context.createGain();gain.gain.value=getGain();
     if(gain.gain.linearRampToValueAtTime){
       gain.gain.setValueAtTime(0,context.currentTime);
       gain.gain.linearRampToValueAtTime(getGain(),context.currentTime+.12);
     }source.connect(gain);gain.connect(context.destination);source.start();
     if(doc.hidden)await context.suspend();
     if(ticket===generation){loading=false;paint()}
   }catch{if(ticket===generation){stop();wanted=false;loading=false;error=true;paint()}}
 }
 function disable(){++generation;wanted=false;loading=false;stop();if(context&&context.state==='running')context.suspend().catch(()=>{});paint()}
 button.onclick=()=>wanted?disable():enable();
 doc.addEventListener('visibilitychange',()=>{if(!context||!wanted)return;if(doc.hidden)context.suspend().catch(()=>{});else if(source)context.resume().catch(()=>{})});
 win.addEventListener('pagehide',()=>{if(context&&wanted)context.suspend().catch(()=>{})});
 win.addEventListener('pageshow',()=>{if(context&&wanted&&source&&!doc.hidden)context.resume().catch(()=>{})});
 paint();return {get track(){return track},get active(){return wanted&&!loading},disable,updateGain(){
   if(!gain)return;
   if(gain.gain.setTargetAtTime)gain.gain.setTargetAtTime(getGain(),context.currentTime,.035);
   else gain.gain.value=getGain();
 }};
}
