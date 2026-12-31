const deepFreeze=o=>{if(o&&typeof o==="object"){Object.values(o).forEach(deepFreeze);Object.freeze(o)}return o};
export const THEMES=deepFreeze({
  "cafe": {
    "name": "木漏れ日のカフェ",
    "unlockAt": 2500,
    "blocked": [],
    "items": {
      "cafe-counter": {
        "name": "カフェカウンター",
        "price": 2400,
        "w": 2,
        "h": 3
      },
      "cafe-cake": {
        "name": "ケーキケース",
        "price": 1100,
        "w": 1,
        "h": 1
      },
      "cafe-booth": {
        "name": "喫茶ブース",
        "price": 1600,
        "w": 2,
        "h": 2
      },
      "cafe-bistro": {
        "name": "ビストロセット",
        "price": 900,
        "w": 2,
        "h": 2
      },
      "cafe-bread": {
        "name": "パン棚",
        "price": 1000,
        "w": 1,
        "h": 2
      },
      "cafe-trolley": {
        "name": "ティーワゴン",
        "price": 700,
        "w": 1,
        "h": 2
      }
    }
  },
  "coast": {
    "name": "海辺の休憩室",
    "unlockAt": 7500,
    "blocked": [
      [
        0,
        2
      ],
      [
        0,
        3
      ],
      [
        0,
        4
      ],
      [
        0,
        5
      ],
      [
        0,
        6
      ],
      [
        1,
        3
      ],
      [
        1,
        4
      ]
    ],
    "items": {
      "coast-chair": {
        "name": "デッキチェア",
        "price": 1100,
        "w": 2,
        "h": 1
      },
      "coast-bed": {
        "name": "デッキベッド",
        "price": 1800,
        "w": 2,
        "h": 1
      },
      "coast-shelf": {
        "name": "船型飾り棚",
        "price": 2200,
        "w": 1,
        "h": 2
      },
      "coast-rack": {
        "name": "サーフボードラック",
        "price": 2600,
        "w": 1,
        "h": 2
      },
      "coast-cooler": {
        "name": "クーラーボックス",
        "price": 650,
        "w": 1,
        "h": 1
      },
      "coast-barrel": {
        "name": "樽型テーブル",
        "price": 850,
        "w": 1,
        "h": 1
      }
    }
  },
  "astro": {
    "name": "星空の天文ラウンジ",
    "unlockAt": 15000,
    "blocked": [],
    "items": {
      "astro-telescope": {
        "name": "望遠鏡観測台",
        "price": 4800,
        "w": 2,
        "h": 2
      },
      "astro-orrery": {
        "name": "惑星模型",
        "price": 1800,
        "w": 1,
        "h": 1
      },
      "astro-desk": {
        "name": "天体図机",
        "price": 2400,
        "w": 2,
        "h": 1
      },
      "astro-sofa": {
        "name": "月形シート",
        "price": 3200,
        "w": 3,
        "h": 2
      },
      "astro-beanbag": {
        "name": "星のビーズクッション",
        "price": 900,
        "w": 1,
        "h": 1
      },
      "astro-projector": {
        "name": "星空プロジェクター",
        "price": 1500,
        "w": 1,
        "h": 1
      }
    }
  }
});

