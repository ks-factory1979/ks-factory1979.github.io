import {pixel,wave,fade,glow,line,tau} from './RoomPixels.js';

// Normalized points in the four source images, before perspective correction.
// Back views use the visible top edge instead of painting through a cabinet.
const spots={
 radio:[[.66,.16],[.67,.15],[.31,.18],[.38,.19]],
 vending:[[.34,.78],[.66,.78],[.45,.67],[.83,.64]],
 lamp:[[.73,.31],[.28,.28],[.31,.29],[.73,.28]],
 plant:[[.52,.15],[.41,.15],[.55,.16],[.44,.17]],
 locker:[[.48,.54],[.51,.54],[.45,.48],[.49,.46]],
 sofa:[[.56,.5],[.52,.46],[.52,.19],[.53,.16]],
 armchair:[[.41,.59],[.56,.59],[.48,.21],[.56,.21]],
 bookshelf:[[.34,.35],[.47,.33],[.39,.15],[.26,.15]],
 coffee:[[.37,.31],[.51,.26],[.5,.28],[.45,.29]],
 desk:[[.34,.19],[.26,.18],[.72,.21],[.69,.2]],
 chair:[[.43,.49],[.52,.48],[.46,.53],[.48,.54]],
 'cafe-counter':[[.42,.45],[.37,.43],[.35,.36],[.72,.39]],
 'cafe-cake':[[.56,.22],[.41,.22],[.42,.14],[.54,.16]],
 'cafe-booth':[[.5,.47],[.75,.45],[.5,.22],[.25,.45]],
 'cafe-bistro':[[.52,.38],[.48,.35],[.5,.38],[.46,.37]],
 'cafe-bread':[[.34,.47],[.48,.47],[.46,.13],[.48,.13]],
 'cafe-trolley':[[.49,.29],[.36,.24],[.39,.21],[.4,.27]],
 'coast-chair':[[.46,.43],[.52,.47],[.36,.25],[.59,.24]],
 'coast-bed':[[.27,.2],[.71,.2],[.85,.35],[.16,.35]],
 'coast-shelf':[[.59,.54],[.38,.54],[.39,.22],[.55,.22]],
 'coast-rack':[[.41,.24],[.61,.19],[.58,.21],[.46,.18]],
 'coast-cooler':[[.43,.25],[.52,.28],[.5,.28],[.43,.27]],
 'coast-barrel':[[.44,.19],[.56,.22],[.5,.2],[.43,.17]],
 'astro-telescope':[[.88,.12],[.69,.15],[.5,.082],[.16,.15]],
 'astro-orrery':[[.46,.23],[.46,.24],[.49,.23],[.58,.23]],
 'astro-desk':[[.48,.39],[.48,.43],[.57,.17],[.43,.17]],
 'astro-sofa':[[.41,.44],[.48,.47],[.54,.21],[.55,.19]],
 'astro-beanbag':[[.49,.58],[.45,.53],[.42,.45],[.55,.43]],
 'astro-projector':[[.5,.25],[.5,.25],[.5,.23],[.5,.24]]
};
export function spot(p){return spots[p.type]?.[p.rot]??[.5,p.type==='rug'||p.type==='clock' ? .5:.31]}
export const hot=new Set(['cafe-counter','cafe-trolley','cafe-bistro']);
export class Reactions{
  constructor(){this.items=new Map();this.time=0;this.next=0}
  tap(p,mode){
    if(!p||this.time<this.next||this.items.has(p.key))return false;
    this.next=this.time+.16;
    if(this.items.size>=3)this.items.delete(this.items.keys().next().value);
    const duration=mode==='off' ? .75:(p.type==='astro-projector'?3.4:1.65)*(mode==='quiet' ? .65:1);
    this.items.set(p.key,{p,duration,age:0});return true;
  }
  advance(dt){
    this.time+=dt;
    for(const [key,a] of this.items)if((a.age+=dt)>=a.duration)this.items.delete(key);
  }
  reset(){this.items.clear();this.next=0}
}
export function steam(c,t,n=2,amount=.8){
  for(let j=0;j<n;j++){
    const f=(t*.43+j*.385)%1;
    for(let i=0;i<6;i++){
      const h=f*28+i*1.5;
      const x=Math.sin(.33*h+t*2+j)*2.3+(j%3-1)*2.2;
      c.fillStyle='rgba(255,250,226,'+(.64*fade(f)*amount*(1-i/8))+')';
      c.fillRect(Math.round(x),-Math.round(h),2+i*.36,2);
    }
  }
}
function ripple(c,r,a){
  c.strokeStyle='#fff2ad';c.lineWidth=2;c.save();c.globalAlpha*=a;c.beginPath();c.ellipse(0,0,r,r*.35,0,0,tau);c.stroke();c.restore();
}
function burst(c,t,key,n,r,up=0){
  for(let i=0;i<n;i++){
    const a=i*2.4-.6,f=Math.max(0,(t-.04*i)/(1-.04*i)),d=r*(1-(1-f)**2);
    pixel(c,key,Math.cos(a)*d,Math.sin(a)*d*.62-up*f,1+(i%2)*.4,fade(f));
  }
}
export function react(c,p,f,t,mode){
  const id=p.type,a=fade(f),s=Math.sin(Math.PI*f),n=mode==='quiet'?3:6;
  if(mode==='off'){pixel(c,'star',0,-12,1.8);return}
  switch(id){
    case 'radio':
      for(let i=0;i<3;i++){
        const k=Math.max(0,(f-i*.18)/.64);
        if(k<1)pixel(c,'note',10*Math.sin(i*3+k*5),-6-38*k,1.8,fade(k));
      }break;
    case 'vending':
      if(p.rot>=2){glow(c,0,0,15,'#ffdc68',a);ripple(c,8+12*f,a);break}
      glow(c,0,-40,21,'#ffdc68',a*.9);glow(c,0,0,12,'#fff1aa',a);
      pixel(c,'can',0,Math.min(6,20*f)-4,1.6,Math.min(1,a*3));break;
    case 'clock':
      for(const sign of [-1,1])for(let j=0;j<3;j++){
        const x=sign*(20+5*s);line(c,x,j*8-10,x+sign*7,j*12-16,'#ffdf73',2,a);
      }break;
    case 'plant':
      for(let i=0;i<3;i++)pixel(c,'leaf',-12+12*i+4*Math.sin(t*6+i)*a,0,1.45,a);
      pixel(c,'leaf',Math.sin(f*8)*10+15*f,37*f,2,a,f>.6);break;
    case 'armchair': case 'chair': case 'sofa':
      ripple(c,10+18*f,a);
      glow(c,0,-8*Math.abs(Math.sin(f*6)),23,'#fff3bb',a*.85,.49);
      if(id==='sofa')burst(c,f,'star',3,22,19);break;
    case 'lamp':case 'desk':
      glow(c,0,0,49,'#ffba45',.72*a);glow(c,0,0,18,'#fffaab',a);break;
    case 'locker':
      if(p.rot>=2){ripple(c,5+15*f,a);break}
      for(const sign of [-1,1])line(c,sign*(6+2*a),-4,sign*(6+2*a),5,'#ffef9f',3,a);
      pixel(c,'star',-6,-4,1.35,a);break;
    case 'bookshelf':
      if(p.rot>=2){burst(c,f,'star',3,16,9);break}
      for(let i=0;i<5;i++){
        const k=fade((f-.11*i)*2);
        if(k){glow(c,i*5-10,0,7,'#ffcf59',k,1.4);line(c,i*5-10,-4,i*5-10,4,'#fff3b2',2,k)}
      }break;
    case 'rug':ripple(c,8+47*f,a);ripple(c,31*f,a);break;
    case 'coffee':case 'cafe-counter':case 'cafe-bistro':steam(c,t,n,a);break;
    case 'cafe-trolley':steam(c,t,2,a);pixel(c,'heart',3*Math.sin(9*f),-32*f,1.6,a);break;
    case 'cafe-booth':burst(c,f,'heart',3,18,26);break;
    case 'cafe-bread':glow(c,0,0,38,'#ffb338',a);steam(c,t,2,a);break;
    case 'coast-chair':
      for(let i=0;i<3;i++){
        const x=65*f-40+i*6,y=i*6-6;
        line(c,x,y,x+19,y-3,'#eefeff',2,a);line(c,x+19,y-3,x+23,y-6,'#eefeff',2,a);
      }break;
    case 'coast-bed':
      for(let i=0;i<3;i++){const g=(f-.2*i)*1.65;pixel(c,'z',14*g,-30*g,1+g,fade(g))}break;
    case 'coast-rack':
      for(let i=0;i<n;i++)pixel(c,'flake',(i-2.5)*12*f,-(24+9*(i%3))*s+7*f,1.4,a);break;
    case 'coast-cooler':glow(c,0,-11*f,29,'#bcfaff',a,.68);burst(c,f,'flake',n,22,22);break;
    case 'coast-barrel':burst(c,f,'bubble',n,18,35);break;
    case 'astro-telescope':glow(c,0,0,25,'#bbf8ff',a);pixel(c,'star',0,0,2,a);break;
    case 'astro-orrery':
      c.save();c.globalAlpha*=a;c.beginPath();c.strokeStyle='#ffe396';c.ellipse(0,0,42,21,-.25,0,tau);c.stroke();
      c.rotate(-.25);pixel(c,'planet',42*Math.cos(tau*f),21*Math.sin(tau*f),1.4);c.restore();break;
    case 'astro-desk':{
      const pts=[[-22,-14],[-13,-24],[2,-16],[12,-31],[19,-18]];
      for(const [i,[x,y]] of pts.entries()){
        if(i)line(c,...pts[i-1],x,y,'#ffdd87',1.4,a);
        pixel(c,'star',x,y,1,a);
      }break;
    }
    case 'astro-sofa':pixel(c,'moon',7*Math.sin(4*f),-29*f,2.5,a);break;
    case 'astro-projector':
      glow(c,0,0,25,'#9bc8ff',a);
      for(let i=0;i<n*2;i++){
        const r=(42+11*(i%5))*(1-(1-f)**2);
        pixel(c,'star',Math.sin(i*2.4+f)*r,Math.cos(i*2.4+f)*r*.66-35*f,i%2?1:1.4,a*(.4+.55*wave(f+i)));
      }break;
    case 'astro-beanbag':burst(c,f,'star',n,31,15);break;
    case 'cafe-cake':case 'coast-shelf':glow(c,0,0,18,'#fff7be',a);burst(c,f,'star',3,16,9);break;
    default:
      if(id.startsWith('season-')){burst(c,f,'petal',n,25,-6);burst(c,f,'star',3,19,16)}
      else {glow(c,0,0,19,'#fff6b8',a);burst(c,f,'star',3,21,10)}
  }
}
