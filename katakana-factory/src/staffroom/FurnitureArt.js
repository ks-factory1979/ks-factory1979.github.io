// Original tiny pixel sprites, expressed as colored rectangles on a 16×16
// canvas. The same art is drawn by Phaser in the room and rendered in the
// accessible HTML shop's SVG thumbnails without external asset requests.
const c={ink:'#3c3040',shadow:'#715044',wood:'#a96938',gold:'#e5b66a',cream:'#f6e9bc',green:'#4f8d69',leaf:'#81c581',darkleaf:'#35694e',teal:'#50a8a8',lightteal:'#a5dfd9',red:'#aa534c',pink:'#ee9974',blue:'#5b7399',pale:'#cad6df',white:'#fff5d8',grey:'#737c85'};
const block=(x,y,w,h,color)=>[x,y,w,h,c[color]??color];
const a=(...rects)=>Object.freeze(rects.map(Object.freeze));
const B=block;
const sprites=Object.freeze({
 chair:a(B(3,1,10,2,'ink'),B(2,3,12,5,'ink'),B(3,3,10,4,'wood'),B(4,3,8,1,'gold'),B(4,8,2,6,'ink'),B(10,8,2,6,'ink'),B(2,8,12,2,'ink'),B(3,8,10,1,'gold'),B(3,10,2,4,'wood'),B(11,10,2,4,'wood'),B(3,14,2,1,'ink'),B(11,14,2,1,'ink')),
 desk:a(B(1,4,14,6,'ink'),B(2,4,12,4,'wood'),B(2,4,12,1,'gold'),B(1,8,14,2,'ink'),B(2,8,12,1,'shadow'),B(2,10,2,5,'ink'),B(12,10,2,5,'ink'),B(3,11,1,3,'wood'),B(12,11,1,3,'wood'),B(8,10,4,3,'wood'),B(8,10,4,1,'gold'),B(9,11,2,1,'ink'),B(2,2,4,1,'ink'),B(2,3,5,1,'cream'),B(11,2,2,2,'teal')),
 plant:a(B(6,1,2,9,'darkleaf'),B(3,1,3,2,'darkleaf'),B(2,3,4,3,'green'),B(3,3,2,2,'leaf'),B(8,0,4,2,'green'),B(8,2,6,3,'darkleaf'),B(9,2,3,2,'leaf'),B(7,5,6,3,'green'),B(5,5,2,4,'leaf'),B(4,9,8,2,'ink'),B(5,11,6,4,'ink'),B(5,12,5,2,'red'),B(5,9,6,1,'pink'),B(6,11,4,1,'gold')),
 clock:a(B(5,1,6,1,'ink'),B(3,2,10,2,'ink'),B(1,4,14,8,'ink'),B(3,12,10,2,'ink'),B(5,14,6,1,'ink'),B(5,2,6,1,'gold'),B(3,4,10,8,'cream'),B(5,3,6,10,'cream'),B(7,4,2,1,'ink'),B(7,11,2,1,'ink'),B(4,7,1,2,'shadow'),B(11,7,1,2,'shadow'),B(7,6,1,3,'ink'),B(8,8,3,1,'red'),B(7,8,2,2,'ink')),
 poster:a(B(2,1,12,14,'ink'),B(3,2,10,12,'wood'),B(4,3,8,10,'cream'),B(4,3,8,2,'pale'),B(5,6,6,4,'teal'),B(5,5,2,1,'teal'),B(9,4,1,2,'gold'),B(6,7,2,2,'cream'),B(6,11,4,1,'red'),B(5,12,6,1,'gold')),
 locker:a(B(2,0,12,15,'ink'),B(3,1,10,13,'blue'),B(3,1,10,1,'pale'),B(8,2,1,10,'ink'),B(4,12,8,1,'pale'),B(4,3,3,1,'pale'),B(4,5,3,1,'pale'),B(9,3,3,1,'pale'),B(9,5,3,1,'pale'),B(6,8,1,2,'ink'),B(10,8,1,2,'ink'),B(4,14,2,1,'ink'),B(10,14,2,1,'ink')),
 vending:a(B(1,0,14,15,'ink'),B(2,1,12,13,'red'),B(2,1,12,1,'pink'),B(3,2,8,8,'ink'),B(4,3,6,6,'pale'),B(4,3,2,2,'teal'),B(7,3,2,2,'gold'),B(4,6,2,2,'red'),B(7,6,2,2,'green'),B(3,11,7,2,'ink'),B(4,11,5,1,'grey'),B(12,4,1,2,'cream'),B(12,7,1,1,'ink'),B(3,14,2,1,'ink'),B(11,14,2,1,'ink')),
 sofa:a(B(3,2,10,8,'ink'),B(4,3,8,7,'teal'),B(4,3,8,1,'lightteal'),B(7,4,1,4,'blue'),B(1,6,3,6,'ink'),B(12,6,3,6,'ink'),B(2,7,2,4,'teal'),B(12,7,2,4,'teal'),B(2,10,12,3,'ink'),B(3,9,10,3,'teal'),B(3,9,10,1,'lightteal'),B(3,13,2,2,'shadow'),B(11,13,2,2,'shadow'))
});
export function drawFurniture(g,id,cx,cy,scale){
  const blocks=sprites[id];if(!blocks)return;
  const s=scale,x=Math.round(cx-8*s),y=Math.round(cy-8*s);
  for(const [rx,ry,rw,rh,color] of blocks)g.fillStyle(parseInt(color.slice(1),16),1).fillRect(x+rx*s,y+ry*s,rw*s,rh*s);
}
export function furnitureIcon(id){
  const blocks=sprites[id]??[];
  const svg='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" shape-rendering="crispEdges">'+blocks.map(([x,y,w,h,color])=>'<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" fill="'+color+'"/>').join('')+'</svg>';
  return 'data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg);
}
