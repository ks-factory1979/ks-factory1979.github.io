(function(app){
  "use strict";
  class ItemAudio {
    static prepare(a) {
      if(a.itemReady) return;
      a.itemBuffers={};
      a.itemReady=Promise.allSettled(Object.entries(app.ItemClips).map(async ([id,b64])=>{
        a.itemBuffers[id]=await a._decodeAudioData(a._base64ToArrayBuffer(b64));
      }));
    }
    constructor(a){this.a=a;this.active=new Set();this.log=[];a.itemChannel=this}
    play(cue,values) {
      const a=this.a,ctx=a?.context;
      if(!ctx||ctx.state!=="running"||a.muted||!a.effectsEnabled) return;
      const origin=ctx.currentTime;
      for(const [name,ms,gain] of cue.notes){
        const data=a.itemBuffers?.[name]||a.scrollBuffers?.[name];
        if(!data||this.active.size>=16) continue;
        const src=ctx.createBufferSource(),g=ctx.createGain();
        // Match the lab's nominal .84 item bus and .71 master through the shared .48 effects bus.
        g.gain.value=gain*(values.volume/100)*.84*.71/.48;
        src.buffer=data;src.connect(g);g.connect(a.master);
        const voice={src,g};
        src.onended=()=>{src.disconnect();g.disconnect();this.active.delete(voice)};
        src.start(origin+ms/1000);this.active.add(voice);
        this.log.push({name,ms,origin,at:origin+ms/1000,gain:g.gain.value});
        if(this.log.length>40)this.log.shift();
      }
    }
    stop(){
      for(const v of this.active){
        const t=this.a.context.currentTime;
        v.g.gain.setTargetAtTime(0,t,.004);
        v.src.stop(t+.021);
      }
      this.active.clear();
    }
    destroy(){this.stop();if(this.a?.itemChannel===this)this.a.itemChannel=null}
  }
  app.ItemAudio=ItemAudio;
})(MapSymbolNinja);