// Geometry validation for persistent state: footprint matches the production
// room model and does not require loading its images or renderer in a game run.
export function emptyThemes(){return Object.fromEntries(Object.keys(THEMES).map(id=>[id,{inventory:{},placements:[]}]))}
const fail=(room,message)=>({ok:false,room,message}),ok=(room,message,extra={})=>({ok:true,room,message,...extra});
export function lifetimeEarned(room){return Number.isSafeInteger(room?.lifetimeEarned)&&room.lifetimeEarned>=0?room.lifetimeEarned:0}
export function unlockedTheme(state,id){return Boolean(THEMES[id]&&lifetimeEarned(state)>=THEMES[id].unlockAt)}
export function unlockedSince(before,after){return Object.keys(THEMES).filter(id=>!unlockedTheme(before,id)&&unlockedTheme(after,id))}
export function validThemeLayout(id,layout){
 const theme=THEMES[id];if(!theme||!Array.isArray(layout)||layout.length>64)return false;
 const occupied=new Set(theme.blocked.map(([u,v])=>u+','+v)),keys=new Set();
 for(const p of layout){
  const item=Object.hasOwn(theme.items,p?.type)?theme.items[p.type]:null;
  if(!item||typeof p.key!=='string'||!p.key||p.key.length>100||keys.has(p.key)||!Number.isInteger(p.rot)||p.rot<0||p.rot>3||!Number.isInteger(p.u)||!Number.isInteger(p.v))return false;
  const [w,h]=p.rot%2?[item.h,item.w]:[item.w,item.h];
  if(p.u<0||p.v<0||p.u+w>8||p.v+h>8)return false;
  for(let u=p.u;u<p.u+w;u++)for(let v=p.v;v<p.v+h;v++){const k=u+','+v;if(occupied.has(k))return false;occupied.add(k)}
  keys.add(p.key);
 }
 return true;
}
export function normalizeThemes(value){
 if(!value||typeof value!=='object'||Array.isArray(value)||Object.keys(value).some(k=>!Object.hasOwn(THEMES,k)))throw Error('新しい部屋の保存形式がちがいます。');
 const out=emptyThemes();
 for(const [id,theme] of Object.entries(THEMES)){
  const data=value[id];if(!data)continue;
  if(!data.inventory||typeof data.inventory!=='object'||Array.isArray(data.inventory)||Object.entries(data.inventory).some(([k,n])=>!Object.hasOwn(theme.items,k)||!Number.isSafeInteger(n)||n<0)||!validThemeLayout(id,data.placements))throw Error('新しい部屋の保存形式がちがいます。');
  for(const type of Object.keys(theme.items))if(data.placements.filter(p=>p.type===type).length>(data.inventory[type]??0))throw Error('家具の所持数がちがいます。');
  out[id]={inventory:{...data.inventory},placements:data.placements.map(({key,type,u,v,rot})=>({key,type,u,v,rot}))};
 }
 return out;
}
export function themeAvailable(state,room,type){const d=state.themeRooms?.[room];return d?(d.inventory[type]??0)-d.placements.filter(p=>p.type===type).length:0}
function withTheme(state,id,data){return {...state,themeRooms:{...state.themeRooms,[id]:data}}}
function themeGuard(state,id){return unlockedTheme(state,id)&&state.themeRooms?.[id]}
export function placeThemeFurniture(state,id,p,{existing=false}={}){
 const d=themeGuard(state,id),item=THEMES[id]?.items?.[p?.type];
 if(!d||!item)return fail(state,'まだ この部屋は ひらいていないよ。');
 const old=d.placements.find(x=>x.key===p.key);
 if(existing?(!old||old.type!==p.type):!!old)return fail(state,'家具が変わったよ。もう一度えらんでね。');
 const next=d.placements.filter(x=>x.key!==p.key).concat(p);
 if(!validThemeLayout(id,next))return fail(state,'壁やほかの家具と重ならない場所を選んでね。');
 const isNew=!existing&&themeAvailable(state,id,p.type)<=0;
 if(isNew&&state.wallet<item.price)return fail(state,'あと '+(item.price-state.wallet)+'円 ひつようだよ。');
 const inventory=isNew?{...d.inventory,[p.type]:(d.inventory[p.type]??0)+1}:d.inventory;
 return ok(withTheme({...state,wallet:state.wallet-(isNew?item.price:0)},id,{inventory,placements:next}),item.name+(isNew?'を かって 置いたよ！':existing?'を うごかしたよ！':'を 置いたよ！'),{spent:isNew?item.price:0});
}
export function removeThemeFurniture(state,id,key){
 const d=themeGuard(state,id);if(!d)return fail(state,'この部屋は まだ ひらいていないよ。');
 if(!d.placements.some(p=>p.key===key))return fail(state,'家具をえらびなおしてね。');
 return ok(withTheme(state,id,{...d,placements:d.placements.filter(p=>p.key!==key)}),'しまったよ。また無料で置けるよ！');
}
export function clearThemeLayout(state,id){
 const d=themeGuard(state,id);if(!d)return fail(state,'まだ この部屋は ひらいていないよ。');
 return ok(withTheme(state,id,{...d,placements:[]}),'家具を全部しまったよ。');
}
export function restoreThemeLayout(state,id,expected,previous){
 const d=themeGuard(state,id);if(!d||JSON.stringify(d.placements)!==JSON.stringify(expected)||!validThemeLayout(id,previous))return fail(state,'部屋が変わったので、もどせないよ。');
 for(const t of Object.keys(THEMES[id].items))if(previous.filter(p=>p.type===t).length>(d.inventory[t]??0))return fail(state,'家具の数が変わったので、もどせないよ。');
 return ok(withTheme(state,id,{...d,placements:previous}),'ひとつ前の配置に戻したよ。買った家具は収納にあるよ。');
}
