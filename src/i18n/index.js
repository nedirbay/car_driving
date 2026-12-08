// Ýönekeý dil ulgamy: tekstler açar → setir görnüşinde aýratyn faýllarda saklanýar.
// Täze dil goşmak üçin: şu bukjada `xx.js` faýlyny dörediň we aşakdaky LANGS-a goşuň.
import tk from './tk.js';
import ru from './ru.js';
import en from './en.js';
import { CONFIG } from '../config.js';

export const LANGS = {
  tk: { name: 'Türkmençe', dict: tk },
  ru: { name: 'Русский', dict: ru },
  en: { name: 'English', dict: en },
};

let current = CONFIG.defaultLang;
const listeners = new Set();

export function getLang() {
  return current;
}

/** Açaryň terjimesini gaýtarýar; {param} ýerine bahalary goýýar. Tapylmasa türkmençä geçýär. */
export function t(key, params = {}) {
  const dict = LANGS[current]?.dict ?? tk;
  const s = dict[key] ?? tk[key] ?? key;
  return s.replace(/\{(\w+)\}/g, (_, k) => (params[k] ?? `{${k}}`));
}

export function setLang(code) {
  if (!LANGS[code]) code = CONFIG.defaultLang;
  current = code;
  document.documentElement.lang = code;
  applyDom();
  listeners.forEach((fn) => fn(code));
}

export function onLangChange(fn) {
  listeners.add(fn);
}

/** data-i18n we data-i18n-title atributly ähli elementleriň tekstlerini täzeleýär. */
export function applyDom(root = document) {
  root.querySelectorAll('[data-i18n]').forEach((el) => {
    el.textContent = t(el.dataset.i18n);
  });
  root.querySelectorAll('[data-i18n-title]').forEach((el) => {
    el.title = t(el.dataset.i18nTitle);
  });
  document.title = t('app.title');
}
