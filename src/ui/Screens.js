// Menýular: esasy menýu, arakesme, synag hasabaty we netijeler taryhy.
import { t, LANGS, getLang } from '../i18n/index.js';
import { CONFIG } from '../config.js';
import { loadHistory, clearHistory } from '../core/storage.js';
import { signIcon } from '../world/signs.js';
import { fmtTime, fmtDistance, fmtDate, violationTitle, violationMessage, esc } from './format.js';

const $ = (id) => document.getElementById(id);
const SCREENS = ['screen-menu', 'screen-pause', 'screen-report', 'screen-history'];

const SIGN_FOR = {
  speed_max: ['speed_max', 50], speed_min: ['speed_min', 50], stop: ['stop', 0], yield: ['yield', 0],
  no_overtaking: ['no_overtaking', 0], crosswalk: ['crosswalk', 0],
};

export class Screens {
  constructor(h) {
    this.h = h;
    this.reportFrom = 'game';
    $('btn-start-exam').onclick = () => h.startExam();
    $('btn-free-drive').onclick = () => h.freeDrive();
    $('btn-history').onclick = () => this.showHistory();
    $('btn-menu-sound').onclick = () => h.toggleSound();
    $('btn-resume').onclick = () => h.resume();
    $('btn-restart').onclick = () => h.restart();
    $('btn-end-exam').onclick = () => h.endExam();
    $('btn-pause-menu').onclick = () => h.toMenu();
    $('btn-report-again').onclick = () => h.startExam();
    $('btn-report-menu').onclick = () => (this.reportFrom === 'history' ? this.showHistory() : h.toMenu());
    $('btn-history-back').onclick = () => this.show('screen-menu');
    $('btn-history-clear').onclick = () => {
      if (confirm(t('history.confirmClear'))) {
        clearHistory();
        this.renderHistory();
      }
    };

    const langBox = $('lang-select');
    langBox.innerHTML = Object.entries(LANGS)
      .map(([code, l]) => `<button class="chip" data-lang="${code}">${esc(l.name)}</button>`)
      .join('');
    langBox.onclick = (e) => {
      const code = e.target.closest('[data-lang]')?.dataset.lang;
      if (code) h.setLang(code);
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
    $('exam-info').textContent = t('menu.examInfo', {
      score: CONFIG.exam.initialScore, pass: CONFIG.exam.passScore, min: Math.round(CONFIG.exam.timeLimitSec / 60),
    });
    document.querySelectorAll('#lang-select [data-lang]').forEach((b) => b.classList.toggle('active', b.dataset.lang === getLang()));
    $('menu-sound-state').textContent = t(this.h.isMuted() ? 'menu.off' : 'menu.on');
    $('btn-menu-sound').classList.toggle('off', this.h.isMuted());
  }

  /** Dil üýtgände açyk ekranyň dinamiki mazmunyny täzeden çekýär */
  refreshLang() {
    const cur = this.current();
    if (cur === 'screen-menu') this.refreshMenu();
    if (cur === 'screen-history') this.renderHistory();
    if (cur === 'screen-report' && this.lastRecord) this.renderReport(this.lastRecord);
  }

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

  renderReport(r) {
    this.lastRecord = r;
    const v = r.violations;
    const rows = v.length
      ? v.map((x, i) => `
        <tr>
          <td>${i + 1}</td>
          <td class="mono">${fmtTime(x.time)}</td>
          <td><span class="rule-cell"><img src="${signIcon(...(SIGN_FOR[x.type] ?? ['speed_max', 0]))}" alt="" class="${SIGN_FOR[x.type] ? '' : 'hidden'}">${esc(violationTitle(x))}</span></td>
          <td>${esc(violationMessage(x))}</td>
          <td class="pen">${x.penalty ? `−${x.penalty}` : '—'}</td>
        </tr>`).join('')
      : '';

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
        <div><span>${esc(t('report.checkpoints'))}</span><b>${r.checkpoints.done}/${r.checkpoints.total}</b></div>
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
            <div class="h-sub">${esc(t(`report.reason.${r.reason}`))} · ${fmtTime(r.duration)} · ${esc(t('history.violationsCount', { n: r.violations.length }))}</div>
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
