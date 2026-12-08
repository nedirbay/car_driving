import { t, getLang } from '../i18n/index.js';
import { signIcon } from '../world/signs.js';

export function fmtTime(sec) {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${String(s).padStart(2, '0')}`;
}

export function fmtDistance(m) {
  return m < 1000 ? `${Math.round(m)} ${t('unit.m')}` : `${(m / 1000).toFixed(2)} ${t('unit.km')}`;
}

export function fmtDate(iso) {
  const d = new Date(iso);
  const p = (n) => String(n).padStart(2, '0');
  return `${p(d.getDate())}.${p(d.getMonth() + 1)}.${d.getFullYear()} ${p(d.getHours())}:${p(d.getMinutes())}`;
}

/** Bozulmanyň ady (häzirki dilde) */
export function violationTitle(v) {
  return t(`v.${v.type}.title`);
}

/** Bozulmanyň jikme-jik düşündirişi: nämäniň nädogrudygy we hakyky görkeziji */
export function violationMessage(v) {
  const p = { ...v.params };
  if (p.dir) p.dir = t(`dir.${p.dir}`);
  if (p.what) p.what = t(`what.${p.what}`);
  return t(`v.${v.type}.msg`, p);
}

/** Bozulma görnüşine degişli ýol belgisi */
const VIOLATION_SIGN = {
  speed_max: (p) => ['3.24', { value: p.limit ?? 60 }],
  speed_min: (p) => ['4.7', { value: p.limit ?? 50 }],
  stop: () => ['2.5'],
  yield: () => ['2.4'],
  no_overtaking: () => ['3.20'],
  crosswalk: () => ['5.16.1'],
  red_light: () => ['1.8'],
  no_entry: () => ['3.1'],
  turn_ban: (p) => [p.sign || '3.18.2'],
  no_stopping: () => ['3.27'],
  no_parking: () => ['3.28'],
  roundabout: () => ['4.3'],
};

/** Bozulmanyň belgisiniň suraty (ýok bolsa null) */
export function violationIcon(v, px = 64) {
  const f = VIOLATION_SIGN[v.type];
  if (!f) return null;
  const [id, params = {}] = f(v.params ?? {});
  return signIcon(id, params, px) || null;
}

export function esc(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

export { getLang };
