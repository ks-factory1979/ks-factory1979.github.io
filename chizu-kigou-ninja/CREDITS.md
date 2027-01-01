# 地図記号忍者 — 素材と出典

v0.5.0 の爆発音と巻物の音は、[音源の出典](AUDIO_CREDITS.md) に記載した C を採用しています。

## 覚醒の巻物

本作用にOpenAIの画像生成で制作した透過PNG。藍地に金の波模様、朱の組紐と封印札を付けた筒状の巻物。紙面を広げず、中央の白い札に「覚醒」と朱印を置いた。ゲーム用の352×144pxに整えた画像を [awakeningScroll.js](js/game/data/awakeningScroll.js) に内蔵し、飛翔と遊び方で共用する。開発版では同じ画像を assets/awakening_scroll.png としても保存する。光点はゲーム側で起動時に描画し、公式サンプルの画像は同梱しない。

## 爆煙

2026-12-14、OpenAIの画像生成機能で独自制作。透過素材を3分割し、192px角のWebPに縮小。煙の塊、横広がり、拡散の3枚を [bombFX.js](js/game/data/bombFX.js) に内蔵。開発版でのファイル名は assets/bomb/smoke_puff_01.webp ～ 03.webp。炎や火花は独自の図形描画。

## からくり爆弾

2026-12-14、OpenAIの画像生成機能で本作向けに新規制作。透過WebP（210×210）を `js/game/data/bombSprite.js` に内蔵し、案内と飛翔で共用。火花と煙の演出はPhaserの図形描画。

## 地図記号と説明

出典：国土地理院「地図記号一覧」および各記号の解説。[60種類の個別出典](MAP_SYMBOL_SOURCES.md)。
国土地理院の情報をもとに、本ゲームで図形の抽出・再描画・表示サイズや色の調整、子ども向け本文の要約・編集を行いました。国土地理院の公認・推薦を示すものではありません。
[記号利用のFAQ A3.9](https://www.gsi.go.jp/kohokocho/FAQ3.html)、[コンテンツ利用規約](https://www.gsi.go.jp/kikakuchousei/kikakuchousei40182.html)を参照しています。公式ページの写真・地図画像は転載していません。

## 画像・音楽・効果音

背景・UI・ロゴ・刀・小判等の画像はChatGPT、BGM6曲はGeminiアプリの「音楽を作成」、通常・強コンボ・一閃の斬撃音3種はAdobe Fireflyによる生成素材を編集して使用しています。
属性音はrubberduck、faxcorp、artisticdude、SketchMan3のCC0音源を加工しています。[音源の出典](AUDIO_CREDITS.md)。クリック等の音はWeb Audioで合成しています。
各素材の条件は個別です。本作品の画像・音源全体をCC0として配布するものではありません。

## ゲームエンジンと演出

Phaser 4.2.1と、炎・雷・氷の参考コードを使用・参照しています。[著作者表記と許諾本文](THIRD_PARTY_NOTICES.md)に各出典とMIT・ISC・BSD等の本文を保持しています。参考サイトの画像・動画は同梱していません。
本編は端末のシステムフォントを指定しています。

## Phase3-C 隠れ家
Phase3-Bの支給デザイン、夜景とボタンのWebP、線画アイコン、書体を使用。ぽん吉と小判は本編、部屋と家具は各室の既存素材です。隠れ家では Noto Sans JP と Yuji Syuku の支給サブセットを使い、未収録文字は端末の書体で補います。両書体の SIL Open Font License 1.1 と著作権表示は [Noto Sans JP](hideout/ui/noto-sans-jp-LICENSE.txt)、[Yuji Syuku](hideout/ui/yuji-syuku-LICENSE.txt) に収録しています。
