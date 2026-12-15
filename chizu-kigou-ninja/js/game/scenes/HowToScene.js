(function () {
  "use strict";
  class HowToScene extends Phaser.Scene {
    constructor() { super({ key: "HowToScene" }); }
    init() { this.transitionLock = false; this.navigation = null; }
    create() {
      const UI = MapSymbolNinja.UI, keys = MapSymbolNinja.AssetKeys;
      window.__NINJA_QA.currentScene = "howto";
      UI.enterScene(this);
      UI.coverBackground(this, keys.TITLE_BACKGROUND, .48);
      UI.asset(this, keys.PANEL_LARGE, 683, 378, 980, 100);
      this.add.text(683, 108, "あそびかた", {
        fontFamily: UI.fontFamily, fontSize: "40px", fontStyle: "bold", color: "#123052"
      }).setOrigin(.5).setDepth(110);
      const steps = [
        "おだいと おなじ札を ゆびや マウスで きろう！",
        "まんなかを すばやくきると 会心！",
        "ゆびを はなさず まとめてきると 一閃！",
        "中忍・上忍は ばくだんに 注意！ きると 時間がへるよ",
        "ひかる まきものを きると ZONE！ ぜんぶ きれるよ"
      ];
      steps.forEach((text, index) => {
        const y = 190 + index * 69;
        this.add.circle(295, y, 22, 0x174d75).setDepth(110);
        this.add.text(295, y, String(index + 1), {
          fontFamily: UI.fontFamily, fontSize: "27px", fontStyle: "bold", color: "#f5fcff"
        }).setOrigin(.5).setDepth(111);
        this.add.text(335, y, text, {
          fontFamily: UI.fontFamily, fontSize: "26px", fontStyle: "bold", color: "#143250"
        }).setOrigin(0, .5).setDepth(110);
      });
      this.add.image(1055,397,"karakuri_bomb").setDisplaySize(60,60).setDepth(111);
      this.add.image(1055,466,"awakening_scroll").setDisplaySize(115,47).setDepth(111);
      this.add.text(683, 544, "忍術帖で 記号を おさらい。忍小判を ためて 刀を かおう！", {
        fontFamily: UI.fontFamily, fontSize: "23px", fontStyle: "bold", color: "#48556a"
      }).setOrigin(.5).setDepth(110);
      const start = new MapSymbolNinja.UIButton(this, 551, 624, 325, "しゅぎょう開始",
        () => UI.transition(this, "TrainingSelectScene"), { fontSize: 30 });
      const back = new MapSymbolNinja.UIButton(this, 868, 624, 235, "もどる",
        () => UI.transition(this, "TitleScene"), { fontSize: 28 });
      const saveInfo = new MapSymbolNinja.UIButton(this, 683, 715, 310, "記録の保存",
        () => MapSymbolNinja.SaveInfoPanel.open(this), {fontSize:24});
      this.saveInfoButton = saveInfo;
      this.navigation = new MapSymbolNinja.UIButtonNavigation(this, [start, back, saveInfo]);
      UI.keepMenuTouchTargets(this, [saveInfo]);
      UI.createUtilityButtons(this);
      UI.announce("あそびかた。" + steps.join("。") + "。忍術帖で記号をおさらい。忍小判をためて刀を買おう。記録の保存から共有端末の案内を読めます。");
    }
  }
  MapSymbolNinja.HowToScene = HowToScene;
})();
