import { t, getLang } from '../i18n/index.js';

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
  return t(`v.${v.type}.msg`, p);
}

export function esc(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

export { getLang };
