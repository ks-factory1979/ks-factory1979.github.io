# 地図記号忍者 — 音源の出典

## 覚醒の巻物

v0.5.0 では出現・斬撃・収束・解放の4音と爆発音に C を採用。以下の表には開発版での比較に使う A・B も記載しています。

2026-12-15にFreesoundの各配布ページで [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) の表示を確認。無料で加工・ゲームへの組み込み・公開・再配布が可能。作者名は記録のため記載。配布ページで公開された試聴用MP3を使用し、ログインが必要な原音は使用していない。

| 作品・配布ページ | 作者 | 使用ファイル | 加工と使用先 |
|---|---|---|---|
| [Japan Kashiwa Shrine Hitting a Small Gong](https://freesound.org/people/RutgerMuller/sounds/364847/) | RutgerMuller | 364847_179538-hq.mp3 | 約14.208秒の鉦を抽出し音程を調整。ABC出現、AC斬撃・解放 |
| [Singing Bowl – Soft Stick Meditative Hit](https://freesound.org/people/Rimych/sounds/616335/) | Rimych | 616335_11045601-hq.mp3 | 冒頭の共鳴を短縮、倍音を重ねる。ABC出現・解放 |
| [Slash](https://freesound.org/people/qubodup/sounds/442903/) | qubodup | 442903_71257-hq.mp3 | 冒頭を詰め、風切りの速度と高域を調整。ABC斬撃 |
| [Magic Chargeup.wav](https://freesound.org/people/cribbler/sounds/381860/) | cribbler | 381860_3728489-hq.mp3 | 3.15秒付近から吸引音を抽出。AC収束 |
| [Magic Spell](https://freesound.org/people/qubodup/sounds/442774/) | qubodup | 442774_71257-hq.mp3 | 低域整理、短い逆再生をBC収束、順再生をABC解放に使用 |
| [Deep Cinematic Impact 1](https://freesound.org/people/zazz.sound.design/sounds/754420/) | zazz.sound.design | 754420_726853-hq.mp3 | 冒頭の衝撃を短縮し中低域を残す。B出現・斬撃、BC解放 |
| [Magic Spell Impact and Trail Off](https://freesound.org/people/CVLTIV8R/sounds/817275/) | CVLTIV8R | 817275_2520418-hq.mp3 | 2.196秒付近を抽出し、低域を削って余韻を短縮。C解放 |

各素材をモノラル化し、帯域制限、音量調整、短い反射音、フェード処理を行った。[awakeningAudio.js](js/game/data/awakeningAudio.js) に収録した C の4音は Cappear、Ccut、Ccharge、Crelease（24kHz、16bit PCM）。開発版では A・B を含む12音と、従来の合成音 O を比較できる。

## 覚醒の巻物の合成音 O（Phase 1-C）

本作用のWeb Audio合成音。既存の斬撃音と手元のKenney Sci-Fi Sounds候補を確認し、巻物の澄んだ響きには既存の音生成処理を再利用した。[AudioManager.js](js/core/AudioManager.js) の scrollAppear は上昇する鈴の3音、scrollCut は帯域を絞ったノイズと金属音、scrollAwaken は上昇音と約105ms後に重なる和音。生成済みノイズと既存の効果音バスを使う。外部音源・元録音・配布元URL・第三者ライセンスの追加はない。爆発音Cの出典は下記のとおり。

## からくり爆弾 B・C（Phase 1-B.1）

[Kenney / Sci-Fi Sounds 1.0](https://kenney.nl/assets/sci-fi-sounds)、[CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/)。[同梱の原文](assets/bomb/Kenney-License.txt)。2026-12-14に配布ZIPとライセンスを確認。

- C は Audio/explosionCrunch_002.ogg を少し低くし、Audio/lowFrequency_explosion_000.ogg と遅くした explosionCrunch_000 の余韻を重ねた（760ms）。
- 比較用の B は Audio/explosionCrunch_000.ogg を速めて高域の立ち上がりを強調し、同じ低音素材と短く合成（430ms）。
- トリミング、飽和処理、フェード、ピーク調整。32kHz・16bitモノラル。実行時は [bombFX.js](js/game/data/bombFX.js) の内蔵音源を事前デコード。失敗時はAを使用。開発版には assets/bomb/bomb_B.wav、bomb_C.wav も収録。

## からくり爆弾の効果音 A（Phase 1-B）

本作用のWeb Audio合成音。AudioManagerで約0.27秒の低い正弦波とフィルター処理したノイズを重ねる。外部音源の追加なし。

## 属性効果音

| 属性 | 作品・作者 | 配布ページ |
|---|---|---|
| 炎 | 80 CC0 RPG SFX / rubberduck | [配布元](https://opengameart.org/content/80-cc0-rpg-sfx) |
| 雷 | Electricity Game Sound Pack / faxcorp | [配布元](https://opengameart.org/content/electricity-game-sound-pack) |
| 氷 | 75 CC0 breaking / falling / hit sfx / rubberduck | [配布元](https://opengameart.org/content/75-cc0-breaking-falling-hit-sfx) |
| 風の刃 | Swishes Sound Pack / artisticdude | [配布元](https://opengameart.org/content/swishes-sound-pack) |
| 風の空気感 | wind whoosh loop / SketchMan3 | [配布元](https://opengameart.org/content/wind-whoosh-loop) |

CC0音源を切り出し、レイヤー合成・帯域と音量の調整・フェード等を加え、36クリップにしています。[CC0本文](assets/audio/attributes/licenses/CC0-1.0.txt)。Kenney Impact Soundsは使用していません。

## 生成音源

斬撃音3種はAdobe Fireflyによる生成素材を編集したものです。これらへCC0を適用するものではありません。
BGMはGeminiアプリの「音楽を作成」による次の6曲を、使用区間・音量・フェード・ループを調整して採用しています。

| 場面 | 曲名 |
|---|---|
| タイトル・修行選択 | Beyond the Paper Gates |
| 通常修行 | Master the Bamboo Path |
| ZONE | Shadows at Full Velocity |
| 刀ショップ | The Night Merchant |
| 忍術帖 | Moonlit Ink |
| リザルト | Bamboo Blade Sprint |

ゲーム全体の[素材と出典](CREDITS.md)、[第三者コードの許諾本文](THIRD_PARTY_NOTICES.md)もご覧ください。

## 忍具の効果音（v0.6.0）

Kenney / Kenney Vleugels が [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) で配布する18音を切り出し、速度・帯域・音量を調整して合成しました。覚醒の勾玉では既存の巻物の斬撃・解放音も使います。

- [Impact Sounds](https://kenney.nl/assets/impact-sounds) （[利用条件](LICENSES/kenney-impact-sounds.txt)）　impactBell_heavy_000、impactBell_heavy_002、impactGlass_medium_000、impactGlass_light_000、impactGlass_heavy_002、impactMetal_light_000、impactWood_medium_000、impactWood_light_002、impactPlank_medium_000、impactPunch_heavy_002、impactSoft_heavy_000、footstep_snow_000
- [Rpg Audio](https://kenney.nl/assets/rpg-audio) （[利用条件](LICENSES/kenney-rpg-audio.txt)）　metalLatch、bookFlip1、cloth2、knifeSlice
- [Digital Audio](https://kenney.nl/assets/digital-audio) （[利用条件](LICENSES/kenney-digital-audio.txt)）　highUp、phaseJump2

## 隠れ家 BGM（v0.7.0）
- 「Hearth in the Shadows」: Factory K's、ACE Music（ACE-Step）で制作し提供・採用されたオリジナル音源。隠れ家用に138.36秒のループへ編集。出典は川本先生の提供素材。既存修行BGMは変更していない。
