const box='<svg viewBox="0 0 40 39" shape-rendering="crispEdges" aria-hidden="true">'+
  '<g stroke="#523636" stroke-width="1.5" stroke-linejoin="round"><path fill="#a3653d" d="M5 13l15-6 15 6v17l-15 7-15-7z"/>'+
  '<path fill="#eea756" d="M5 13l15 6v18L5 30z"/><path fill="#ffd48a" d="M5 13l15-6 15 6-15 6z"/>'+
  '<path fill="#fff0bc" stroke="none" d="M11 10l4-1 14 6v7l-4 2v-7zM8 20l8 3v6l-8-3z"/>'+
  '<path stroke="#8c5444" stroke-width="1" d="M10 23l4 1m-4 1 3 1"/>'+
  '<g class="wr-flap" fill="#ffd17a"><path d="M5 13l15 6-5-9L1 5zM35 13l-15 6 5-9 14-5z"/></g></g></svg>';
const tool='<svg viewBox="0 0 32 32" aria-hidden="true"><path stroke="#503939" stroke-width="2" fill="#f3f4ca" d="M27 4l-5 6-4-1-1-4 4-4Q9 0 12 13L2 23Q0 30 8 29L19 17Q32 18 27 4Z"/><circle cx="6" cy="25" r="2" fill="#6d534b"/></svg>';

export class RoomEffects{
  constructor(panel,layer){this.panel=panel;this.layer=layer}
  end(){
    if(!this.frame)return;
    cancelAnimationFrame(this.frame);this.frame=0;this.blocked=false;
    this.layer.replaceChildren();this.panel.wallet.textContent=this.panel.e.state.wallet.toLocaleString('ja-JP')+'円';
    this.panel.draw();
  }
  play(action,p,target,spent){
    const {panel,layer}=this,{audio,view,e}=panel;
    const buy=action==='place'&&spent>0,build=action==='expand',store=action==='store';
    const type=buy?'delivery':action,object=store?p:target;
    const sound={place:'good',move:'good',rotate:'empty_tap',store:'order_change',clear:'order_change',pick:'empty_tap',expand:'combo_milestone'};
    if(buy)audio.playSfx('order_change');else if(sound[action])audio.playSfx(sound[action]);
    if(!object&&!build)return;
    if(panel.life?.mode==='off'||matchMedia('(prefers-reduced-motion: reduce)').matches)return;
    const pos=build?{x:50,y:43}:view.percent(object);
    this.blocked=!!(buy||build);
    if(this.blocked){
      layer.innerHTML='<div class="wr-parcel '+(build?'tool':'')+'" style="left:'+pos.x+'%;top:'+pos.y+'%">'+(build?tool:box)+
        Array.from({length:7},(_,i)=>'<i style="--angle:'+i*51+'deg"></i>').join('')+'</div>';
      const w=panel.wallet.getBoundingClientRect(),r=layer.getBoundingClientRect();
      layer.insertAdjacentHTML('beforeend','<b style="left:'+(w.left-r.left)+'px;top:'+(w.bottom-r.top+6)+'px">−'+spent.toLocaleString('ja-JP')+'円</b>');
    }
    const duration=buy?760:build?960:action==='pick'?145:195;
    const start=performance.now();
    let opened=false,landed=false;
    const tick=now=>{
      const t=Math.min(1,Math.max(0,(now-start)/duration));
      if(t>=1){this.end();return}
      if(spent)panel.wallet.textContent=(e.state.wallet+Math.round(spent*Math.max(0,1-1.6*t))).toLocaleString('ja-JP')+'円';
      if(buy&&t>.33&&!opened){opened=true;audio.playSfx('empty_tap')}
      if(buy&&t>.72&&!landed){landed=true;audio.playSfx('perfect')}
      const from=build?{x:0,y:0}:view.center(action==='move'?p:object);
      const to=build?from:view.center(object);
      const k=action==='move'?(1-t)**3:0;
      const lift=buy?t<.52?0:Math.abs(Math.sin((t-.52)*Math.PI*4.16))*30*(1-t):action==='pick'?4*t:action==='rotate'?0:6*Math.sin(t*Math.PI);
      if(!build)panel.draw({type,object,t,dx:k*(from.x-to.x),dy:k*(from.y-to.y)-lift,
        alpha:buy&&t<.52?0:store?1-t:1,scale:store?1-t*.7:1});
      this.frame=requestAnimationFrame(tick);
    };
    this.frame=requestAnimationFrame(tick);
    if(buy)panel.draw({type,object,alpha:0,scale:1,dx:0,dy:0});
  }
}
