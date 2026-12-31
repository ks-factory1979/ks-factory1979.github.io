// Build the stone frame from a rigid 3-D square projected onto the actual
// tatami plane. Never apply piecewise shearing to a complete isometric hearth.
import {physicalFootprint} from './model.mjs?v=050';
export function iroriGeometry(p){
 const footprint=physicalFootprint(p), bottom=footprint.corners,
       height=footprint.width*.087,
       top=bottom.map(([x,y])=>[x,y-height]),
       [cx,cy]=footprint.center;
 const kettleFoot=[cx,cy-height*.67],kettleWidth=footprint.width*.255;
 const tiles=top.map((_,i)=>top[(i+p.rot)%4]);
 const sideLeft=[top[3],top[2],bottom[2],bottom[3]],
       sideRight=[top[1],top[2],bottom[2],bottom[1]];
 return {bottom,top,tiles,sideLeft,sideRight,height,kettleWidth,kettleFoot,footprint}
}
function path(ctx,pts){ctx.beginPath();ctx.moveTo(...pts[0]);for(const p of pts.slice(1))ctx.lineTo(...p);ctx.closePath()}
function fill(ctx,pts,color){path(ctx,pts);ctx.fillStyle=color;ctx.fill()}
function imageTri(ctx,img,tri,src){
 // Map the normalized source triangle to an arbitrary destination triangle.
 const [[u0,v0],[u1,v1],[u2,v2]]=src,[[x0,y0],[x1,y1],[x2,y2]]=tri;
 const du1=u1-u0,dv1=v1-v0,du2=u2-u0,dv2=v2-v0,
 det=du1*dv2-du2*dv1,
 a=((x1-x0)*dv2-(x2-x0)*dv1)/det,
 c=(du1*(x2-x0)-du2*(x1-x0))/det,
 b=((y1-y0)*dv2-(y2-y0)*dv1)/det,
 d=(du1*(y2-y0)-du2*(y1-y0))/det;
 ctx.save();path(ctx,tri);ctx.clip();
 ctx.transform(a,b,c,d,x0-a*u0-c*v0,y0-b*u0-d*v0);
 ctx.drawImage(img,0,0,1,1);ctx.restore();
}
export function mappedQuad(ctx,img,q,baseColor){
 // An opaque underlying face hides the subpixel triangle seam. Each corner
 // snaps to the same geometric vertices, not to an AI-drawn trapezoid.
 fill(ctx,q,baseColor);
 imageTri(ctx,img,[q[0],q[1],q[2]],[[0,0],[1,0],[1,1]]);
 imageTri(ctx,img,[q[0],q[2],q[3]],[[0,0],[1,1],[0,1]]);
}
export function drawIrori(ctx,g,topTexture,sideTexture,kettleTexture){
 const {top,tiles,sideLeft,sideRight,kettleFoot,kettleWidth,height}=g;
 // Visible vertical sides. Their bottoms exactly meet the tatami footprint.
 mappedQuad(ctx,sideTexture,sideLeft,'#5b3930');
 mappedQuad(ctx,sideTexture,sideRight,'#664337');
 fill(ctx,sideRight,'rgba(50,28,13,.16)');
 // Direction rotates only the stone pattern. Geometry remains unchanged.
 mappedQuad(ctx,topTexture,tiles,'#79523b');
 // Subtle corner lines build volume while matching the rest of the art.
 ctx.strokeStyle='rgba(52,28,19,.68)';ctx.lineWidth=.55;path(ctx,top);ctx.stroke();
 const Kheight=kettleWidth*kettleTexture.height/kettleTexture.width;
 const x=kettleFoot[0],y=kettleFoot[1];
 ctx.beginPath();ctx.ellipse(x,y-1,kettleWidth*.35,3,0,0,Math.PI*2);ctx.fillStyle='rgba(18,12,8,.30)';ctx.fill();
 ctx.drawImage(kettleTexture,x-kettleWidth/2,y-Kheight,kettleWidth,Kheight);
}
export function iroriBounds(g,kettleTexture){
 const kh=g.kettleWidth*kettleTexture.height/kettleTexture.width,
 [kx,ky]=g.kettleFoot,all=g.bottom.concat(g.top,[[kx-g.kettleWidth/2,ky-kh],[kx+g.kettleWidth/2,ky]]);
 const xs=all.map(p=>p[0]),ys=all.map(p=>p[1]),pad=2;
 const x=Math.min(...xs)-pad,y=Math.min(...ys)-pad,
 w=Math.max(...xs)-x+pad,h=Math.max(...ys)-y+pad;
 return {x,y,w,h}
}
