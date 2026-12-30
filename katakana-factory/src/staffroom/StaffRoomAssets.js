// Original art generated from the owner's approved concept. All relative
// paths are local, with manually verified subject order and alpha cutouts.
export const ART_ROOT='assets/staffroom/';
export const FLOOR_ART=Object.freeze({
 chair:{width:1.22,aspect:.67},desk:{width:2.15,aspect:1.03},sofa:{width:2.58,aspect:1.36},
 armchair:{width:1.67,aspect:.94},locker:{width:1.35,aspect:.62},vending:{width:1.22,aspect:.55},
 plant:{width:1.19,aspect:.62},bookshelf:{width:1.67,aspect:.78},
 coffee:{width:2.13,aspect:1.16},lamp:{width:.82,aspect:.60},rug:{width:3.48,aspect:2.12},
 radio:{width:1.55,aspect:.96}
});
export const WALL_ART=Object.freeze({clock:{width:.50,height:.51},poster:{width:.79,height:.54},notice:{width:.84,height:.55}});
export const ALL_ROOM_ART=Object.freeze([...Object.keys(FLOOR_ART).flatMap(id=>[id+'-0',id+'-2']),...Object.keys(WALL_ART),'window','pendant','pipe','wall-panel']);
export function artPath(id){return ART_ROOT+id+'.png';}
export function iconPath(id){return artPath(id in WALL_ART?id:id+'-0');}
export function facing(id,turn=0){
 const t=((Number(turn)||0)%4+4)%4;
 return {key:id+(t<2?'-0':'-2'),mirror:t%2===1};
}
export function furnitureBounds(id,half){
 const a=FLOOR_ART[id];
 return a?{w:half*a.width,h:half*a.width/a.aspect}:null;
}
