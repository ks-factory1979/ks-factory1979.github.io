(function (app) {
  "use strict";
  class ItemRun {
    constructor(scene) {
      this.s=scene;
      this.economy=app.economy;
      this.token=scene.economyRun;
      this.id=this.economy?.itemFor(this.token);
      this.state="waiting";
      this.question=0;
      this.streak=0;
      this.hints=0;
      this.frozen=0;
      this.elapsed=0;
      this.marked=new WeakSet();
      this.spent=false;
      this.unknown=false;
      this.pending=null;
      this.queue=[];
      this.reserved=new Set();
      if(!this.id) return;
      const pref=app.EffectPreferences.load().id;
      this.reduced=window.matchMedia?.("(prefers-reduced-motion: reduce)").matches??window.__NINJA_REDUCED_MOTION;
      this.light=this.reduced||pref==="light";
      this.clear=pref==="clear";
      this.audio=new app.ItemAudio(window.ninjaAudio);
      this.key=Object.keys(app.ItemFX.items).find(k=>app.ItemFX.items[k].id===this.id);
      this.values=app.ItemPresets[this.id].values;
      const depth=app.Depth.HUD+4;
      this.hud=scene.add.rectangle(1218,134,235,44,0x061326,.9).setStrokeStyle(1,0xffdb89).setDepth(depth);
      this.caption=scene.add.text(1218,134,"",{fontFamily:app.UI.fontFamily,fontSize:"19px",fontStyle:"bold",color:"#fff2bf"}).setOrigin(.5).setDepth(depth+1);
      this.display();
    }
    display(msg) {
      if(!this.caption?.active) return;
      const name=app.ItemCatalog.get(this.id).name;
      const label=msg || (this.hints?"ヒント "+this.hints+"/3"+(this.hint?"　発動中":"　使用済み"):name+(this.spent?"　使用済み":"　装備"));
      this.caption.setText(label).setScale(Math.min(1,218/this.caption.width));
    }
    summary() {
      return this.spent||this.unknown?Object.freeze({id:this.id,count:this.spent?1:null,hints:this.hints,unknown:this.unknown}):null;
    }
    newQuestion() {
      this.endHint();
      this.question++;
      this.deferred=false;
      this.wrongHere=0;
      this.hint=false;
      if(this.state==="held") this.state="waiting";
    }
    can(id) {
      return this.id===id && !this.spent && !this.pending && !this.failed && this.state!=="closed";
    }
    expire() {
      if (this.pending && performance.now()>=this.pending.until) this.pending.resolve("timeout");
    }
    request(target,check,apply) {
      const s=this.s, token=this.token, q=this.question, instance=target?.__ninjaId;
      const current=()=>s.itemRun===this && s.economyRun===token && !s.ending && !s.scoringLocked &&
        this.state!=="closed" && q===this.question && s.gamePhase===app.GamePhase.PLAYING;
      if (!current() || this.pending || this.spent || this.failed || !check()) return false;
      const event={
        abort:typeof AbortController==="function"?new AbortController():null,
        runId:token.id, until:performance.now()+150,
        valid:()=>this.pending===event && current() && performance.now()<event.until &&
          (!target || target.__ninjaId===instance && s.spawnSystem.activeObjects.has(target)) && check(),
        resolve:status=>{
          if(this.pending!==event) return;
          clearTimeout(event.timer);
          if(status==="timeout")event.abort?.abort();
          this.pending=null;
          this.reserved.delete(target);
          if(!current()){ this.queue.length=0; this.reserved.clear(); return; }
          this.spent=status==="consumed";
          this.failed=!this.spent;
          this.unknown=status==="unknown";
          this.state=this.spent?"used":"unavailable";
          this.display(this.spent?null:this.unknown?"所持数を確認してね":"忍具を使えなかったよ");
          try { apply(this.spent); }
          finally {
            while(this.queue.length && current() && !this.pending) this.queue.shift()();
          }
        }
      };
      this.pending=event;
      this.state="committing";
      if(target)this.reserved.add(target);
      event.timer=setTimeout(()=>event.resolve("timeout"),151);
      this.economy.consumeItem(token,this.id,event).then(event.resolve,()=>event.resolve("save-failed"));
      return true;
    }
    present(x,y) {
      this.elapsed=0;this.lastFind=-Infinity;
      const cue=app.ItemFX.cues(this.key,this.values);
      this.cue=cue;
      try {this.audio.play(cue,this.values)} catch (_) {this.soundError=true}
      try {
        this.fx??=new app.ItemFX.ItemEffectManager(this.s);
        this.fx.start(this.key,x,y,this.values,cue,false);
      } catch (e) {this.visualError=String(e);this.fx?.reset()}
    }
    draw(ms) {
      if(!this.fx?.started) return;
      this.elapsed+=ms;
      try {
        this.fx.draw(this.elapsed);
        if(this.elapsed>=this.cue.finish){this.fx.reset();this.display()}
      } catch(e) {this.visualError=String(e); this.fx.reset()}
    }
    correct(o) {
      const s=this.s;
      return !!(o?.active && !o.__cut && o.symbolData && !o.__zoneCard && o.spawnQuestionId===s.currentQuestion.id &&
        s.gameModel.isCorrect(o.symbolData.id,s.currentQuestion.id));
    }
    visibleAnswer(){
      return this.s.spawnSystem.getActive().find(o=>this.correct(o)&&o.x>0&&o.x<1366&&o.y>0&&o.y<768);
    }
    answer(ok,target){
      if(ok){
        this.streak=this.wrongHere=0;
        this.deferred=false;
        if(this.state==="held")this.state="waiting";
        return;
      }
      this.streak++;this.wrongHere++;
      if(this.id==="true_sight")this.tryHint();
      if(this.can("time_seal")&&this.streak>=2)this.tryFreeze(target);
    }
    tryHint(){
      const s=this.s;
      if(this.hint||this.hints>=3||this.failed||this.pending||this.wrongHere<2||s.zoneSystem.isPaused()||
         !["active","drain"].includes(s.targetPhase)||this.state==="closed")return;
      const target=this.visibleAnswer();
      if(!target){this.state="held";return}
      const show=ok=>{
        if(!ok)return;
        this.state="used";
        this.hint=this.question;
        this.hints++;
        this.marked=new WeakSet();
        this.display();
        this.present(683,207);
      };
      if(this.spent)show(true);
      else this.request(null,()=>this.visibleAnswer()&&!s.zoneSystem.isPaused()&&this.wrongHere>=2,show);
    }
    endHint(){
      if(this.hint){
        this.hint=false;
        this.fx?.reset();
        this.audio?.stop();
        this.display();
      }
      this.wrongHere=0;
    }
    found(){
      if(this.hint&&this.elapsed-(this.lastFind??-Infinity)>250){
        this.lastFind=this.elapsed;
        try {this.audio.play({notes:[["find",0,.87]]},this.values)} catch(_){this.soundError=true}
      }
    }
    tryFreeze(target){
      const s=this.s;
      const check=()=>this.streak>=2&&s.roundSystem.remainingMs>0&&!s.zoneSystem.isPaused()&&
        ["active","drain"].includes(s.targetPhase)&&this.visibleAnswer();
      if(!check()){this.deferred=false;this.state="waiting";return}
      if(s.scrolls.current?.active){this.deferred=true;this.state="held";return}
      this.deferred=false;
      const x=target?.x??683,y=target?.y??360;
      this.request(target,()=>check()&&!s.scrolls.current?.active,yes=>{
        if(!yes)return;
        this.frozen=3000;
        for(const o of s.spawnSystem.getActive()){
          s.tweens.killTweensOf(o);
          o.clearTint();
        }
        this.display("時封じ　発動中");
        this.present(x,y);
      });
    }
    close() {
      if(this.state==="closed") return;
      this.state="closed";
      if(this.pending){clearTimeout(this.pending.timer);this.pending.abort?.abort()}
      this.pending=null;
      this.deferred=false;
      this.queue.length=0;
      this.reserved.clear();
      this.fx?.reset();
      this.audio?.destroy();
      this.caption?.destroy();this.hud?.destroy();
    }
  }
  app.ItemRun=ItemRun;
})(MapSymbolNinja);
