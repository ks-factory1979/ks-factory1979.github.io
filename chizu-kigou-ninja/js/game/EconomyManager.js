(function () {
  "use strict";
  const app = MapSymbolNinja;
  const copy = value => JSON.parse(JSON.stringify(value));
  const integer = value => Number.isSafeInteger(value) && value >= 0;
  const defaults = () => ({ schemaVersion: 5, hideoutRooms: app.HideoutRooms.starter(), hideout: app.HideoutCatalog.starter(), inventory: app.ItemCatalog.empty(), equippedItem: null, revision: 0, wallet: 0,
    ownedSwords: ["none"], equippedSword: "none", rewardReceipts: [], ownedBackgrounds: [app.TrainingBackgrounds.defaultId], equippedBackground: app.TrainingBackgrounds.defaultId });
  let serial = 0;
  class EconomyManager {
    constructor(options) {
      const o = options || {};
      this.development = Boolean(o.development);
      this.key = this.development ? "chizuKigouNinja_economy_dev_v1" : "chizuKigouNinja_economy_v1";
      this.backupKey = this.key + "_backup";
      this.now = o.now || (() => performance.now());
      this.dateNow = o.dateNow || (() => Date.now());
      this.locks = null;
      try { this.locks = Object.hasOwn(o, "locks") ? o.locks : window.navigator && window.navigator.locks; } catch (_) {}
      this.storage = null;
      try { this.storage = Object.hasOwn(o, "storage") ? o.storage : window.localStorage; } catch (_) {}
      this.data = defaults(); this.problem = null; this.problemCode = null; this.listeners = new Set();
      this.queue = Promise.resolve(); this.runs = new WeakMap(); this.claims = new Map(); this.checkTask = null; this.checking = false;
      this.load();
      if (window.addEventListener) window.addEventListener("storage", e => {
        if (e.key === this.key || e.key === null) { this.load(); this._emit(); }
      });
    }
    static calculateReward(score) {
      const safe = typeof score === "number" && Number.isFinite(score) ? Math.max(0, Math.floor(score)) : 0;
      return { completion: 5, scoreBonus: Math.floor(safe / 500), amount: 5 + Math.floor(safe / 500), score: safe };
    }
    _validate(raw) {
      if (!raw || typeof raw !== "object" || Array.isArray(raw) || ![1,2,3,4,5].includes(raw.schemaVersion) ||
        !integer(raw.wallet)) throw new Error("invalid-save");
      const value = defaults();
      if (!integer(raw.revision) || !Array.isArray(raw.ownedSwords) ||
          !raw.ownedSwords.every(id=>app.SwordCatalog.has(id)) || !raw.ownedSwords.includes(raw.equippedSword) ||
          !Array.isArray(raw.rewardReceipts)) throw new Error("invalid-economy");
      // Accept a complete legacy extension, but never silently discard a partial inventory.
      if (raw.schemaVersion >= 2 || "inventory" in raw || "equippedItem" in raw) {
        const bag = raw.inventory;
        if (!bag || typeof bag !== "object" || Array.isArray(bag) ||
            Object.keys(bag).length !== app.ItemCatalog.items.length) throw new Error("invalid-inventory");
        for (const {id,limit} of app.ItemCatalog.items) {
          if (!Object.hasOwn(bag,id) || !integer(bag[id]) || bag[id]>limit) throw new Error("invalid-count");
          value.inventory[id] = bag[id];
        }
        if (raw.equippedItem !== null && (!app.ItemCatalog.get(raw.equippedItem) || !bag[raw.equippedItem]))
          throw new Error("invalid-equipped-item");
        value.equippedItem = raw.equippedItem;
      }
      value.wallet = raw.wallet; value.revision = integer(raw.revision) ? raw.revision : 0;
      if (Array.isArray(raw.ownedSwords)) value.ownedSwords = Array.from(new Set(["none",
        ...raw.ownedSwords.filter(id => app.SwordCatalog.has(id))]));
      value.equippedSword = value.ownedSwords.includes(raw.equippedSword) ? raw.equippedSword : "none";
      // Schema 5 protects background ownership from older writers.
      if (raw.schemaVersion >= 5 || "ownedBackgrounds" in raw || "equippedBackground" in raw) {
        const bg = app.TrainingBackgrounds;
        if (!Array.isArray(raw.ownedBackgrounds) || !raw.ownedBackgrounds.includes(bg.defaultId) ||
            !raw.ownedBackgrounds.every(id => bg.get(id)?.released) || !raw.ownedBackgrounds.includes(raw.equippedBackground))
          throw new Error("invalid-backgrounds");
        value.ownedBackgrounds = Array.from(new Set(raw.ownedBackgrounds));
        value.equippedBackground = raw.equippedBackground;
      }
      if (raw.rewardReceipts !== undefined && !Array.isArray(raw.rewardReceipts)) throw new Error("invalid-receipts");
      const ids = new Set();
      for (const receipt of raw.rewardReceipts || []) {
        if (!receipt || typeof receipt.runId !== "string" || !/^[a-zA-Z0-9_-]{8,100}$/.test(receipt.runId) ||
          !integer(receipt.score) || !integer(receipt.amount) ||
          receipt.amount !== EconomyManager.calculateReward(receipt.score).amount || ids.has(receipt.runId)) throw new Error("invalid-receipts");
        ids.add(receipt.runId); value.rewardReceipts.push({ runId: receipt.runId, score: receipt.score, amount: receipt.amount });
      }
      // Schema 3 stores furniture ownership and placement with the existing wallet.
      // Older saves migrate in memory; older clients cannot overwrite schema 3.
      if (raw.schemaVersion >= 3 || Object.hasOwn(raw, "hideout")) {
        const hideout = app.HideoutCatalog.validate(raw.hideout);
        if (!hideout) throw new Error("invalid-hideout");
        value.hideout = hideout;
      }
      if (raw.schemaVersion >= 4 || Object.hasOwn(raw, "hideoutRooms")) {
        const rooms=app.HideoutRooms.validate(raw.hideoutRooms);
        if (!rooms) throw new Error("invalid-hideout-rooms");
        value.hideoutRooms=rooms;
      }
      return value;
    }
    _problem(code) {
      const messages = {
        "locks-unavailable": "この環境では小判を安全に保存できません。刀・忍具の購入・装備変更はできません。先生やおうちの人に知らせてね。",
        "storage-unavailable": "この環境では小判の保存先を使えません。刀・忍具の購入・装備変更はできません。先生やおうちの人に知らせてね。",
        "saved-data-unavailable": "小判の保存データを確認できません。購入・装備変更を止めています。先生やおうちの人に知らせてね。",
        "storage-write-failed": "小判を保存できません。保存環境を確認するまで、刀・忍具の購入・装備変更を止めています。",
        "transaction-failed": "小判の保存を確認できませんでした。保存環境と所持数を確認してね。"
      };
      this.problemCode = code; this.problem = code ? messages[code] : null;
    }
    // 財布には触れず、一意な一時キーだけで書込・読込・削除の可否を確認する。
    _probeWrite() {
      const id = window.crypto && typeof window.crypto.randomUUID === "function" ? window.crypto.randomUUID() :
        Date.now().toString(36) + "-" + (++serial) + "-" + Math.random().toString(36).slice(2);
      const key = this.key + "_check_" + id;
      if (this.storage.getItem(key) !== null) throw new Error("probe-key-exists");
      try {
        this.storage.setItem(key, id);
        if (this.storage.getItem(key) !== id) throw new Error("probe-write-unconfirmed");
      } finally { this.storage.removeItem(key); }
      if (this.storage.getItem(key) !== null) throw new Error("probe-cleanup-unconfirmed");
    }
    load(checkWrite) {
      let code = null;
      try {
        if (!this.storage) throw new Error("storage-unavailable");
        const raw = this.storage.getItem(this.key);
        if (raw === null && this.storage.getItem(this.backupKey) !== null) throw new Error("missing-primary");
        this.loadedText = raw;
        this.data = raw === null ? defaults() : this._validate(JSON.parse(raw));
      } catch (_) { code = this.storage ? "saved-data-unavailable" : "storage-unavailable"; }
      if (!code && (!this.locks || typeof this.locks.request !== "function")) code = "locks-unavailable";
      if (!code && checkWrite) {
        try { this._probeWrite(); } catch (_) { code = "storage-write-failed"; }
      }
      if (!code && !checkWrite && ["storage-write-failed", "transaction-failed"].includes(this.problemCode)) code = this.problemCode;
      this._problem(code);
      this._qa(); return this.getState();
    }
    checkAvailability() {
      if (this.checkTask) return this.checkTask;
      this.checking = true;
      const check = async () => {
        if (!this.locks || typeof this.locks.request !== "function") { this.load(); return; }
        try { await this.locks.request(this.key, () => this.load(true)); }
        catch (_) { this._problem("transaction-failed"); }
      };
      // 能力確認も取引と同じキューとロック内で実行する。再確認で購入や報酬を勝手に再実行しない。
      this.checkTask = this.queue.then(check, check).then(() => {
        this.checking = false; this.checkTask = null; this._emit(); return this.getState();
      });
      this.queue = this.checkTask.catch(() => {}); this._emit(); return this.checkTask;
    }
    getState() { return Object.assign(copy(this.data), { development: this.development, problem: this.problem, problemCode: this.problemCode, checking: this.checking }); }
    getReceipt(id) { const r = this.data.rewardReceipts.find(r => r.runId === id); return r ? copy(r) : null; }
    subscribe(fn) { this.listeners.add(fn); return () => this.listeners.delete(fn); }
    _emit() { this._qa(); this.listeners.forEach(fn => { try { fn(this.getState()); } catch (_) { console.warn("[Economy] status listener unavailable"); } }); }
    _qa() { if (window.__NINJA_QA) window.__NINJA_QA.economy = this.getState(); }
    _transaction(change, use = null) {
      // Item commits resolve inside the lock. No queued callback can revive a cancelled event.
      let written = false;
      const execute = async () => {
        if (use && !use.live()) return { status: "cancelled" };
        if (!this.locks || typeof this.locks.request !== "function") {
          this._problem("locks-unavailable"); this._emit();
          return { status: "save-failed", persisted: false, state: this.getState() };
        }
        try {
          const commit = () => {
            if (use && !use.live()) return { status: "cancelled" };
            this.load();
            if (this.problem) { this._emit(); return { status: "save-failed", persisted: false, state: this.getState() }; }
            const next = copy(this.data), result = change(next);
            if (!result.changed) return Object.assign(result, { persisted: true, state: this.getState() });
            if (!integer(next.wallet) || !integer(next.revision + 1)) return { status: "limit", persisted: false, state: this.getState() };
            next.revision++;
            const text = JSON.stringify(this._validate(next)), before = this.storage.getItem(this.key);
            if (before !== this.loadedText) throw new Error("write-conflict");
            // Backup is supplementary; balance, ownership, equipment and receipts commit in one primary write.
            if (before !== null) {
              this.storage.setItem(this.backupKey, before);
              if (this.storage.getItem(this.backupKey) !== before) throw new Error("backup-failed");
            }
            if (this.storage.getItem(this.key) !== before) throw new Error("write-conflict");
            if (use && !use.live()) return { status: "cancelled" };
            this.storage.setItem(this.key, text);
            written = true;
            if (this.storage.getItem(this.key) !== text) throw new Error("write-conflict");
            this.data = next;
            if (use) use.done("consumed");
            this._emit();
            return Object.assign(result, { persisted: true, state: this.getState() });
          };
          return await (use?.signal ? this.locks.request(this.key,{signal:use.signal},commit)
                                     : this.locks.request(this.key,commit));
        } catch (_) {
          if (use?.signal?.aborted && !written) return { status:"cancelled" };
          this.load();
          if (!this.problem) this._problem("transaction-failed");
          this._emit();
          return { status: use && written ? "unknown" : "save-failed", persisted: false, state: this.getState() }; }
      };
      const task = this.queue.then(execute, execute);
      this.queue = task.catch(() => {}); return task;
    }
    purchaseFurniture(id, expectedRevision) {
      return this._transaction(next => {
        const item = Object.hasOwn(app.HideoutCatalog.items,id) ? app.HideoutCatalog.items[id] : null;
        if (!item) return {status:"invalid",changed:false};
        if (expectedRevision !== next.revision) return {status:"stale",changed:false};
        if (next.hideout.inventory[id] >= item.limit) return {status:"full",changed:false};
        if (next.wallet < item.price) return {status:"insufficient",changed:false};
        next.wallet -= item.price; next.hideout.inventory[id]++;
        return {status:"purchased",changed:true,id,paid:item.price};
      });
    }
    setHideoutLayout(layout, expectedRevision) {
      return this._transaction(next => {
        if (expectedRevision !== next.revision) return {status:"stale",changed:false};
        const normalized = app.HideoutCatalog.layout(layout,next.hideout.inventory);
        if (!normalized) return {status:"invalid",changed:false};
        if (JSON.stringify(normalized) === JSON.stringify(next.hideout.layout)) return {status:"unchanged",changed:false};
        next.hideout.layout = normalized;
        return {status:"placed",changed:true};
      });
    }
    purchaseRoomFurniture(room, id, expectedRevision) {
      return this._transaction(next => {
        if (!app.HideoutRooms.knows(room)) return {status:"invalid",changed:false};
        if (expectedRevision !== next.revision) return {status:"stale",changed:false};
        if (!app.HideoutRooms.unlocked(room,next.rewardReceipts)) return {status:"locked",changed:false};
        const items=app.HideoutRooms.rooms[room].items, item=Object.hasOwn(items,id)?items[id]:null;
        if (!item) return {status:"invalid",changed:false};
        const inventory=next.hideoutRooms[room].inventory;
        if (inventory[id]>=item.limit) return {status:"full",changed:false};
        if (next.wallet<item.price) return {status:"insufficient",changed:false};
        next.wallet-=item.price; inventory[id]++;
        return {status:"purchased",changed:true,id,paid:item.price};
      });
    }
    setRoomLayout(room, layout, expectedRevision) {
      return this._transaction(next => {
        if (!app.HideoutRooms.knows(room)) return {status:"invalid",changed:false};
        if (expectedRevision !== next.revision) return {status:"stale",changed:false};
        if (!app.HideoutRooms.unlocked(room,next.rewardReceipts)) return {status:"locked",changed:false};
        const r=next.hideoutRooms[room], normalized=app.HideoutRooms.layout(room,layout,r.inventory);
        if (!normalized) return {status:"invalid",changed:false};
        if (JSON.stringify(normalized)===JSON.stringify(r.layout)) return {status:"unchanged",changed:false};
        r.layout=normalized; return {status:"placed",changed:true};
      });
    }
    purchaseItem(id, expectedRevision) {
      return this._transaction(next => {
        const item = app.ItemCatalog.get(id);
        if (!item) return { status:"invalid",changed:false };
        if (expectedRevision !== next.revision) return { status:"stale",changed:false };
        if (next.inventory[id] >= item.limit) return { status:"full",changed:false };
        if (next.wallet < item.price) return { status:"insufficient",changed:false };
        next.wallet -= item.price;
        next.inventory[id]++;
        return { status:"purchased",changed:true,id,paid:item.price };
      });
    }
    equipItem(id, expectedRevision) {
      return this._transaction(next => {
        if (next.revision !== expectedRevision) return {status:"stale",changed:false};
        if (id !== null && (!app.ItemCatalog.get(id) || !next.inventory[id])) return {status:"unowned",changed:false};
        if (next.equippedItem === id) return {status:"unchanged",changed:false};
        next.equippedItem = id;
        return {status:"equipped",changed:true,id};
      });
    }
    purchase(id, expectedRevision) {
      return this._transaction(next => {
        if (expectedRevision !== undefined && expectedRevision !== next.revision) return {status:"stale",changed:false};
        const item = app.SwordCatalog.get(id);
        if (!app.SwordCatalog.has(id)) return { status: "invalid", changed: false };
        if (next.ownedSwords.includes(id)) return { status: "owned", changed: false };
        if (next.wallet < item.price) return { status: "insufficient", changed: false };
        next.wallet -= item.price; next.ownedSwords.push(id); next.equippedSword = id;
        return { status: "purchased", changed: true, id, paid: item.price };
      });
    }
    equip(id) {
      return this._transaction(next => {
        if (!app.SwordCatalog.has(id) || !next.ownedSwords.includes(id)) return { status: "unowned", changed: false };
        if (next.equippedSword === id) return { status: "equipped", changed: false, id };
        next.equippedSword = id; return { status: "equipped", changed: true, id };
      });
    }
    purchaseBackground(id, expectedRevision) {
      return this._transaction(next => {
        const bg = app.TrainingBackgrounds, item = bg.get(id);
        if (!item) return { status: "invalid", changed: false };
        if (next.revision !== expectedRevision) return { status: "stale", changed: false };
        if (next.ownedBackgrounds.includes(id)) return { status: "owned", changed: false };
        // Check JST again inside the transaction: expiry while waiting cannot purchase.
        if (!bg.isForSale(id, this.dateNow())) return { status: "expired", changed: false };
        if (next.wallet < item.price) return { status: "insufficient", changed: false };
        next.wallet -= item.price; next.ownedBackgrounds.push(id); next.equippedBackground = id;
        return { status: "purchased", changed: true, id, paid: item.price };
      });
    }
    equipBackground(id, expectedRevision) {
      return this._transaction(next => {
        if (next.revision !== expectedRevision) return { status: "stale", changed: false };
        if (!app.TrainingBackgrounds.get(id) || !next.ownedBackgrounds.includes(id)) return { status: "unowned", changed: false };
        if (next.equippedBackground === id) return { status: "unchanged", changed: false };
        next.equippedBackground = id;
        return { status: "equipped", changed: true, id };
      });
    }
    beginRun(eligible, rank = "genin") {
      const id = window.crypto && typeof window.crypto.randomUUID === "function" ? window.crypto.randomUUID() :
        "run-" + Date.now().toString(36) + "-" + (++serial).toString(36) + "-" + Math.random().toString(36).slice(2);
      const token = Object.freeze({ id });
      const state = this.load();
      const equipped = state.problem ? null : state.equippedItem;
      this.runs.set(token, { item: equipped, key: this.key, closed: false, used: false, pending: null, eligible: Boolean(eligible && !this.development), started: null, activeMs: 0, promise: null,
        rank, penaltyMs: 0, spawned: 0, lastSpawnMs: 0, liveBomb: null });
      return token;
    }
    itemFor(token) { return this.runs.get(token)?.item ?? null; }
    consumeItem(token, id, event) {
      const r = this.runs.get(token);
      if (!r || !id || !app.ItemCatalog.get(id) || r.item !== id || r.closed || r.used || r.pending ||
          r.started === null || r.promise || !event || event.runId !== token.id) return Promise.resolve("invalid");
      r.pending = event;
      const live = () => this.runs.get(token) === r && this.key === r.key && !r.closed && !r.promise &&
        !r.used && r.pending === event && event.runId === token.id && event.valid();
      const done = status => {
        if (r.pending !== event) return;
        r.pending = null;
        // An uncertain primary write must never be retried in this run.
        if (status === "consumed" || status === "unknown") r.used = true;
        try { event.resolve(status); } catch (e) { console.error("Item event", e); }
      };
      return this._transaction(next => {
        if (!live() || next.equippedItem !== id || !integer(next.inventory[id]) ||
            !next.inventory[id] || next.inventory[id] > app.ItemCatalog.get(id).limit)
          return {changed:false,status:"unavailable"};
        if (--next.inventory[id] === 0) next.equippedItem = null;
        return {changed:true,status:"consumed"};
      }, {live,done,signal:event.abort?.signal}).then(result => { done(result.status); return result.status; });
    }
    startRun(token) { const r = this.runs.get(token); if (r && r.started === null) r.started = this.now(); }
    advanceRun(token, consumedMs) {
      const r = this.runs.get(token);
      if (r && r.started !== null && !r.promise && Number.isFinite(consumedMs)) r.activeMs += Math.max(0, Math.min(80, consumedMs));
    }
    // 通常出現時の実体を1個だけ登録。時間の直接書き換えや同じ実体の再精算は認めない。
    registerBomb(token, target) {
      const r = this.runs.get(token);
      if (!r?.eligible || r.started === null || r.promise) return;
      const rules = NINJA_CONFIG.BOMB;
      if (!rules.enabled || !rules[r.rank+"Limit"] || !target?.active || !target.__bomb || target.__cut ||
          r.spawned >= rules[r.rank+"Limit"] || r.activeMs - r.lastSpawnMs < rules[r.rank+"Min"] * 1000 - .01 ||
          60000 - r.activeMs - r.penaltyMs <= NINJA_CONFIG.BOMB_LAST_MS - .01) return;
      r.liveBomb = target;
      r.spawned++;
      r.lastSpawnMs = r.activeMs;
    }
    dismissBomb(token,target) {
      const r=this.runs.get(token);
      if(r?.liveBomb===target && r.used && r.item==="bomb_seal")r.liveBomb=null;
    }
    recordBombHit(token, target, ms) {
      const r = this.runs.get(token);
      if (!r?.eligible || r.promise || !target || r.liveBomb !== target || !target.active || !target.__cut) return;
      r.liveBomb = null;
      const expected = Math.min(60000 - r.activeMs - r.penaltyMs, NINJA_CONFIG.BOMB[r.rank+"Seconds"] * 1000);
      if (Number.isFinite(ms) && ms > 0 && Math.abs(ms - expected) < .01) r.penaltyMs += ms;
      else r.eligible = false;
    }
    cancelRun(token, close=true) { const r = this.runs.get(token); if (r && !r.promise) { r.eligible = false; if(close)r.closed = true; } }
    finishRun(token, score, natural) {
      const run = this.runs.get(token);
      if (!run) return Promise.resolve({ status: "ineligible", amount: 0 });
      if (run.promise) return run.promise;
      const eligible = run.eligible && natural === true && run.started !== null &&
        Math.abs(run.activeMs + run.penaltyMs - 60000) <= .1 &&
        this.now() - run.started >= run.activeMs - 50;
      if (!eligible) { run.eligible = false; run.promise = Promise.resolve({ status: "ineligible", amount: 0, runId: token.id }); return run.promise; }
      const reward = EconomyManager.calculateReward(score);
      if (!integer(reward.amount) || !integer(reward.score)) { run.promise = Promise.resolve({ status: "ineligible", amount: 0 }); return run.promise; }
      this.claims.set(token.id, { runId: token.id, score: reward.score, amount: reward.amount });
      run.promise = this.retryReward(token.id);
      return run.promise;
    }
    async retryReward(id) {
      const claim = this.claims.get(id);
      if (!claim) {
        const receipt = this.getReceipt(id);
        return receipt ? Object.assign({ status: "already-awarded", wallet: this.data.wallet }, receipt) : { status: "ineligible", amount: 0 };
      }
      const result = await this._transaction(next => {
        if (next.rewardReceipts.some(r => r.runId === id)) return { status: "already-awarded", changed: false };
        if (!integer(next.wallet + claim.amount)) return { status: "limit", changed: false };
        next.wallet += claim.amount; next.rewardReceipts.push(copy(claim));
        return { status: "awarded", changed: true };
      });
      const success = ["awarded", "already-awarded"].includes(result.status);
      if (success) this.claims.delete(id);
      if (!this.development && result.status === "awarded" && result.persisted) {
        const rooms = app.HideoutRooms, receipts = result.state.rewardReceipts;
        const before = receipts.slice(0, -1);
        try {
          for (const name of Object.keys(rooms.rooms)) {
            if (!rooms.unlocked(name, before) && rooms.unlocked(name, receipts))
              window.sessionStorage.setItem("hideout-celebrate-" + name, id);
          }
        } catch (_) { /* Optional presentation only. The receipt is already saved. */ }
      }
      const reward = EconomyManager.calculateReward(claim.score);
      return { runId: id, claimId: id, status: result.status, amount: success ? claim.amount : 0,
        pendingReward: success ? 0 : claim.amount, completion: reward.completion, scoreBonus: reward.scoreBonus,
        wallet: result.state.wallet };
    }
    devSet(wallet, owned) {
      if (!this.development || !integer(wallet)) return Promise.resolve({ status: "forbidden" });
      return this._transaction(next => {
        next.wallet = wallet; next.ownedSwords = Array.from(new Set(["none", ...(owned || []).filter(id => app.SwordCatalog.has(id))]));
        if (!next.ownedSwords.includes(next.equippedSword)) next.equippedSword = "none";
        next.rewardReceipts = [];
        return { status: "dev-set", changed: true };
      });
    }
  }
  app.EconomyManager = EconomyManager;
})();

