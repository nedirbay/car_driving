// Ekrandaky görkezijiler: tizlik, öwrüm çyralary, faralar, bal, wagt, ugruň ösüşi, ugur
// görkeziji (indiki manýowr), köçäniň ady, häzirki kadalar, swetofor we duýduryşlar.
import { t } from '../i18n/index.js';
import { signIcon } from '../world/signs.js';
import { getSign } from '../world/signCatalog.js';
import { fmtTime, violationTitle, violationMessage, violationIcon, esc } from './format.js';
import { CONFIG } from '../config.js';

const $ = (id) => document.getElementById(id);
const MAX_ALERTS = 4;
const ARROW_ROT = { straight: 0, right: 90, left: -90, uturn: 180 };

export class HUD {
  constructor() {
    this.root = $('hud');
    this.el = {
      mode: $('hud-mode'), score: $('hud-score'), scoreBox: $('hud-score-box'), time: $('hud-time'), timeLabel: $('hud-time-label'),
      progress: $('hud-progress'), progressBox: $('hud-progress-box'), progressBar: $('hud-progress-bar'),
      nav: $('nav'), navArrow: $('nav-arrow'), navText: $('nav-text'), navDist: $('nav-dist'), navStreet: $('nav-street'),
      alerts: $('alerts'), rules: $('rules-list'), street: $('street-name'),
      speed: $('speed'), gear: $('gear'), speedBar: $('speed-bar'),
      indL: $('ind-left'), indR: $('ind-right'), indH: $('ind-hazard'), indHead: $('ind-head'),
      tl: $('tlight'), tlLeft: $('tl-left'), tlDist: $('tl-dist'),
      camLabel: $('camera-label'), btnLights: $('btn-lights'),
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
    const exam = mode === 'exam';
    this.el.mode.textContent = t(`hud.mode.${mode}`);
    this.el.mode.dataset.mode = mode;
    this.el.scoreBox.classList.toggle('hidden', !exam);
    this.el.progressBox.classList.toggle('hidden', !exam);
    this.el.progressBar.classList.toggle('hidden', !exam);
    this.el.nav.classList.toggle('hidden', !exam);
    this.el.timeLabel.textContent = t(exam ? 'hud.timeLeft' : 'hud.time');
    this.el.alerts.innerHTML = '';
  }

  refreshLang() {
    if (this.mode) this.setModeLabels();
    this.rulesKey = '';
    this.cache = {};
  }

  setModeLabels() {
    this.el.mode.textContent = t(`hud.mode.${this.mode}`);
    this.el.timeLabel.textContent = t(this.mode === 'exam' ? 'hud.timeLeft' : 'hud.time');
  }

  /**
   * car — oýunçynyň ulagy; exam — sessiýa; rules — RuleEngine (activeZones, current, light)
   */
  update({ car, exam, rules }) {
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
    e.indHead.classList.toggle('on', car.headlights);
    e.btnLights.classList.toggle('active', car.headlights);

    if (exam.isExam) {
      this.set('score', e.score, String(exam.score));
      e.scoreBox.dataset.level = exam.score >= CONFIG.exam.passScore ? 'ok' : exam.score >= 40 ? 'warn' : 'bad';
      this.set('time', e.time, fmtTime(exam.timeLeft));
      const p = Math.round(exam.progress * 100);
      this.set('progress', e.progress, `${p}%`);
      if (this.cache.bar !== p) {
        this.cache.bar = p;
        e.progressBar.firstElementChild.style.width = `${p}%`;
      }
    } else {
      this.set('time', e.time, fmtTime(exam.elapsed));
    }

    const loc = rules.current;
    if (loc) this.set('street', e.street, loc.ds.name);

    this.updateRules(rules.activeZones, loc);
    this.updateLight(rules.light);
    if (exam.isExam) this.updateNav(exam, loc);
  }

  /** Häzirki kadalar: işjeň zolaklar + öňdäki çatrygyň öwrüm gadagançylyklary */
  updateRules(zones, loc) {
    const items = new Map();
    for (const z of zones) {
      const label = z.label ? t(z.label, { value: z.value }) : t(`sign.${z.type}`, { value: z.value });
      items.set(`${z.type}:${z.value}:${z.label ?? ''}`, { icon: z.sign, params: { value: z.value, text: z.text }, label });
    }
    if (loc && !loc.ds.noEntry) {
      const ap = loc.ds.approach;
      if (ap.turnSign && loc.ds.length - loc.s < 90) {
        const e = getSign(ap.turnSign);
        items.set(`turn:${ap.turnSign}`, { icon: ap.turnSign, params: {}, label: t(`rs.${e?.name ?? ap.turnSign}`) });
      }
      if (loc.ds.type === 'oneway') items.set('oneway', { icon: '5.5', params: {}, label: t('hud.oneway') });
    }
    const key = [...items.keys()].join('|');
    if (key === this.rulesKey) return;
    this.rulesKey = key;
    this.el.rules.innerHTML = items.size
      ? [...items.values()]
        .map((it) => `<li><img src="${signIcon(it.icon, it.params, 72)}" alt=""><span>${esc(it.label)}</span></li>`)
        .join('')
      : `<li class="muted">${esc(t('hud.noRules'))}</li>`;
  }

  /** Öňdäki swetoforyň ýagdaýy we oňa çenli aralyk */
  updateLight(L) {
    const e = this.el;
    const show = !!L;
    if (this.cache.tlShow !== show) {
      this.cache.tlShow = show;
      e.tl.classList.toggle('hidden', !show);
    }
    if (!L) return;
    if (e.tl.dataset.s !== L.state) e.tl.dataset.s = L.state;
    const flash = L.flash ? '1' : '0';
    if (e.tl.dataset.flash !== flash) e.tl.dataset.flash = flash;
    this.set('tlLeft', e.tlLeft, `${Math.ceil(L.left)} ${t('unit.s')}`);
    this.set('tlDist', e.tlDist, `${t(L.flash ? 'light.flash' : `light.${L.state}`)} · ${Math.round(L.dist)} ${t('unit.m')}`);
  }

  /** Ugur görkeziji: indiki manýowr, oňa çenli aralyk we baryljak köçe */
  updateNav(exam, loc) {
    const e = this.el;
    const step = exam.nextStep;
    let text, dist = null, street = '', rot = 0, finish = false;
    if (step) {
      text = step.exitNo ? t('nav.round', { n: step.exitNo }) : t(`nav.${step.maneuver}`);
      dist = exam.distToStep(loc);
      street = t('nav.onto', { street: step.to.name });
      rot = ARROW_ROT[step.maneuver] ?? 0;
    } else {
      finish = true;
      text = t('nav.finish');
      const r = exam.route;
      const last = r.legs[r.legs.length - 1];
      if (loc && loc.ds === last) dist = Math.max(0, r.finishS - loc.s);
    }
    this.set('navText', e.navText, text);
    this.set('navDist', e.navDist, dist == null ? '' : `${Math.round(dist)} ${t('unit.m')}`);
    this.set('navStreet', e.navStreet, street);
    if (this.cache.navRot !== rot || this.cache.navFin !== finish) {
      this.cache.navRot = rot;
      this.cache.navFin = finish;
      e.navArrow.style.transform = `rotate(${rot}deg)`;
      e.navArrow.style.color = finish ? 'var(--gold)' : '';
    }
  }

  /** Düzgün bozulma duýduryşy: näme nädogry edildi we hakyky görkeziji. */
  showAlert(v, { reminder }, points) {
    const div = document.createElement('div');
    div.className = `alert${reminder ? ' reminder' : ''}`;
    const badge = points > 0
      ? `<span class="badge">${esc(t('alert.points', { points }))}</span>`
      : reminder ? `<span class="badge soft">${esc(t('alert.reminder'))}</span>` : '';
    const icon = violationIcon(v, 72);
    div.innerHTML = `
      ${icon ? `<div class="alert-icon"><img src="${icon}" alt=""></div>` : '<div class="alert-icon bang">!</div>'}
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
