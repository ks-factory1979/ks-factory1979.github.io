(function () {
  "use strict";
  const app = MapSymbolNinja;
  const monthNames = ["雪の竹林", "雪解けの温泉里", "梅花の庭園", "桜の城下町", "新緑の渓谷", "雨の紫陽花寺", "星降る七夕の森", "提灯揺れる夏祭り", "満月のすすき原", "秋の山城", "紅葉の古寺", "雪化粧の忍者の里"];
  const defaultId = "dojo";
  // Add a month here only after its final original PNG has been verified and
  // staged in assets/backgrounds/seasonal/. A published month remains here
  // forever so owners can still wear it after the purchase window closes.
  const released = new Set(["2027-01"]);
  const getMonth = (value = Date.now()) => {
    const d = new Date(Number(value) + 9 * 3600000);
    return Number.isFinite(d.getTime()) ? d.toISOString().slice(0, 7) : "";
  };
  const items = Object.freeze([
    { id: defaultId, name: "いつもの修行場", price: 0, month: null,
      path: "./assets/backgrounds/game_background.png", textureKey: app.AssetKeys?.GAME_BACKGROUND || "game_background", released: true },
    ...monthNames.map((name, i) => {
      const month = "2027-" + String(i + 1).padStart(2, "0");
      return { id: month, name, price: 30, month,
        path: "./assets/backgrounds/seasonal/" + month + ".png", textureKey: "training-bg-" + month, released: released.has(month) };
    })
  ].map(Object.freeze));
  const get = id => items.find(item => item.id === id);
  const isForSale = (id, value = Date.now()) => {
    const item = get(id);
    return Boolean(item && item.month && item.released && item.month === getMonth(value));
  };
  const current = (value = Date.now()) => items.find(item => isForSale(item.id, value)) || null;
  const availableAssets = (state, value = Date.now()) => items.filter(item => item.month && item.released && (state?.ownedBackgrounds?.includes(item.id) || isForSale(item.id, value)));
  const forDisplay = (state, value = Date.now()) => items.filter(item => item.id === defaultId || state.ownedBackgrounds.includes(item.id) || isForSale(item.id, value));
  const seenKey = "chizuKigouNinja_seasonalNotice_v1", sessionSeen = new Set();
  function noticeSeen(id, storage) {
    if (sessionSeen.has(id)) return true;
    try { return JSON.parse(storage?.getItem(seenKey) || "[]").includes(id); } catch (_) { return false; }
  }
  function markSeen(id, storage) {
    // The key is independent of the wallet. Failure suppresses repeat dialogs
    // during this tab only, and never affects access to the shop.
    sessionSeen.add(id);
    try {
      let previous = JSON.parse(storage?.getItem(seenKey) || "[]");
      if (!Array.isArray(previous)) previous = [];
      storage?.setItem(seenKey, JSON.stringify([...new Set([...previous.filter(id => get(id)?.month), id])]));
    } catch (_) {}
  }
  app.TrainingBackgrounds = Object.freeze({ defaultId, items, get, getMonth, current, isForSale, availableAssets, forDisplay, noticeSeen, markSeen, seenKey });
})();
