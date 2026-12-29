/* Versioned save schema with legacy migration and corrupt-data fallback. */
export const SAVE_KEY = 'peykan-damavand-save';
export const LEGACY_BEST_KEY = 'peykan-damavand-best';
export const SAVE_VERSION = 2;

export const DEFAULT_SAVE = Object.freeze({
  version: SAVE_VERSION,
  best: 0,
  settings: Object.freeze({ muted: false, reducedMotion: false }),
});

export function createDefaultSave() {
  return { version: SAVE_VERSION, best: 0, settings: { muted: false, reducedMotion: false } };
}

function safeNumber(value, fallback) {
  const n = Number(value);
  if (!Number.isFinite(n) || n < 0) return fallback;
  return Math.floor(n);
}

function safeBool(value, fallback) {
  return typeof value === 'boolean' ? value : fallback;
}

/* Accepts version 1 (plain number best score), version 2 objects, partial objects and garbage. */
export function migrateSave(raw, legacyBest = null) {
  const out = createDefaultSave();

  if (typeof raw === 'number' || (typeof raw === 'string' && raw.trim() !== '' && Number.isFinite(Number(raw)))) {
    out.best = safeNumber(raw, 0);
    return out;
  }

  if (raw && typeof raw === 'object') {
    out.best = safeNumber(raw.best, safeNumber(legacyBest, 0));
    const settings = raw.settings && typeof raw.settings === 'object' ? raw.settings : {};
    out.settings.muted = safeBool(settings.muted, false);
    out.settings.reducedMotion = safeBool(settings.reducedMotion, false);
    out.version = SAVE_VERSION;
    return out;
  }

  const legacy = safeNumber(legacyBest, 0);
  out.best = legacy;
  return out;
}

function resolveStorage(storage) {
  if (storage) return storage;
  try {
    if (typeof localStorage !== 'undefined') return localStorage;
  } catch (error) {
    return null;
  }
  return null;
}

export function loadSave(storage, legacyStorage) {
  const store = resolveStorage(storage);
  const legacyStore = resolveStorage(legacyStorage) || store;
  if (!store) return createDefaultSave();

  let legacyBest = null;
  try {
    legacyBest = legacyStore ? legacyStore.getItem(LEGACY_BEST_KEY) : null;
  } catch (error) {
    legacyBest = null;
  }

  let parsed = null;
  try {
    const text = store.getItem(SAVE_KEY);
    if (text !== null && text !== undefined) parsed = JSON.parse(text);
  } catch (error) {
    parsed = null;
  }

  return migrateSave(parsed, legacyBest);
}

export function writeSave(save, storage) {
  const store = resolveStorage(storage);
  const clean = migrateSave(save, null);
  if (!store) return clean;
  try {
    store.setItem(SAVE_KEY, JSON.stringify(clean));
  } catch (error) {
    /* storage full or blocked: the in-memory save is still returned so the run continues */
  }
  return clean;
}
