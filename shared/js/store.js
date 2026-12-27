/**
 * ASA 知星數理（AstraSight Academy）跨端共享數據橋（Store）
 * ---------------------------------------------------------------------------
 * 統一管理官網（/）與內部平台（/platform/）同源 localStorage 契約、
 * Pub/Sub 訂閱及跨分頁同步（storage event）。
 *
 * 對應數據契約：docs/DATA_CONTRACT.md §5
 * 掛載全域物件：window.ASAStore（瀏覽器）/ module.exports（Node.js CommonJS）
 */
(function (root, factory) {
  "use strict";
  var api = factory(root);
  if (typeof module === "object" && module && typeof module.exports === "object") {
    module.exports = api;
  }
  if (typeof root === "object" && root) {
    root.ASAStore = api;
  }
})(typeof globalThis !== "undefined" ? globalThis : typeof window !== "undefined" ? window : this, function (root) {
  "use strict";

  var KEYS = Object.freeze({
    LEADS: "asa_platform_shared_leads_v1",
    WEAKNESS: "asa_platform_weakness_bookmarks_v1",
    PREFS: "asa_platform_ui_prefs_v1",
    BASKET: "asa_platform_paper_basket_v1",
  });

  var LEGACY_LANG_KEY = "asa_website_lang_v1";
  var MAX_BASKET = 10;
  var BASKET_VERSION = 1;

  var VALID_UI_LANGS = ["zh-Hant", "zh-Hans", "en"];
  var VALID_MOIS = ["CMI", "EMI"];
  var VALID_THEMES = ["default", "botanical-paper", "aqua-prism"];
  var VALID_APPEARANCES = ["light", "dark"];

  var DEFAULT_PREFS = Object.freeze({
    uiLang: "zh-Hant",
    moi: "CMI",
    theme: "default",
    appearance: "light",
  });

  var memoryFallback = new Map();
  var listeners = new Map();
  var storageListenerAttached = false;

  /* ------------------------------------------------------------------
   * Storage helpers（私密瀏覽 / Node.js 測試環境自動回退至內存 Map）
   * ------------------------------------------------------------------ */
  function getStorage() {
    try {
      var target = typeof globalThis !== "undefined" ? globalThis : root;
      if (target && target.localStorage && typeof target.localStorage.getItem === "function") {
        return target.localStorage;
      }
    } catch (_) {
      // SecurityError in restricted iframes / private mode
    }
    return null;
  }

  function readRaw(key) {
    var st = getStorage();
    if (st) {
      try {
        return st.getItem(key);
      } catch (_) {
        // Fallback to memory map
      }
    }
    return memoryFallback.has(key) ? memoryFallback.get(key) : null;
  }

  function writeRaw(key, value) {
    var st = getStorage();
    if (st) {
      try {
        st.setItem(key, value);
        return true;
      } catch (_) {
        // QuotaExceededError or SecurityError
      }
    }
    memoryFallback.set(key, value);
    return false;
  }

  function readJSON(key, fallback) {
    var raw = readRaw(key);
    if (!raw) return fallback;
    try {
      return JSON.parse(raw);
    } catch (_) {
      return fallback;
    }
  }

  function writeJSON(key, value) {
    return writeRaw(key, JSON.stringify(value));
  }

  function cloneValue(val) {
    if (Array.isArray(val)) {
      return val.map(cloneValue);
    }
    if (val && typeof val === "object") {
      var out = {};
      var keys = Object.keys(val);
      for (var i = 0; i < keys.length; i += 1) {
        out[keys[i]] = cloneValue(val[keys[i]]);
      }
      return out;
    }
    return val;
  }

  function pad2(n) {
    return n < 10 ? "0" + n : String(n);
  }

  function formatLeadTimestamp(date) {
    var d = date instanceof Date ? date : new Date();
    return (
      d.getFullYear() +
      "-" +
      pad2(d.getMonth() + 1) +
      "-" +
      pad2(d.getDate()) +
      " " +
      pad2(d.getHours()) +
      ":" +
      pad2(d.getMinutes())
    );
  }

  function generateLeadId() {
    var ts = String(Date.now()).slice(-6);
    var rand = String(Math.floor(Math.random() * 90 + 10));
    return "LD-" + ts + rand;
  }

  function isInList(list, val) {
    return list.indexOf(val) !== -1;
  }

  function normalizeLegacyLang(rawVal) {
    if (typeof rawVal !== "string") return null;
    var v = rawVal.trim().toLowerCase();
    if (v === "hant" || v === "zh-hant" || v === "zh-hk" || v === "zh-tw" || v === "tc") {
      return "zh-Hant";
    }
    if (v === "hans" || v === "zh-hans" || v === "zh-cn" || v === "zh-sg" || v === "sc") {
      return "zh-Hans";
    }
    if (v === "en" || v === "en-us" || v === "en-gb" || v === "en-hk") {
      return "en";
    }
    return null;
  }

  function normalizePrefs(raw) {
    var src = raw && typeof raw === "object" ? raw : {};
    return {
      uiLang: isInList(VALID_UI_LANGS, src.uiLang) ? src.uiLang : DEFAULT_PREFS.uiLang,
      moi: isInList(VALID_MOIS, src.moi) ? src.moi : DEFAULT_PREFS.moi,
      theme: isInList(VALID_THEMES, src.theme) ? src.theme : DEFAULT_PREFS.theme,
      appearance: isInList(VALID_APPEARANCES, src.appearance) ? src.appearance : DEFAULT_PREFS.appearance,
    };
  }

  function normalizeItemMeta(itemMeta, existing) {
    var src = itemMeta && typeof itemMeta === "object" ? itemMeta : {};
    var prev = existing && typeof existing === "object" ? existing : {};
    var id = String(src.id || prev.id || "").trim();
    if (!id) return null;
    var marksNum = src.marks !== undefined ? Number(src.marks) : src.m !== undefined ? Number(src.m) : Number(prev.marks || 0);
    var minsNum =
      src.est_minutes !== undefined
        ? Number(src.est_minutes)
        : prev.est_minutes !== undefined
          ? Number(prev.est_minutes)
          : 0;
    return {
      id: id,
      unit_code: String(src.unit_code || src.u || prev.unit_code || "").trim(),
      track: String(src.track || src.tr || prev.track || "").trim(),
      difficulty: String(src.difficulty || src.d || prev.difficulty || "").trim(),
      type: String(src.type || src.t || prev.type || "").trim(),
      marks: isFinite(marksNum) && marksNum >= 0 ? marksNum : 0,
      est_minutes: isFinite(minsNum) && minsNum >= 0 ? minsNum : 0,
      note: src.note !== undefined ? String(src.note) : String(prev.note || ""),
      addedAt: src.addedAt || prev.addedAt || new Date().toISOString(),
    };
  }

  function normalizeBasketItem(itemMeta) {
    var base = normalizeItemMeta(itemMeta);
    if (!base) return null;
    return {
      id: base.id,
      unit_code: base.unit_code,
      track: base.track,
      difficulty: base.difficulty,
      type: base.type,
      marks: base.marks,
      est_minutes: base.est_minutes,
      addedAt: base.addedAt,
    };
  }

  function normalizeWeaknessItem(itemMeta) {
    return normalizeItemMeta(itemMeta);
  }

  function buildBasketSnapshot(items, syncedFrom) {
    return {
      version: BASKET_VERSION,
      updatedAt: new Date().toISOString(),
      syncedFrom: String(syncedFrom || "question-hub"),
      items: Array.isArray(items) ? items : [],
    };
  }

  function emit(eventName, payload) {
    var direct = listeners.get(eventName);
    if (direct && direct.size > 0) {
      direct.forEach(function (fn) {
        try {
          fn(cloneValue(payload), eventName);
        } catch (_) {
          // Keep other subscribers unaffected
        }
      });
    }
    var wild = listeners.get("*");
    if (wild && wild.size > 0) {
      wild.forEach(function (fn) {
        try {
          fn(cloneValue(payload), eventName);
        } catch (_) {
          // Keep other subscribers unaffected
        }
      });
    }
  }

  function ensureCrossTabSync() {
    if (storageListenerAttached) return;
    var win = typeof window !== "undefined" ? window : null;
    if (!win || typeof win.addEventListener !== "function") return;
    storageListenerAttached = true;
    win.addEventListener("storage", function (ev) {
      if (!ev || !ev.key) return;
      if (ev.key === KEYS.PREFS) {
        var nextPrefs = getPrefs();
        applyPrefsToDocument(nextPrefs);
        emit("prefs", nextPrefs);
      } else if (ev.key === KEYS.LEADS) {
        emit("leads", getLeads());
      } else if (ev.key === KEYS.WEAKNESS) {
        emit("weakness", getWeakness());
      } else if (ev.key === KEYS.BASKET) {
        emit("basket", getBasketSnapshot());
      }
    });
  }

  /* ------------------------------------------------------------------
   * 1. Prefs（UI 語言與教材語言 CMI/EMI 徹底獨立解耦）
   * ------------------------------------------------------------------ */
  function getPrefs() {
    var raw = readRaw(KEYS.PREFS);
    if (raw) {
      try {
        var parsed = JSON.parse(raw);
        if (parsed && typeof parsed === "object") {
          return normalizePrefs(parsed);
        }
      } catch (_) {
        // Malformed JSON falls back to defaults
      }
    }
    // 僅在 PREFS 為空時唯讀遷移一次舊鍵 asa_website_lang_v1（不刪除舊鍵，不觸碰 moi）
    var migrated = normalizePrefs(DEFAULT_PREFS);
    var legacyRaw = readRaw(LEGACY_LANG_KEY);
    var legacyLang = normalizeLegacyLang(legacyRaw);
    if (legacyLang) {
      migrated.uiLang = legacyLang;
    }
    return migrated;
  }

  function applyPrefsToDocument(prefs) {
    var safe = normalizePrefs(prefs || getPrefs());
    var doc = typeof document !== "undefined" ? document : null;
    if (!doc || !doc.documentElement) return safe;
    var el = doc.documentElement;
    el.lang = safe.uiLang;
    if (safe.theme === "default") {
      el.removeAttribute("data-theme");
    } else {
      el.setAttribute("data-theme", safe.theme);
    }
    if (safe.appearance === "light") {
      el.removeAttribute("data-appearance");
    } else {
      el.setAttribute("data-appearance", safe.appearance);
    }
    return safe;
  }

  function setPrefs(partial) {
    var current = getPrefs();
    var patch = partial && typeof partial === "object" ? partial : {};
    var next = {
      uiLang: Object.prototype.hasOwnProperty.call(patch, "uiLang") && isInList(VALID_UI_LANGS, patch.uiLang)
        ? patch.uiLang
        : current.uiLang,
      moi: Object.prototype.hasOwnProperty.call(patch, "moi") && isInList(VALID_MOIS, patch.moi)
        ? patch.moi
        : current.moi,
      theme: Object.prototype.hasOwnProperty.call(patch, "theme") && isInList(VALID_THEMES, patch.theme)
        ? patch.theme
        : current.theme,
      appearance:
        Object.prototype.hasOwnProperty.call(patch, "appearance") && isInList(VALID_APPEARANCES, patch.appearance)
          ? patch.appearance
          : current.appearance,
    };
    writeJSON(KEYS.PREFS, next);
    applyPrefsToDocument(next);
    emit("prefs", next);
    return cloneValue(next);
  }

  /* ------------------------------------------------------------------
   * 2. Leads（Shared CRM：官網留資 ↔ 內部平台招生線索互通）
   * ------------------------------------------------------------------ */
  function getLeads() {
    var data = readJSON(KEYS.LEADS, []);
    if (!Array.isArray(data)) return [];
    return cloneValue(data.filter(function (row) { return row && typeof row === "object"; }));
  }

  function addLead(lead) {
    var src = lead && typeof lead === "object" ? lead : {};
    var list = getLeads();
    var record = {
      id: generateLeadId(),
      name: String(src.name || "").trim(),
      contact: String(src.contact || "").trim(),
      grade: String(src.grade || "").trim(),
      subject: String(src.subject || "").trim(),
      moi: String(src.moi || "").trim(),
      spoken: String(src.spoken || "").trim(),
      note: String(src.note || "").trim(),
      status: String(src.status || "新諮詢").trim() || "新諮詢",
      createdAt: formatLeadTimestamp(new Date()),
    };
    if (src.tag) {
      record.tag = String(src.tag).trim();
    }
    if (src.source) {
      record.source = String(src.source).trim();
    }
    list.unshift(record);
    writeJSON(KEYS.LEADS, list);
    emit("leads", list);
    return cloneValue(record);
  }

  /* ------------------------------------------------------------------
   * 3. Weakness Bookmarks（弱點題目標記）
   * ------------------------------------------------------------------ */
  function getWeakness() {
    var data = readJSON(KEYS.WEAKNESS, []);
    if (!Array.isArray(data)) return [];
    var out = [];
    var seen = new Set();
    for (var i = 0; i < data.length; i += 1) {
      var item = normalizeWeaknessItem(data[i]);
      if (item && !seen.has(item.id)) {
        seen.add(item.id);
        out.push(item);
      }
    }
    return cloneValue(out);
  }

  function isWeakness(id) {
    var target = String(id || "").trim();
    if (!target) return false;
    var list = getWeakness();
    for (var i = 0; i < list.length; i += 1) {
      if (list[i].id === target) return true;
    }
    return false;
  }

  function toggleWeakness(itemMeta) {
    var id = typeof itemMeta === "string" ? itemMeta.trim() : String((itemMeta && itemMeta.id) || "").trim();
    if (!id) {
      return { active: false, list: getWeakness() };
    }
    var list = getWeakness();
    var idx = -1;
    for (var i = 0; i < list.length; i += 1) {
      if (list[i].id === id) {
        idx = i;
        break;
      }
    }
    var active;
    if (idx !== -1) {
      list.splice(idx, 1);
      active = false;
    } else {
      var normalized = normalizeWeaknessItem(typeof itemMeta === "object" ? itemMeta : { id: id });
      if (normalized) {
        list.unshift(normalized);
        active = true;
      } else {
        active = false;
      }
    }
    writeJSON(KEYS.WEAKNESS, list);
    emit("weakness", list);
    return { active: active, list: cloneValue(list) };
  }

  function clearWeakness() {
    writeJSON(KEYS.WEAKNESS, []);
    emit("weakness", []);
    return [];
  }

  /* ------------------------------------------------------------------
   * 4. Paper Basket（硬鎖 <= 10 題精練組卷籃）
   * ------------------------------------------------------------------ */
  function getBasketSnapshot() {
    var raw = readJSON(KEYS.BASKET, null);
    var itemsRaw = [];
    var updatedAt = "";
    var syncedFrom = "question-hub";
    if (Array.isArray(raw)) {
      itemsRaw = raw;
    } else if (raw && typeof raw === "object") {
      if (Array.isArray(raw.items)) itemsRaw = raw.items;
      if (typeof raw.updatedAt === "string") updatedAt = raw.updatedAt;
      if (typeof raw.syncedFrom === "string" && raw.syncedFrom.trim()) syncedFrom = raw.syncedFrom.trim();
    }
    var dedup = [];
    var seen = new Set();
    for (var i = 0; i < itemsRaw.length; i += 1) {
      var norm = normalizeBasketItem(itemsRaw[i]);
      if (norm && !seen.has(norm.id)) {
        seen.add(norm.id);
        dedup.push(norm);
        if (dedup.length >= MAX_BASKET) break;
      }
    }
    return {
      version: BASKET_VERSION,
      updatedAt: updatedAt,
      syncedFrom: syncedFrom,
      items: cloneValue(dedup),
    };
  }

  function getBasket() {
    return getBasketSnapshot().items;
  }

  function isInBasket(id) {
    var target = String(id || "").trim();
    if (!target) return false;
    var items = getBasket();
    for (var i = 0; i < items.length; i += 1) {
      if (items[i].id === target) return true;
    }
    return false;
  }

  function addToBasket(itemMeta, syncedFrom) {
    var norm = normalizeBasketItem(itemMeta);
    var snap = getBasketSnapshot();
    var items = snap.items;
    if (!norm) {
      return { ok: false, reason: "invalid", count: items.length };
    }
    for (var i = 0; i < items.length; i += 1) {
      if (items[i].id === norm.id) {
        return { ok: false, reason: "duplicate", count: items.length };
      }
    }
    if (items.length >= MAX_BASKET) {
      return { ok: false, reason: "limit", count: items.length };
    }
    items.push(norm);
    var nextSnap = buildBasketSnapshot(items, syncedFrom || snap.syncedFrom || "question-hub");
    writeJSON(KEYS.BASKET, nextSnap);
    emit("basket", nextSnap);
    return { ok: true, count: nextSnap.items.length };
  }

  function removeFromBasket(id, syncedFrom) {
    var target = String(id || "").trim();
    var snap = getBasketSnapshot();
    var nextItems = snap.items.filter(function (it) { return it.id !== target; });
    if (nextItems.length === snap.items.length) {
      return { ok: false, count: snap.items.length };
    }
    var nextSnap = buildBasketSnapshot(nextItems, syncedFrom || snap.syncedFrom || "question-hub");
    writeJSON(KEYS.BASKET, nextSnap);
    emit("basket", nextSnap);
    return { ok: true, count: nextSnap.items.length };
  }

  function replaceBasket(items, syncedFrom) {
    var list = Array.isArray(items) ? items : [];
    var dedup = [];
    var seen = new Set();
    for (var i = 0; i < list.length; i += 1) {
      var norm = normalizeBasketItem(list[i]);
      if (norm && !seen.has(norm.id)) {
        seen.add(norm.id);
        dedup.push(norm);
        if (dedup.length >= MAX_BASKET) break;
      }
    }
    var nextSnap = buildBasketSnapshot(dedup, syncedFrom || "question-hub");
    writeJSON(KEYS.BASKET, nextSnap);
    emit("basket", nextSnap);
    return cloneValue(nextSnap);
  }

  function clearBasket(syncedFrom) {
    var nextSnap = buildBasketSnapshot([], syncedFrom || "question-hub");
    writeJSON(KEYS.BASKET, nextSnap);
    emit("basket", nextSnap);
    return cloneValue(nextSnap);
  }

  /* ------------------------------------------------------------------
   * 5. Pub/Sub
   * ------------------------------------------------------------------ */
  function subscribe(eventName, fn) {
    ensureCrossTabSync();
    var evt = String(eventName || "*").trim() || "*";
    if (typeof fn !== "function") {
      return function () {};
    }
    if (!listeners.has(evt)) {
      listeners.set(evt, new Set());
    }
    var set = listeners.get(evt);
    set.add(fn);
    return function unsubscribe() {
      set.delete(fn);
      if (set.size === 0) {
        listeners.delete(evt);
      }
    };
  }

  ensureCrossTabSync();

  return {
    KEYS: KEYS,
    MAX_BASKET: MAX_BASKET,
    getPrefs: getPrefs,
    setPrefs: setPrefs,
    applyPrefsToDocument: applyPrefsToDocument,
    getLeads: getLeads,
    addLead: addLead,
    getWeakness: getWeakness,
    isWeakness: isWeakness,
    toggleWeakness: toggleWeakness,
    clearWeakness: clearWeakness,
    getBasket: getBasket,
    getBasketSnapshot: getBasketSnapshot,
    isInBasket: isInBasket,
    addToBasket: addToBasket,
    removeFromBasket: removeFromBasket,
    replaceBasket: replaceBasket,
    clearBasket: clearBasket,
    subscribe: subscribe,
  };
});
