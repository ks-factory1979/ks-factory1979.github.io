// Tiny original sprites. A unit is one pixel in the local illustration.
const palette={k:'#422f49',t:'#33787f',b:'#81deee',w:'#fffbe3',g:'#ffd56e',o:'#e8874b',r:'#cf5351',p:'#ff9caa',l:'#a3d56d',v:'#a690ed',d:'#476433'};
const patterns={
 note:['..kkk','..kgk','..k..','..k..','.kk..','kkk..','kk...'],
 heart:['.rr.rr.','rpprppr','rwppppr','rpppppr','.rpppr.','..rpr..','...r...'],
 leaf:['...dd','..dld','.dlld','dldd.','dd...'],
 petal:['.p.p.','pwppp','.pgp.','pp.pp'],
 flake:['..b..','b.w.b','.www.','b.w.b','..b..'],
 star:['...g...','...w...','..gwg..','gwwwwwg','..gwg..','...w...','...g...'],
 bubble:['.bb.','bw.b','b..b','.bb.'],
 can:['.kkkkk.','kwwwwwk','krrrrrk','krwwork','kroowrk','krwwork','krrrrrk','kbbbbbk','.kkkkk.'],
 moon:['..ggg..','.gw....','gw.....','gw.....','gw....g','.gwwgg.','..ggg..'],
 z:['kkkkkkk','kwwwwwk','kkkwwkk','..kwk..','.kwwkkk','kwwwwwk','kkkkkkk'],
 planet:['...kkk...','..kvbbk..','.kvbbwvk.','kgggggggk','.kkvvvkk.','...kkk...'],
 ship:['.....k......','...kkk..k...','...kwwkkk...','.kkkbbwwwkkk','krrroorrrrk.','.kkkkkkkkk..'],
 gull:['kk.......kk','..kw...wk..','....kwk....'],
 moth:['k.....k','kg...gk','kpgkgpk','.ggkgg.','.ok.ko.'],
 saucer:['.....kkkkk.....','....kbwwwbk....','...ktbbbbbtk...','.kkkkkkkkkkkkk.','kgtwtgtwtgtwtgk','.kkkkkkkkkkkkk.','....kogggok....','.....kkkkk.....'],
 courier:['....kkkkkkkk....','..kkgggwwgggkk.k','.kwoooooooooorkk','kwoowwggwwgrookk','.koooooooooorrkk','..kkggggggggkk.k','....kkkkkkkk....','......ktwk......','......kkkk......']
};
const sprites=new Map();
export function pixel(c,key,x,y,unit=1,alpha=1,flip=false){
  if(alpha<=0)return;
  if(!sprites.has(key)){
    const rows=patterns[key],s=document.createElement('canvas');s.width=rows[0].length;s.height=rows.length;
    const ctx=s.getContext('2d');
    rows.forEach((row,j)=>[...row].forEach((v,i)=>{if(palette[v]){ctx.fillStyle=palette[v];ctx.fillRect(i,j,1,1)}}));
    sprites.set(key,s);
  }
  const s=sprites.get(key);
  c.save();c.globalAlpha*=alpha;c.imageSmoothingEnabled=false;
  c.translate(Math.round(x),Math.round(y));c.scale(flip?-unit:unit,unit);c.drawImage(s,-(s.width>>1),-(s.height>>1));c.restore();
}
export const tau=2*Math.PI;
export const wave=t=>.5+.5*Math.sin(tau*t);
export const fade=t=>Math.sin(Math.PI*Math.min(1,Math.max(0,t)));
export function glow(c,x,y,r,color,amount,ratio=1){
  if(amount<=0)return;
  c.save();c.translate(x,y);c.scale(1,ratio);c.globalAlpha*=amount;
  const g=c.createRadialGradient(0,0,0,0,0,r);
  g.addColorStop(0,color);g.addColorStop(1,color+'00');c.fillStyle=g;c.fillRect(-r,-r,2*r,2*r);c.restore();
}
export function line(c,x,y,a,b,color,width=2,opacity=1){
  c.save();c.globalAlpha*=opacity;c.strokeStyle=color;c.lineWidth=width;c.beginPath();c.moveTo(x,y);c.lineTo(a,b);c.stroke();c.restore();
}
export function clip(c,polys){
  c.beginPath();
  for(const points of polys){
    for(let i=0;i<points.length;i+=2)if(i)c.lineTo(points[i],points[i+1]);else c.moveTo(points[i],points[i+1]);
    c.closePath();
  }
  c.clip();
}
