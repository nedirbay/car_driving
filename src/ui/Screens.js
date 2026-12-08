// Menýular: esasy menýu, ulag saýlamak (garaž), ýol belgileriniň katalogy, arakesme,
// synag hasabaty we netijeler taryhy.
import { t, LANGS, getLang } from '../i18n/index.js';
import { CONFIG } from '../config.js';
import { loadHistory, clearHistory } from '../core/storage.js';
import { signIcon } from '../world/signs.js';
import { CATALOG, SIGN_GROUPS } from '../world/signCatalog.js';
import { signs as worldSigns } from '../world/regulation.js';
import { CAR_MODELS, MODEL_MAP, CAR_COLORS, COLOR_MAP } from '../vehicle/carModels.js';
import { fmtTime, fmtDistance, fmtDate, violationTitle, violationMessage, violationIcon, esc } from './format.js';

const $ = (id) => document.getElementById(id);
const SCREENS = ['screen-menu', 'screen-setup', 'screen-signs', 'screen-pause', 'screen-report', 'screen-history'];
const TIMES = ['day', 'evening', 'night'];
const DENSITIES = ['low', 'medium', 'high'];
const hex = (n) => `#${n.toString(16).padStart(6, '0')}`;

/** Şäherde duşýan belgiler (katalogda bellemek üçin) */
const LIVE = new Set();
for (const s of worldSigns) {
  LIVE.add(s.id);
  if (s.plate) LIVE.add(s.plate.id);
}

/** Modeliň gapdaldan görnüşi (SVG) — parametrlerden gurulýar */
function silhouette(m) {
  const X = (z) => ((z + 2.6) * 20).toFixed(1);
  const Y = (y) => ((2.05 - y) * 20).toFixed(1);
  const L = m.L / 2;
  const pts = [
    [L, m.cl + 0.12], [L, m.hf - 0.06], [L - 0.25, m.hf], [m.zWs, m.belt], [m.zRoofF, m.roofY], [m.zRoofR, m.roofY],
    [m.zRw, m.belt + 0.04], [-L, m.ht], [-L, m.cl + 0.12],
  ];
  const fz = L - m.fo, rz = fz - m.wb;
  const wheel = (z) => `<circle cx="${X(z)}" cy="${Y(m.wheelR)}" r="${(m.wheelR * 20).toFixed(1)}" fill="#0b1210" stroke="currentColor" stroke-width="2"/>`;
  return `<svg viewBox="0 0 104 42"><polygon points="${pts.map(([z, y]) => `${X(z)},${Y(y)}`).join(' ')}" fill="currentColor" opacity="0.9"/>${wheel(fz)}${wheel(rz)}</svg>`;
}

export class Screens {
  /**
   * h: { startExam, freeDrive, openSetup(mode), setupChanged(sel), setupGo(sel), resume, restart, endExam, toMenu,
   *      toggleSound, isMuted, setLang, selection(), routeInfo() }
   */
  constructor(h) {
    this.h = h;
    this.reportFrom = 'game';
    this.signTab = 'all';
    $('btn-start-exam').onclick = () => h.openSetup('exam');
    $('btn-free-drive').onclick = () => h.openSetup('free');
    $('btn-signs').onclick = () => this.showSigns();
    $('btn-history').onclick = () => this.showHistory();
    $('btn-menu-sound').onclick = () => h.toggleSound();
    $('btn-resume').onclick = () => h.resume();
    $('btn-restart').onclick = () => h.restart();
    $('btn-end-exam').onclick = () => h.endExam();
    $('btn-pause-menu').onclick = () => h.toMenu();
    $('btn-report-again').onclick = () => h.openSetup('exam');
    $('btn-report-menu').onclick = () => (this.reportFrom === 'history' ? this.showHistory() : h.toMenu());
    $('btn-history-back').onclick = () => this.show('screen-menu');
    $('btn-history-clear').onclick = () => {
      if (confirm(t('history.confirmClear'))) {
        clearHistory();
        this.renderHistory();
      }
    };
    $('btn-setup-back').onclick = () => h.toMenu();
    $('btn-setup-go').onclick = () => h.setupGo(this.sel);
    $('btn-signs-back').onclick = () => this.show('screen-menu');
    $('signs-search').oninput = () => this.renderSigns();

    const langBox = $('lang-select');
    langBox.innerHTML = Object.entries(LANGS)
      .map(([code, l]) => `<button class="chip" data-lang="${code}">${esc(l.name)}</button>`)
      .join('');
    langBox.onclick = (e) => {
      const code = e.target.closest('[data-lang]')?.dataset.lang;
      if (code) h.setLang(code);
    };

    // garaž: saýlawlar
    $('model-list').onclick = (e) => this.pick('model', e.target.closest('[data-model]')?.dataset.model);
    $('color-list').onclick = (e) => this.pick('color', e.target.closest('[data-color]')?.dataset.color);
    $('time-list').onclick = (e) => this.pick('time', e.target.closest('[data-time]')?.dataset.time);
    $('traffic-list').onclick = (e) => this.pick('density', e.target.closest('[data-density]')?.dataset.density);
    $('signs-tabs').onclick = (e) => {
      const g = e.target.closest('[data-group]')?.dataset.group;
      if (!g) return;
      this.signTab = g;
      this.renderSigns();
    };
  }

