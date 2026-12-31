const fs=require('fs'),vm=require('vm'),assert=require('node:assert/strict'),{test}=require('node:test');
const run=(pending=false)=>{
 const buttons=[],timers=[],navigated=[];let asset=()=>new Proxy({},{get:(o,k)=>k==='x'?1104:()=>asset()});
 class Scene{}
 class Button{constructor(scene,x,y,w,label,cb){Object.assign(this,{scene,x,y,w,label,cb,enabled:true});buttons.push(this)}setEnabled(v){this.enabled=v;return this}}
 class Navigation{constructor(scene,buttons){this.buttons=buttons;this.enabled=true}setEnabled(v){this.enabled=v;this.buttons.forEach(b=>b.setEnabled(v))}}
 const UI={copyUnlockRequests:()=>[],enterScene:s=>{s.input.enabled=true;s.transitionLock=false},coverBackground(){},asset(){},transition(){},keepMenuTouchTargets:(s,b)=>{assert.equal(b.length,6)},attachUnlockScroll(){},createUtilityButtons(){},announce(){}};
 const app={UI,AssetKeys:{},economy:{},progress:{progressEnabled:false},KobanPresentation:class{constructor(){this.duration=820}},StageData:{getStage:()=>null},UIButton:Button,BookButtonNavigation:Navigation,CollectionBookModel:{resultSnapshot:r=>r}};
 const window={location:{assign:p=>navigated.push(p)},__NINJA_QA:{resultsShown:0},ninjaAudio:{play(){}}};
 const ctx={MapSymbolNinja:app,window,Phaser:{Scene},console};vm.createContext(ctx);vm.runInContext(fs.readFileSync('js/game/scenes/ResultScene.js','utf8'),ctx);
 const scene=new app.ResultScene();Object.assign(scene,{add:{text:asset,rectangle:asset},input:{enabled:true},scene:{isActive:()=>true},time:{delayedCall:(d,fn)=>{timers.push({d,fn});return {remove(){}}}},events:{once(){}},textures:{exists:()=>false}});
 scene.init({score:2500,progressEnabled:false,koban:{pendingReward:pending?10:0}});scene.create();
 return {scene,buttons,timers,navigated};
};
test('six non-overlapping result buttons; hideout only navigates after reward animation',()=>{
 const {buttons,timers,navigated}=run();assert.equal(buttons.length,6);
 const xs=buttons.map(b=>[b.x-b.w/2,b.x+b.w/2]).sort((a,b)=>a[0]-b[0]);assert.ok(xs[0][0]>=0&&xs.at(-1)[1]<=1366);for(let i=1;i<xs.length;i++)assert.ok(xs[i][0]>xs[i-1][1]);
 const b=buttons.find(x=>x.label==='隠れ家');assert.equal(b.enabled,false);b.cb();assert.equal(navigated.length,0);
 timers[0].fn();assert.equal(b.enabled,true);b.cb();assert.deepEqual(navigated,['./hideout/']);b.cb();assert.equal(navigated.length,1)
});
test('pending reward or lock prohibits navigation',()=>{for(const pending of [true,false]){const {scene,buttons,timers,navigated}=run(pending);timers[0].fn();if(!pending)scene.input.enabled=false;buttons.find(x=>x.label==='隠れ家').cb();assert.equal(navigated.length,0)}});
