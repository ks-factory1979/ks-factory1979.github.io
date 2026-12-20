(function (app) {
  "use strict";
  const limit = 9;
  const items = [
    ["time_seal","時封じの札",50,"ふだの 動きを 3秒 とめる","2回つづけて まちがえ、正かいの札があるときに1回。札とばくだんは止まり、時間は進むよ。斬ることはできるよ。覚醒中はお休み。巻物がある間は待つよ。"],
    ["substitution","身代わりの護符",60,"10コンボから ミスを1回 カバー","10コンボ以上のとき、まちがえてもコンボを保ち、つぎの一手まで3.2秒。まちがいの記録は残るよ。ばくだんと時間切れには使えないよ。"],
    ["bomb_seal","爆封じの護符",60,"ばくだんの ミスを 1回 ふせぐ","ばくだんを斬っても、時間とコンボを守るよ。小判に変えたり、まわりの札をまとめて斬ったりはしないよ。"],
    ["true_sight","見破りの札",80,"正かいの ふだが 光るよ","同じお題で2回つづけてまちがえると、そのお題の終わりまで、新しい正かいの札も光るよ。1個で最大3題。光っている間は「発見」までだよ。"],
    ["awakening","覚醒の勾玉",120,"大覚醒が 12秒つづく！ 札の量は1.5倍","自分で巻物を斬って覚醒したときに1回。得点の倍率はいつもどおり。巻物をのがしても、勾玉はへらないよ。"]
  ].map(([id,name,price,brief,detail]) => Object.freeze({
    id,name,price,brief,detail,limit,image:"./assets/shop/items/item_"+id+".png"
  }));
  app.ItemCatalog = Object.freeze({ items:Object.freeze(items), get:id=>items.find(i=>i.id===id),
    empty:()=>Object.fromEntries(items.map(i=>[i.id,0])) });
})(MapSymbolNinja);