  show(id) {
    for (const s of SCREENS) $(s).classList.toggle('hidden', s !== id);
    if (id === 'screen-menu') this.refreshMenu();
  }

  hideAll() {
    this.show(null);
  }

  current() {
    return SCREENS.find((s) => !$(s).classList.contains('hidden')) ?? null;
  }

  refreshMenu() {
    $('exam-info').textContent = t('menu.examInfo', { score: CONFIG.exam.initialScore, pass: CONFIG.exam.passScore });
    document.querySelectorAll('#lang-select [data-lang]').forEach((b) => b.classList.toggle('active', b.dataset.lang === getLang()));
    $('menu-sound-state').textContent = t(this.h.isMuted() ? 'menu.off' : 'menu.on');
    $('btn-menu-sound').classList.toggle('off', this.h.isMuted());
  }

  /** Dil üýtgände açyk ekranyň dinamiki mazmunyny täzeden çekýär */
  refreshLang() {
    const cur = this.current();
    if (cur === 'screen-menu') this.refreshMenu();
    if (cur === 'screen-setup') this.renderSetup();
    if (cur === 'screen-signs') this.renderSigns(true);
    if (cur === 'screen-history') this.renderHistory();
    if (cur === 'screen-report' && this.lastRecord) this.renderReport(this.lastRecord);
  }

  // ---------------- Garaž ----------------
  showSetup(mode, sel) {
    this.setupMode = mode;
    this.sel = { ...sel };
    this.renderSetup();
    this.show('screen-setup');
  }

  pick(key, value) {
    if (!value || this.sel[key] === value) return;
    this.sel[key] = value;
    this.renderSetup();
    this.h.setupChanged({ ...this.sel }, key);
  }

  renderSetup() {
    const s = this.sel;
    $('setup-title').textContent = t(this.setupMode === 'free' ? 'setup.titleFree' : 'setup.title');
    $('model-list').innerHTML = CAR_MODELS.map((m) => `
      <button class="model${m.id === s.model ? ' active' : ''}" data-model="${m.id}" title="${esc(t(`model.${m.id}`))}">
        ${silhouette(m)}<span>${esc(t(`model.${m.id}.short`))}</span>
      </button>`).join('');
    const m = MODEL_MAP.get(s.model) ?? CAR_MODELS[0];
    const bar = (label, v) => `<div class="bar-row"><span>${esc(t(label))}</span><div class="bar"><i style="width:${v * 20}%"></i></div></div>`;
    $('model-stats').innerHTML = `
      <h3>${esc(t(`model.${m.id}`))}</h3>
      <p>${esc(t(`model.${m.id}.desc`))} · ${esc(t('setup.seats', { n: m.seats }))}</p>
      ${bar('setup.stat.speed', m.stats[0])}${bar('setup.stat.accel', m.stats[1])}${bar('setup.stat.handling', m.stats[2])}`;
    $('color-list').innerHTML = CAR_COLORS.map((c) => `
      <button class="swatch${c.id === s.color ? ' active' : ''}" data-color="${c.id}" title="${esc(t(`color.${c.id}`))}" style="background:${hex(c.hex)}"></button>`).join('');
    $('time-list').innerHTML = TIMES.map((k) => `<button class="chip${k === s.time ? ' active' : ''}" data-time="${k}">${esc(t(`time.${k}`))}</button>`).join('');
    $('traffic-list').innerHTML = DENSITIES.map((k) => `<button class="chip${k === s.density ? ' active' : ''}" data-density="${k}">${esc(t(`density.${k}`))}</button>`).join('');
    const info = this.setupMode === 'exam' ? this.h.routeInfo() : null;
    $('setup-info').textContent = info
      ? t('setup.info', { len: (info.length / 1000).toFixed(1), steps: info.steps, min: Math.round(info.time / 60) })
      : t('setup.infoFree');
  }

