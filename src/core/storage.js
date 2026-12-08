// Sazlamalary we synag netijelerini brauzeriň localStorage-ynda saklamak.
const KEY_SETTINGS = 'sds.settings.v1';
const KEY_HISTORY = 'sds.history.v1';
const MAX_HISTORY = 100;

function read(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function write(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* ýatda saklamak mümkin däl (meselem, gizlin tertip) — oýun dowam edýär */
  }
}

export function loadSettings() {
  const s = { lang: 'tk', muted: false, showZones: true, camera: 'chase', ...read(KEY_SETTINGS, {}) };
  // garažda saýlanan ulag, günüň wagty we ulag hereketiniň dykyzlygy
  s.sel = { model: 'sedan', color: 'white', time: 'day', density: 'medium', ...(s.sel ?? {}) };
  return s;
}

export function saveSettings(settings) {
  write(KEY_SETTINGS, settings);
}

export function loadHistory() {
  const list = read(KEY_HISTORY, []);
  return Array.isArray(list) ? list : [];
}

export function addHistory(record) {
  const list = loadHistory();
  list.unshift(record);
  write(KEY_HISTORY, list.slice(0, MAX_HISTORY));
}

export function clearHistory() {
  write(KEY_HISTORY, []);
}
