// Ekrandaky görkezijiler: tizlik, öwrüm çyralary, bal, wagt, ugur görkeziji,
// häzirki kadalar we real wagtda duýduryşlar.
import { t } from '../i18n/index.js';
import { signIcon } from '../world/signs.js';
import { fmtTime, violationTitle, violationMessage, esc } from './format.js';
import { CONFIG } from '../config.js';

const $ = (id) => document.getElementById(id);
const MAX_ALERTS = 4;

export class HUD {
  constructor() {
    this.root = $('hud');
    this.el = {
      mode: $('hud-mode'), score: $('hud-score'), scoreBox: $('hud-score-box'), time: $('hud-time'),
      cp: $('hud-cp'), cpBox: $('hud-cp-box'), nav: $('nav'), navArrow: $('nav-arrow'), navText: $('nav-text'),
      navDist: $('nav-dist'), alerts: $('alerts'), rules: $('rules-list'), speed: $('speed'), gear: $('gear'),
      indL: $('ind-left'), indR: $('ind-right'), indH: $('ind-hazard'), speedBar: $('speed-bar'),
      camLabel: $('camera-label'),
    };
    this.cache = {};
    this.rulesKey = '';
  }

  show(v) {
    this.root.classList.toggle('hidden', !v);
  }

  set(key, el, value, prop = 'textContent') {
    if (this.cache[key] === value) return;
    this.cache[key] = value;
    el[prop] = value;
  }

  setMode(mode) {
    this.mode = mode;
    this.cache = {};
    this.rulesKey = '';
    this.el.mode.textContent = t(`hud.mode.${mode}`);
    this.el.mode.dataset.mode = mode;
    this.el.scoreBox.classList.toggle('hidden', mode !== 'exam');
    this.el.cpBox.classList.toggle('hidden', mode !== 'exam');
    this.el.nav.classList.toggle('hidden', mode !== 'exam');
    this.el.alerts.innerHTML = '';
  }

  refreshLang() {
    if (this.mode) this.el.mode.textContent = t(`hud.mode.${this.mode}`);
    this.rulesKey = '';
    this.cache = {};
  }

  update({ car, exam, zones, nav }) {
    const e = this.el;
    const kmh = Math.round(car.kmh);
    this.set('speed', e.speed, String(kmh));
    this.set('gear', e.gear, car.gear);
    e.speedBar.style.setProperty('--p', Math.min(1, car.kmh / 120).toFixed(3));

    const lamp = car.lampOn;
    e.indL.classList.toggle('on', lamp && (car.hazard || car.indicator === 'left'));
    e.indR.classList.toggle('on', lamp && (car.hazard || car.indicator === 'right'));
    e.indL.classList.toggle('armed', car.indicator === 'left');
    e.indR.classList.toggle('armed', car.indicator === 'right');
    e.indH.classList.toggle('on', car.hazard);
    e.indH.classList.toggle('blink', car.hazard && lamp);

    if (exam.isExam) {
      this.set('score', e.score, String(exam.score));
      e.scoreBox.dataset.level = exam.score >= CONFIG.exam.passScore ? 'ok' : exam.score >= 40 ? 'warn' : 'bad';
      this.set('time', e.time, fmtTime(exam.timeLeft));
      this.set('cp', e.cp, `${exam.cp}/${exam.route.checkpoints.length}`);
    } else {
      this.set('time', e.time, fmtTime(exam.elapsed));
    }

    // Häzirki kadalar (aktiw zolaklar)
    const key = zones.map((z) => z.id).join(',');
    if (key !== this.rulesKey) {
      this.rulesKey = key;
      const uniq = new Map();
      for (const z of zones) uniq.set(`${z.type}:${z.value}`, z);
      e.rules.innerHTML = uniq.size
        ? [...uniq.values()]
          .map((z) => `<li><img src="${signIcon(z.type, z.value)}" alt=""><span>${esc(t(`sign.${z.type}`, { value: z.value }))}</span></li>`)
          .join('')
        : `<li class="muted">${esc(t('hud.noRules'))}</li>`;
    }

    if (nav) {
      this.set('navText', e.navText, nav.text);
      this.set('navDist', e.navDist, nav.dist);
      e.navArrow.style.transform = `rotate(${nav.angle}rad)`;
    }
  }

  /** Düzgün bozulma duýduryşy: näme nädogry edildi we hakyky görkeziji. */
  showAlert(v, { reminder }, points) {
    const div = document.createElement('div');
    div.className = `alert${reminder ? ' reminder' : ''}`;
    const badge = points > 0
      ? `<span class="badge">${esc(t('alert.points', { points }))}</span>`
      : reminder ? `<span class="badge soft">${esc(t('alert.reminder'))}</span>` : '';
    div.innerHTML = `
      <div class="alert-icon">!</div>
      <div class="alert-body">
        <div class="alert-title">${esc(violationTitle(v))}${badge}</div>
        <div class="alert-msg">${esc(violationMessage(v))}</div>
      </div>`;
    this.push(div, reminder ? 4000 : 6000);
  }

  toast(text, kind = 'info') {
    const div = document.createElement('div');
    div.className = `alert toast ${kind}`;
    div.innerHTML = `<div class="alert-body"><div class="alert-msg">${esc(text)}</div></div>`;
    this.push(div, 3500);
  }

  push(div, ttl) {
    const box = this.el.alerts;
    box.prepend(div);
    while (box.children.length > MAX_ALERTS) box.lastElementChild.remove();
    setTimeout(() => {
      div.classList.add('out');
      setTimeout(() => div.remove(), 400);
    }, ttl);
  }

  flashLabel(text) {
    const l = this.el.camLabel;
    l.textContent = text;
    l.classList.remove('show');
    void l.offsetWidth;
    l.classList.add('show');
  }
}