  // ---------------- Ýol belgileri ----------------
  showSigns() {
    $('signs-search').value = '';
    this.signTab = 'all';
    this.show('screen-signs');
    this.renderSigns(true);
  }

  renderSigns() {
    const q = $('signs-search').value.trim().toLowerCase();
    const counts = Object.fromEntries(SIGN_GROUPS.map((g) => [g, CATALOG.filter((e) => e.group === g).length]));
    $('signs-tabs').innerHTML = [['all', t('signs.all'), CATALOG.length], ...SIGN_GROUPS.map((g) => [g, t(`rsg.${g}`), counts[g]])]
      .map(([g, label, n]) => `<button class="tab${g === this.signTab ? ' active' : ''}" data-group="${g}">${esc(label)}<small>${n}</small></button>`)
      .join('');
    const list = CATALOG.filter((e) => {
      if (this.signTab !== 'all' && e.group !== this.signTab) return false;
      if (!q) return true;
      return e.id.includes(q) || t(`rs.${e.name}`).toLowerCase().includes(q);
    });
    const grid = $('signs-grid');
    if (!list.length) {
      grid.innerHTML = `<p class="none">${esc(t('signs.none'))}</p>`;
      return;
    }
    grid.innerHTML = list.map((e) => `
      <div class="sign-tile${LIVE.has(e.id) ? ' live' : ''}" data-live="${esc(t('signs.live'))}">
        <div class="img"><img data-sign="${e.id}" alt=""></div>
        <b>${e.id}</b><span>${esc(t(`rs.${e.name}`))}</span>
      </div>`).join('');
    // suratlar bölekleýin döredilýär (interfeýs doňmaz ýaly)
    const imgs = [...grid.querySelectorAll('img[data-sign]')];
    const token = (this.signToken = {});
    const step = () => {
      if (this.signToken !== token) return;
      for (const img of imgs.splice(0, 24)) img.src = signIcon(img.dataset.sign, {}, 128);
      if (imgs.length) requestAnimationFrame(step);
    };
    step();
  }

  // ---------------- Arakesme / hasabat / taryh ----------------
  showPause(isExam) {
    $('btn-end-exam').classList.toggle('hidden', !isExam);
    this.show('screen-pause');
  }

  showReport(record, from = 'game') {
    this.reportFrom = from;
    this.renderReport(record);
    $('btn-report-again').classList.toggle('hidden', from === 'history');
    $('btn-report-menu').dataset.i18n = from === 'history' ? 'report.back' : 'report.menu';
    $('btn-report-menu').textContent = t($('btn-report-menu').dataset.i18n);
    this.show('screen-report');
  }

  carName(car) {
    if (!car) return '—';
    const color = COLOR_MAP.get(car.color) ? t(`color.${car.color}`) : '';
    return `${t(`model.${car.model}`)}${color ? `, ${color.toLowerCase()}` : ''}`;
  }

