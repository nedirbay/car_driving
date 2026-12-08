// Swetoforlaryň logikasy. Her çatrykda iki faza: X oky (gündogar–günbatar) we Z oky
// (demirgazyk–günorta). Yzygiderlilik: ýaşyl → (ýaşyl ýyp-ýyp) → sary → hemmesi gyzyl →
// gyzyl+sary → beýleki ok üçin ýaşyl ...
import { lightNodes } from './regulation.js';

export const PHASE = { green: 14, yellow: 3, allRed: 1.5, redYellow: 1.5, flash: 3 };
const HALF_CYCLE = PHASE.green + PHASE.yellow + PHASE.allRed + PHASE.redYellow;
export const CYCLE = HALF_CYCLE * 2;

/**
 * Berlen wagtda çatrygyň okunyň ýagdaýy.
 * Gaýtarýar: { state: 'green'|'yellow'|'red'|'redyellow', flash: bool, left: sekunt }
 */
export function lightState(node, axis, t) {
  let p = (((t + node.lightOffset) % CYCLE) + CYCLE) % CYCLE;
  if (axis === 'z') p = (p + HALF_CYCLE) % CYCLE;
  // p: 0..HALF — bu ok üçin "işjeň" ýarym; HALF..CYCLE — beýleki ok
  const { green, yellow, allRed, redYellow, flash } = PHASE;
  if (p < green) return { state: 'green', flash: p > green - flash, left: green - p };
  if (p < green + yellow) return { state: 'yellow', flash: false, left: green + yellow - p };
  if (p < CYCLE - redYellow) return { state: 'red', flash: false, left: CYCLE - redYellow - p };
  return { state: 'redyellow', flash: false, left: CYCLE - p };
}

export const axisOf = (ds) => (ds.seg.horizontal ? 'x' : 'z');

/** Girýän bölek üçin swetoforyň ýagdaýy (swetofor ýok bolsa null) */
export function approachLight(ds, t) {
  if (ds.approach.control !== 'light') return null;
  return lightState(ds.toNode, axisOf(ds), t);
}

export { lightNodes };
