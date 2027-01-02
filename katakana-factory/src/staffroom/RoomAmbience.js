import {pixel,wave,fade,glow,line,clip} from './RoomPixels.js';

// Coordinates follow window.png (701 × 415) or the 900 × 507 room paintings.
// Inset individual panes exclude the mullions, hinges and skylight beams.
const factory=[
 [54,92,106,42,192,42,192,197,54,197],[211,42,343,42,343,197,211,197],
 [361,42,496,42,496,197,361,197],[515,42,596,42,646,93,646,197,515,197]
];
const garden=[
 [546,140,558,142,558,172,546,169],[565,144,579,146,579,177,565,174],
 [599,149,615,153,615,184,599,181],[623,155,642,159,642,191,623,186],
 [661,162,679,166,679,197,661,193],[688,167,706,171,706,204,688,200],
 [726,174,745,178,745,213,726,209],[753,181,774,185,774,220,753,215],
 [794,187,812,191,812,230,794,226],[821,193,837,196,837,236,821,232]
];
const water=[
 [192,190,229,188,336,194,336,214,322,214,322,208,292,208,292,216,240,216,240,208,220,208,220,218,206,218,206,212,192,212],
 [586,181,626,180,626,190,597,187],[637,181,676,182,676,196,637,191],
 [686,189,722,189,722,201,686,197],[733,192,753,192,747,204,733,202]
];
const seaSky=[[192,134,218,134,242,124,296,124,336,132,336,149,272,169,192,174]];
const night=[
 [144,179,154,154,178,128,216,115,204,141,199,166],
 [216,162,227,131,249,102,256,103,283,99,278,145],
 [290,146,296,103,319,91,334,111,342,136],
 [354,134,350,115,400,104,405,124],
 [349,108,339,87,330,78,368,60,388,78,397,97],
 [391,57,431,41,438,39,438,89,411,95],
 [414,100,440,94,441,115,418,120],
 [466,118,473,100,494,105,487,123],
 [463,91,463,39,509,54,496,76,489,97],
 [506,97,516,76,534,62,566,81,553,104],
 [501,127,505,105,548,113,544,137],
 [558,138,565,114,578,95,592,100,615,100,635,95,651,106,671,141,680,164],
 [676,123,657,98,715,119,739,143,753,175,696,163]
];
const stars=[[162,159],[239,141],[266,117],[304,129],[330,123],[360,82],[388,91],[426,55],[474,52],[489,80],[539,91],[575,134],[643,137],[659,154],[694,131],[734,154]];
const schedule={home:[['courier',30,60,12]],cafe:[['moth',30,60,9]],coast:[['pass',30,60,9]],astro:[['meteor',15,35,.95],['saucer',60,120,10]]};
export class Visitors{
  constructor(id,random=Math.random){
    this.random=random;this.events=schedule[id].map(([kind,min,max,duration])=>({kind,min,max,duration}));
    this.reset();
  }
  reset(){this.active=null;this.boat=true;for(const e of this.events)this.delay(e)}
  delay(e){e.left=e.min+this.random()*(e.max-e.min)}
  shoot(){this.active={kind:'meteor',duration:.95,age:0};this.delay(this.events[0])}
  advance(dt,quiet){
    if(this.active){
      this.active.age+=dt;
      if(this.active.age>=this.active.duration)this.active=null;
    }
    for(const e of this.events){
      e.left-=dt*(quiet ? .48:1);
      if(e.left>0||this.active)continue;
      let kind=e.kind;
      if(kind==='pass'){kind=this.boat?'ship':'gull';this.boat=!this.boat}
      this.active={kind,duration:e.duration,age:0};this.delay(e);
    }
    return this.active;
  }
}
function factoryView(c,t,event,fixtures,quiet){
  if(!fixtures)return;
  for(const lamp of fixtures.lamps){
    glow(c,lamp.x,lamp.y,41,'#ffbf51',.17+.18*wave(t/6.4+lamp.x),1.08);
    glow(c,lamp.x,lamp.y,14,'#fff8ae',.19+.2*wave(t/6.4+lamp.x));
  }
  c.save();c.transform(...fixtures.window);
  c.save();
  clip(c,[[55,216,191,216,191,372,55,372],[212,216,343,216,343,372,212,372],
    [361,216,496,216,496,372,361,372],[516,216,646,216,646,372,516,372]]);
  for(const [x,y] of [[94,291],[120,249],[171,292],[220,294],[242,341],[461,354],[556,269],[598,270],[544,304]]){
    const k=wave(t/(4+x%6)+y*.73);
    glow(c,x,y,15,'#ffb033',.2+.48*k);c.fillStyle='rgba(255,246,169,'+(.12+.53*k)+')';c.fillRect(x-3,y-5,6,10);
  }
  c.restore();clip(c,factory);
  for(const [i,[x,y]] of [[137,146],[176,122],[246,155]].entries()){
    const count=quiet?1:3;
    for(let j=0;j<count;j++){
      const f=(t/(3.1+.21*i)+.33*j+.4*i+.036*Math.sin(t*.9+i))%1;
      const xx=x+f*(31+12*Math.sin(i+t*.71))+5*Math.sin(6*f+j),yy=y-78*f;
      const s=4+f*7;
      c.save();c.globalAlpha*=fade(f)*.55;c.fillStyle='#fff3cd';
      for(const [a,b,w,h] of [[-1.4,-.6,3,1.2],[-.8,-1.3,1.6,2.5],[1,-.9,1,1]]){
        c.fillRect(Math.round(xx+a*s),Math.round(yy+b*s),w*s,h*s);
      }
      c.fillStyle='#ded3d2';c.fillRect(xx-s,yy+s*.55,1.85*s,.6*s);c.restore();
    }
  }
  if(event){
    const f=event.age/event.duration;
    pixel(c,'courier',628-565*f,78+6*Math.sin(f*11),2.65,.9*fade(Math.min(1,Math.max(0,f))**.8));
  }
  c.restore();
}
function cafe(c,t,event,quiet){
  c.save();clip(c,[[446,230,844,338,655,417,313,294]]);
  for(let i=0;i<(quiet?6:15);i++){
    const x=509+(i*91)%270+8*Math.sin(t*.65+i),y=265+(x-509)*.29+(i%4)*12;
    glow(c,x,y,28+i%3*9,'#fff2ac',.14+.33*wave(t/(7+i%5)+i*.34),.44);
  }
  c.restore();
  for(let i=0;i<(quiet?2:6);i++){
    const f=(i*.167+t/(8+i))%1,x=538+i*43+13*Math.sin(5*f+i),y=263+10*i-92*f;
    pixel(c,'star',x,y,.66,.7*fade(f));glow(c,x,y,5,'#fffad1',.52*fade(f));
  }
  if(event){
    const f=event.age/event.duration;
    c.save();clip(c,garden);c.translate(808-216*f,199-35*f+10*Math.sin(18*f));c.scale(.49+.51*wave(t*2.2),1);
    pixel(c,'moth',0,0,2,Math.min(1,fade(f)*3));c.restore();
  }
}
function coast(c,t,event,quiet){
  c.save();clip(c,water);
  for(let i=0;i<(quiet?9:24);i++){
    const f=(t/(2.4+i%4)+i*.41)%1,x=(i%2?194+(i*23)%128:590+(i*67)%159)+f*16,y=i%2?194+(i*11)%19:182+(x-586)*.074+(i%5);
    line(c,x-4,y,x+7,y,'#ccf9ff',1.6,.82*fade(f));
    if(i%3===0)pixel(c,'star',x,y,1,fade(f)**3);
  }
  if(event?.kind==='ship'){
    const f=event.age/event.duration;
    pixel(c,'ship',345-165*f,196+Math.sin(f*34),1.48,.93);
  }
  c.restore();
  if(event?.kind==='gull'){
    const f=event.age/event.duration;
    c.save();clip(c,seaSky);c.translate(180+170*f,151-11*Math.sin(f*3.14));c.scale(1,.45+wave(1.27*t));
    pixel(c,'gull',0,0,1.24,.8);c.restore();
  }
  for(let i=0;i<4;i++)glow(c,229+i*32,289+i%2*15,65,'#fff4c1',.13+.18*wave(t/7+i*.16),.27);
}
function astro(c,t,event,quiet){
  c.save();clip(c,night);
  stars.forEach(([x,y],i)=>{
    if(quiet&&i%2)return;
    const a=wave(t/(3.6+i%5)+i*.326);
    glow(c,x,y,7,'#adcfff',a*.65);pixel(c,'star',x,y,i%3===0?1:.66,.1+a*.85);
  });
  glow(c,605,126,52,'#d7e7ff',.17+.27*wave(t/9));
  if(event){
    const f=event.age/event.duration;
    if(event.kind==='meteor'){
      const x=409-189*f,y=58+101*f;
      for(let j=0;j<15;j++)line(c,x+3*j,y-1.6*j,x+3*j+3,y-1.6*j-1.6,'#ffecaf',2,fade(f)*(1-j/15));
      glow(c,x,y,12,'#ffe6a7',fade(f));pixel(c,'star',x,y,1.6,fade(f));
    }else pixel(c,'saucer',745-273*f,143-54*f+6*Math.sin(f*16),1.3,.94*fade(f));
  }
  c.restore();
  const a=wave(t/8);
  glow(c,450,300,76,'#ffbc49',.16+.29*a,.53);
  for(let i=0;i<8;i++){
    const rad=i*Math.PI/4,len=i%2?20:36;
    line(c,450,300,450+len*Math.cos(rad),300+len*.55*Math.sin(rad),'#fff5b3',2,.15+.61*a);
  }
  for(const x of [340,557])glow(c,x,300,20,'#ffe28a',.4*wave(t/7+x),.66);
}
export function landscape(c,id,t,event,fixtures,quiet){
  if(id==='home')factoryView(c,t,event,fixtures,quiet);
  if(id==='cafe')cafe(c,t,event,quiet);
  if(id==='coast')coast(c,t,event,quiet);
  if(id==='astro')astro(c,t,event,quiet);
}
