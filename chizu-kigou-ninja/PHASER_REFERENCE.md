# Phaser 4.2.1 開発メモ

## Phase 1-D

既存のZoneSpawnSystemで発射予定を作成後、ZoneFlightで方向・高さ・対象の組を決める。上昇距離dと頂点までの時間tから初速−2d/tと重力2d/t²を算出。SpawnSystemでA・Bの対象札だけ重力の半ステップ分を加算し、同じ座標を描画と斬撃判定に使用。開発時のみPhaserのGraphicsとTextを使い回して表示する。外部サンプル・新規物理ライブラリ・素材の追加なし。

同梱版は [4.2.1 API](https://docs.phaser.io/api-documentation/4.2.1/api-documentation) が基準。実行時に外部サイトを参照しない。Phase 1-A は既存の入力・回転矩形判定・Graphics 描画を再利用した。

| 公式参考例（4.1.0） | 参照目的と注意点 |
| --- | --- |
| [Pointer Move](https://www.phaser.io/oss/examples/v4.1.0/input/pointer/view/draw-sprites) | 連続移動入力。接触中の指のIDとキャンセルを追う。 |
| [Line to Circle](https://www.phaser.io/oss/examples/v4.1.0/geom/intersects/view/line-to-circle) | 線分交差の参考。札の回転矩形判定を円に置き換えない。 |
| [Draw Rope Gradient](https://www.phaser.io/oss/examples/v4.1.0/game%20objects/rope/view/draw-rope-gradient) | 軌跡表現の候補。既存の描画上限と低負荷設定を優先する。 |

Phase 1-B は同梱4.2.1の実行環境で Image、Graphics、Circle、Rectangle、Tween、Camera.shake を確認。円と線分の交差区間を既存の通過順判定に渡す。爆発は火花12個・煙6個まで、軽量時は4個・2個まで。短いTween完了時に破棄し、シーン停止時はPhaserのシーン管理に従う。常設エミッターや全画面フラッシュは使わない。

## Phase 1-C

[Phaser Examples](https://github.com/phaserjs/examples#license) の公開JavaScriptを確認。以下の設定を [AwakeningEffects.js](js/game/AwakeningEffects.js) に反映した。

| 公式サンプル | 再利用したコード・設定 | 改変内容 | 採用・不採用理由 |
|---|---|---|---|
| [Glow Filter](https://phaser.io/oss/examples/v4.1.0/filters/glow/view/glow-filter)・[JS](https://github.com/phaserjs/examples/blob/master/public/src/filters/glow/glow%20filter.js) | enableFilters、filters.internal.addGlow、outerStrengthのTween | 金色、半径8、緩やかな脈動 | 輪郭を保つ。軽量時は加算光に限定 |
| [Shine Effect Options](https://phaser.io/oss/examples/v4.1.0/actions/view/add-effect-shine-options)・[JS](https://github.com/phaserjs/examples/blob/master/public/src/actions/add%20effect%20shine%20options.js) | Phaser.Actions.AddEffectShine の direction、radius、colorFactor、repeatDelay | 金色の細い光沢、890ms＋間隔390ms | 封印札を読めるようにする。低負荷時は省略 |
| [Fire Effects](https://phaser.io/oss/examples/v4.1.0/game%20objects/particle%20emitter/view/fire-effects)・[JS](https://github.com/phaserjs/examples/blob/master/public/src/game%20objects/particle%20emitter/fire%20effects.js) | 光の粒の color、colorEase、scale、ADD | 白金から金へ。飛翔中だけ emitParticleAt | 尾の光のみ採用。炎と煙は爆弾用 |
| [Particle Emitter Move To](https://phaser.io/oss/examples/v4.1.0/game%20objects/particle%20emitter/view/move-to)・[JS](https://github.com/phaserjs/examples/blob/master/public/src/game%20objects/particle%20emitter/move%20to.js) | moveToX、moveToY、lifespan | 命中点をローカル原点にし、周囲から110msで収束 | 既存の粒子移動を活用 |
| [Particle Emitter Explosion](https://phaser.io/oss/examples/v4.1.0/game%20objects/particle%20emitter/view/explode-emitter)・[JS](https://github.com/phaserjs/examples/blob/master/public/src/game%20objects/particle%20emitter/explode%20emitter.js) | emitting:false と explode(n) | 出現時は上向き、解放時は放射状に単発生成 | 常時放出を避け、発光リングを重ねる |

[4.2.1の実装](https://github.com/phaserjs/phaser/tree/v4.2.1/src) の Filters、FilterList、AddEffectShine、ParticleEmitter、Particle と同梱版で確認。通常のWebGL環境は巻物1個だけにフィルターを掛ける。利用不可時には光点画像、加算合成とTweenを使う。光点は起動時に1回作成。エミッターごとに通常16個、軽量時6個まで。見逃し・命中・終了時には所有するタイマー、Tween、発光オブジェクトを破棄する。

## Phase 1-B.1

- [Dev Log 144](https://phaser.io/devlogs/144) の煙・リング・破片・閃光の分離に、膨張する炎を加えた。
- [Explosion](https://phaser.io/oss/examples/v4.1.0/game%20objects/particle%20emitter/view/explode-emitter) の単発放出と速度差、[Fire and Smoke](https://phaser.io/oss/examples/v4.1.0/game%20objects/particle%20emitter/view/fire-effects) の色・拡大・上昇を参考にした。旧Particle Managerや外部素材の移植は行わない。
- [4.2.1 API](https://docs.phaser.io/api-documentation/4.2.1/api-documentation) を基準に同梱版で Graphics、Image、setTint、TweenManager.addCounter、Camera.shake、比較用Sceneの停止を確認。B・Cの5層は1本のTweenで同期し、煙には通常合成を使う。
