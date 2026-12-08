// Ýönekeý dil ulgamy: tekstler açar → setir görnüşinde aýratyn faýllarda saklanýar.
// Ýol belgileriniň atlary `signs/xx.js` faýllarynda: olar `rs.<belgi>` we `rsg.<topar>`
// açarlary bilen umumy sözlüge goşulýar.
// Täze dil goşmak üçin: şu bukjada `xx.js` we `signs/xx.js` faýllaryny dörediň we LANGS-a goşuň.
import tk from './tk.js';
import ru from './ru.js';
import en from './en.js';
import signsTk from './signs/tk.js';
import signsRu from './signs/ru.js';
import signsEn from './signs/en.js';
import { CONFIG } from '../config.js';

function withSigns(dict, signs) {
  const out = { ...dict };
  for (const [k, v] of Object.entries(signs)) {
    if (k.startsWith('group.')) out[`rsg.${k.slice(6)}`] = v;
    else out[`rs.${k}`] = v;
  }
  return out;
}

const TK = withSigns(tk, signsTk);

export const LANGS = {
  tk: { name: 'Türkmençe', dict: TK },
  ru: { name: 'Русский', dict: withSigns(ru, signsRu) },
  en: { name: 'English', dict: withSigns(en, signsEn) },
};

let current = CONFIG.defaultLang;
const listeners = new Set();

export function getLang() {
  return current;
}

/** Açar bu dilde barmy (ýa-da türkmençe) */
export function has(key) {
  return key in (LANGS[current]?.dict ?? TK) || key in TK;
}

/** Açaryň terjimesini gaýtarýar; {param} ýerine bahalary goýýar. Tapylmasa türkmençä geçýär. */
export function t(key, params = {}) {
  const dict = LANGS[current]?.dict ?? TK;
  const s = dict[key] ?? TK[key] ?? key;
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

/** data-i18n, data-i18n-title we data-i18n-placeholder atributly elementleri täzeleýär. */
export function applyDom(root = document) {
  root.querySelectorAll('[data-i18n]').forEach((el) => {
    el.textContent = t(el.dataset.i18n);
  });
  root.querySelectorAll('[data-i18n-title]').forEach((el) => {
    el.title = t(el.dataset.i18nTitle);
  });
  root.querySelectorAll('[data-i18n-placeholder]').forEach((el) => {
    el.placeholder = t(el.dataset.i18nPlaceholder);
  });
  document.title = t('app.title');
}
