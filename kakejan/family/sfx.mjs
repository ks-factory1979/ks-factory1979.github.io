const names = ['select','draw','discard','kake','reach','agari','button'];
export function createKakejanSfx({
  assetBase=new URL('./assets/',import.meta.url),
  storageKey='kakejan.sfx.v1', defaultEnabled=false, defaultVolume=.45
}={}){
  let context=null, master=null, enabled=!!defaultEnabled,
    volume=defaultVolume, disposed=false, loading=null, gestureHandlers=false;
  const buffers=new Map(), heard=new Map(), listeners=new Set(), active=new Set();
  const clamp=v=>Math.min(1,Math.max(0,Number.isFinite(Number(v))?Number(v):.45));
  volume=clamp(volume);
  try {
    const saved=JSON.parse(globalThis.localStorage?.getItem(storageKey)??'null');
    if(saved){if(typeof saved.enabled==='boolean')enabled=saved.enabled;
      if(typeof saved.volume==='number')volume=clamp(saved.volume);}
  } catch {}
  const getState=()=>({enabled,volume,ready:!!context&&context.state==='running'&&buffers.size===names.length});
  function save(){
    try{globalThis.localStorage?.setItem(storageKey,JSON.stringify({enabled,volume}));}catch{}
    if(master&&context)master.gain.setValueAtTime(enabled?volume*.35:0,context.currentTime);
    for(const fn of listeners)try{fn(getState());}catch{}
  }
  function startContext(){
    if(disposed)return false;
    if(context)return true;
    const Ctor=globalThis.AudioContext??globalThis.webkitAudioContext;
    if(!Ctor)return false;
    try{
      context=new Ctor(); master=context.createGain();
      master.gain.value=enabled?volume*.35:0; master.connect(context.destination);
      return true;
    }catch{context=null;master=null;return false;}
  }
  // Called from a trusted user gesture, synchronously before awaiting anything.
  async function unlock(){
    if(!enabled||!startContext())return false;
    try{
      const resume=context.state==='running'?Promise.resolve():context.resume();
      if(!loading){
        loading=Promise.all(names.map(async name=>{
          if(buffers.has(name))return;
          const response=await fetch(new URL(name+'.wav',assetBase));
          if(!response.ok)throw Error('SE asset unavailable: '+name);
          const raw=await response.arrayBuffer();
          const buffer=await new Promise((resolve,reject)=>{
            const promise=context.decodeAudioData(raw,resolve,reject);
            if(promise?.then)promise.then(resolve,reject);
          });
          if(!disposed)buffers.set(name,buffer);
        })).catch(()=>{loading=null;});
      }
      await Promise.all([resume,loading]);
      return !disposed&&context?.state==='running'&&buffers.size===names.length;
    }catch{return false;}
  }
  function gesture(){if(enabled)void unlock();}
  function installGesture(){
    if(gestureHandlers||!globalThis.document)return;
    gestureHandlers=true;
    document.addEventListener('pointerdown',gesture,{capture:true,passive:true});
    document.addEventListener('touchend',gesture,{capture:true,passive:true});
    document.addEventListener('keydown',gesture,{capture:true,passive:true});
  }
  installGesture();
  function setEnabled(v){
    enabled=!!v;
    if(!enabled){for(const source of active){try{source.stop();}catch{}}active.clear();}
    save();
    if(enabled)void unlock();
  }
  function setVolume(v){volume=clamp(v);save();}
  function play(name,{key}={}){
    if(disposed||!names.includes(name))return false;
    // Record keys even while muted/preloading; never replay stale network effects.
    if(key!==undefined&&key!==null){
      const k=String(key);
      if(heard.has(k))return false;
      heard.set(k,true);
      if(heard.size>512)heard.delete(heard.keys().next().value);
    }
    if(!enabled||volume<=0||!context||context.state!=='running'||!buffers.has(name))return false;
    if(active.size>=4)return false;
    try{
      const node=context.createBufferSource(); node.buffer=buffers.get(name);
      node.connect(master);active.add(node);
      node.onended=()=>{active.delete(node);try{node.disconnect();}catch{}};
      node.start();return true;
    }catch{return false;}
  }
  function subscribe(fn){listeners.add(fn);fn(getState());return ()=>listeners.delete(fn);}
  function destroy(){
    disposed=true;
    if(gestureHandlers&&globalThis.document){
      document.removeEventListener('pointerdown',gesture,true);
      document.removeEventListener('touchend',gesture,true);
      document.removeEventListener('keydown',gesture,true);
    }
    listeners.clear(); active.clear(); buffers.clear(); heard.clear();
    try{void context?.close();}catch{}
  }
  return {getState,unlock,setEnabled,setVolume,play,subscribe,destroy};
}
export const sfx=createKakejanSfx();
export function mountSoundControls(container,{controller=sfx}={}){
  if(!container)throw new Error('A sound control container is required');
  const wrapper=document.createElement('div');
  wrapper.className='kakejan-sound-controls';
  const toggle=document.createElement('button');
  toggle.type='button';
  const label=document.createElement('label');
  label.textContent='音量 ';
  const slider=document.createElement('input');
  slider.type='range';slider.min='0';slider.max='100';slider.step='5';
  slider.setAttribute('aria-label','効果音の音量');
  label.append(slider);wrapper.append(toggle,label);container.append(wrapper);
  const unsubscribe=controller.subscribe(({enabled,volume})=>{
    toggle.textContent=enabled?'🔊 効果音 ON':'🔇 効果音 OFF';
    toggle.setAttribute('aria-pressed',String(enabled));
    slider.value=String(Math.round(volume*100));slider.disabled=!enabled;
  });
  toggle.addEventListener('click',()=>controller.setEnabled(!controller.getState().enabled));
  slider.addEventListener('input',()=>controller.setVolume(Number(slider.value)/100));
  return ()=>{unsubscribe();wrapper.remove();};
}
