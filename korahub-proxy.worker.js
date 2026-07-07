/**
 * storage.service.js
 * -------------------
 * Single gateway to localStorage. Every piece of user-created data in
 * KoraHub (favorites, settings, formations, custom teams, notes,
 * comparisons, recently viewed, theme) goes through this module so that:
 *   - keys are namespaced consistently ("korahub:*")
 *   - reads/writes are JSON-safe and never throw into calling code
 *   - the schema can be migrated later without touching feature modules
 *
 * Exposed on window.KH.Storage
 */
(function (KH) {
  'use strict';

  const NS = 'korahub';
  const SCHEMA_VERSION = 1;

  const KEYS = {
    META: `${NS}:meta`,
    THEME: `${NS}:theme`,
    SETTINGS: `${NS}:settings`,
    FAVORITES: `${NS}:favorites`,       // { teams: [], players: [], competitions: [], matches: [] }
    FORMATIONS: `${NS}:formations`,     // [ { id, name, shape, players, createdAt } ]
    CUSTOM_TEAMS: `${NS}:customTeams`,  // [ { id, name, ..., squad:[...] } ]  — see customdata.service.js
    CUSTOM_MATCHES: `${NS}:customMatches`, // [ { id, competition, status, home, away, score, ... } ]
    NOTES: `${NS}:notes`,               // [ { id, entityType, entityId, text, createdAt } ]
    COMPARISONS: `${NS}:comparisons`,   // [ { id, type, entityIds, createdAt } ]
    RECENT: `${NS}:recent`,             // [ { type, id, label, viewedAt } ]  (capped list)
  };

  const DEFAULTS = {
    [KEYS.SETTINGS]: {
      themeColor: 'amber',
      preferredCompetitions: [],
      preferredTeams: [],
      language: 'en',
      oddsFormat: 'decimal',
      notifications: { goals: true, kickoff: true, results: false },
      dataSaver: false,
      apiProvider: 'thesportsdb',
      apiKey: '',
      proxyUrl: '',
    },
    [KEYS.FAVORITES]: { teams: [], players: [], competitions: [], matches: [] },
    [KEYS.FORMATIONS]: [],
    [KEYS.CUSTOM_TEAMS]: [],
    [KEYS.CUSTOM_MATCHES]: [],
    [KEYS.NOTES]: [],
    [KEYS.COMPARISONS]: [],
    [KEYS.RECENT]: [],
  };

  const RECENT_LIMIT = 30;

  function safeParse(raw, fallback) {
    if (raw == null) return fallback;
    try { return JSON.parse(raw); } catch (_e) { return fallback; }
  }

  function get(key, fallback) {
    const def = fallback !== undefined ? fallback : DEFAULTS[key];
    try {
      const raw = window.localStorage.getItem(key);
      if (raw == null) return clone(def);
      const parsed = safeParse(raw, clone(def));
      // For plain-object records (like SETTINGS), merge in any new default
      // fields a stored value predates, so schema additions don't crash
      // or silently disappear for people who saved data before them.
      if (def && typeof def === 'object' && !Array.isArray(def) && parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        return { ...clone(def), ...parsed };
      }
      return parsed;
    } catch (_e) {
      // Storage disabled/unavailable (private mode, quota, etc.)
      return clone(def);
    }
  }

  function set(key, value) {
    try {
      window.localStorage.setItem(key, JSON.stringify(value));
      return true;
    } catch (_e) {
      KH.dom && KH.dom.toast && KH.dom.toast('Could not save — storage is full or unavailable.');
      return false;
    }
  }

  function remove(key) {
    try { window.localStorage.removeItem(key); } catch (_e) { /* noop */ }
  }

  function clone(v) { return v == null ? v : JSON.parse(JSON.stringify(v)); }

  function ensureSchema() {
    const meta = get(KEYS.META, { version: 0 });
    if (meta.version < SCHEMA_VERSION) {
      // Placeholder for future migrations between schema versions.
      set(KEYS.META, { version: SCHEMA_VERSION });
    }
  }

  /* ---------------- Convenience domain helpers ---------------- */

  function toggleFavorite(kind, item) {
    const favs = get(KEYS.FAVORITES);
    const list = favs[kind] || (favs[kind] = []);
    const idx = list.findIndex((x) => x.id === item.id);
    let added;
    if (idx >= 0) { list.splice(idx, 1); added = false; }
    else { list.push(item); added = true; }
    set(KEYS.FAVORITES, favs);
    return added;
  }

  function isFavorite(kind, id) {
    const favs = get(KEYS.FAVORITES);
    return !!(favs[kind] || []).find((x) => x.id === id);
  }

  function pushRecent(entry) {
    const list = get(KEYS.RECENT);
    const filtered = list.filter((x) => !(x.type === entry.type && x.id === entry.id));
    filtered.unshift({ ...entry, viewedAt: new Date().toISOString() });
    set(KEYS.RECENT, filtered.slice(0, RECENT_LIMIT));
  }

  function addToCollection(key, item) {
    const list = get(key);
    list.push(item);
    set(key, list);
    return item;
  }

  function removeFromCollection(key, id) {
    const list = get(key).filter((x) => x.id !== id);
    set(key, list);
  }

  function exportAll() {
    const data = {};
    Object.values(KEYS).forEach((k) => { data[k] = get(k); });
    return data;
  }

  function clearAll() {
    Object.values(KEYS).forEach(remove);
    ensureSchema();
  }

  ensureSchema();

  KH.Storage = {
    KEYS,
    get, set, remove,
    toggleFavorite, isFavorite,
    pushRecent,
    addToCollection, removeFromCollection,
    exportAll, clearAll,
  };
})(window.KH = window.KH || {});