  renderReport(r) {
    this.lastRecord = r;
    const v = r.violations;
    const rows = v.map((x, i) => {
      const icon = violationIcon(x, 52);
      return `
        <tr>
          <td>${i + 1}</td>
          <td class="mono">${fmtTime(x.time)}</td>
          <td><span class="rule-cell">${icon ? `<img src="${icon}" alt="">` : ''}${esc(violationTitle(x))}</span></td>
          <td>${esc(violationMessage(x))}</td>
          <td class="pen">${x.penalty ? `−${x.penalty}` : '—'}</td>
        </tr>`;
    }).join('');

    const groups = {};
    for (const x of v) {
      groups[x.type] ||= { n: 0, p: 0 };
      groups[x.type].n++;
      groups[x.type].p += x.penalty;
    }
    const summary = Object.entries(groups)
      .sort((a, b) => b[1].p - a[1].p)
      .map(([type, g]) => `<div class="sum-item"><span>${esc(t(`v.${type}.title`))}</span><b>×${g.n}</b><em>−${g.p}</em></div>`)
      .join('');
    const cp = r.checkpoints ?? { done: 0, total: 0 };

    $('report-body').innerHTML = `
      <div class="result ${r.passed ? 'pass' : 'fail'}">
        <div class="result-title">${esc(t(r.passed ? 'report.passed' : 'report.failed'))}</div>
        <div class="result-score"><b>${r.score}</b><span>/ ${CONFIG.exam.initialScore}</span></div>
        <div class="result-sub">${esc(t('report.passScore', { pass: r.passScore }))}</div>
      </div>
      <div class="stats">
        <div><span>${esc(t('report.reason'))}</span><b>${esc(t(`report.reason.${r.reason}`))}</b></div>
        <div><span>${esc(t('report.duration'))}</span><b>${fmtTime(r.duration)}</b></div>
        <div><span>${esc(t('report.distance'))}</span><b>${fmtDistance(r.distance)}</b></div>
        <div><span>${esc(t('report.progress'))}</span><b>${Math.round((r.progress ?? 0) * 100)}%</b></div>
        <div><span>${esc(t('report.checkpoints'))}</span><b>${cp.done}/${cp.total}</b></div>
        <div><span>${esc(t('report.reroutes'))}</span><b>${r.reroutes ?? 0}</b></div>
        <div><span>${esc(t('report.car'))}</span><b>${esc(this.carName(r.car))}</b></div>
        <div><span>${esc(t('report.time'))}</span><b>${esc(t(`time.${r.time ?? 'day'}`))}</b></div>
        <div><span>${esc(t('report.date'))}</span><b>${fmtDate(r.date)}</b></div>
      </div>
      <h3>${esc(t('report.violations'))} (${v.length})</h3>
      ${v.length ? `
        <div class="table-wrap"><table class="report-table">
          <thead><tr>
            <th>${esc(t('report.col.no'))}</th><th>${esc(t('report.col.time'))}</th><th>${esc(t('report.col.rule'))}</th>
            <th>${esc(t('report.col.reason'))}</th><th>${esc(t('report.col.penalty'))}</th>
          </tr></thead>
          <tbody>${rows}</tbody>
        </table></div>
        <h3>${esc(t('report.summary'))}</h3>
        <div class="summary">${summary}</div>`
        : `<p class="none">${esc(t('report.none'))}</p>`}
    `;
  }

  showHistory() {
    this.renderHistory();
    this.show('screen-history');
  }

  renderHistory() {
    const list = loadHistory();
    const passed = list.filter((r) => r.passed).length;
    const best = list.reduce((m, r) => Math.max(m, r.score), 0);
    $('history-stats').innerHTML = list.length
      ? `<div><span>${esc(t('history.attempts'))}</span><b>${list.length}</b></div>
         <div><span>${esc(t('history.passedCount'))}</span><b>${passed}</b></div>
         <div><span>${esc(t('history.best'))}</span><b>${best}</b></div>`
      : '';
    $('btn-history-clear').classList.toggle('hidden', !list.length);
    const box = $('history-list');
    box.innerHTML = list.length
      ? list.map((r, i) => `
        <div class="h-item">
          <div class="h-score ${r.passed ? 'pass' : 'fail'}">${r.score}</div>
          <div class="h-main">
            <div class="h-top"><b>${esc(t(r.passed ? 'history.passed' : 'history.failed'))}</b> · ${fmtDate(r.date)}</div>
            <div class="h-sub">${esc(t(`report.reason.${r.reason}`))} · ${fmtTime(r.duration)} · ${esc(t('history.violationsCount', { n: r.violations.length }))}${r.car ? ` · ${esc(this.carName(r.car))}` : ''}</div>
          </div>
          <button class="btn small" data-idx="${i}">${esc(t('history.view'))}</button>
        </div>`).join('')
      : `<p class="none">${esc(t('history.empty'))}</p>`;
    box.onclick = (e) => {
      const idx = e.target.closest('[data-idx]')?.dataset.idx;
      if (idx != null) this.showReport(list[+idx], 'history');
    };
  }
}
