(function (app) {
  "use strict";
  const limit = 9;
  const items = [
    ["time_seal","時封じの札",50,"ふだの 動きを 3秒 とめる","2回つづけて まちがえたとき、\n正かいの ふだが 出ていると、\nふだと ばくだんが 3秒 止まるよ。\n時間は へるから、今のうちに きろう！\nまきものが 出ている間は まつよ。"],
    ["substitution","身代わりの護符",60,"10コンボから ミスを1回 カバー","10コンボ以上で ちがう ふだを きっても、\n1回だけ コンボが つづくよ。\n3.2秒いないに 正かいの ふだを きろう！\nばくだんや 時間切れは ふせげないよ。"],
    ["bomb_seal","爆封じの護符",60,"ばくだんの ミスを 1回 ふせぐ","ばくだんを きっても、1回だけ\nのこり時間が へらないよ。\nコンボも そのまま つづくよ。"],
    ["true_sight","見破りの札",80,"正かいの ふだが 光るよ","同じ おだいで 2回つづけて まちがえると、\n正かいの ふだが 金色に 光るよ。\nおだいが かわるまで、新しく 出てくる\n正かいの ふだも 光るよ。\nこの ふだ 1まいで 3問まで 使えるよ。"],
    ["awakening","覚醒の勾玉",120,"大覚醒が 12秒つづく！ 札の量は1.5倍","光る まきものを きると、12秒間、\nどの ふだを きっても 点が 入るよ！\nふだは いつもの 1.5倍くらい 出るよ。\nまきものを のがしても、まが玉は へらないよ。"]
  ].map(([id,name,price,brief,detail]) => Object.freeze({
    id,name,price,brief,detail,limit,image:"./assets/shop/items/item_"+id+".png"
  }));
  app.ItemCatalog = Object.freeze({ items:Object.freeze(items), get:id=>items.find(i=>i.id===id),
    empty:()=>Object.fromEntries(items.map(i=>[i.id,0])) });
})(MapSymbolNinja);
