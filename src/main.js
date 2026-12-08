// Oýnuň giriş nokady: sahna, şäher, ulaglar, pyýadalar, düzgün barlaýjy, synag we
// interfeýsi birleşdirýär. Ýagdaýlar: menu → setup (garaž) → running ⇄ paused → report.
import * as THREE from 'three';
import { t, setLang } from './i18n/index.js';
import { CONFIG } from './config.js';
import { Input } from './core/input.js';
import { loadSettings, saveSettings, addHistory } from './core/storage.js';
import { AudioSys } from './core/audio.js';
import { World } from './world/World.js';
import { Sky, TIME_PRESETS, makeEnvironment } from './world/sky.js';
import { generateRoute } from './world/routes.js';
import { bumps } from './world/regulation.js';
import { pointOn } from './world/network.js';
import { CURB_H } from './world/build/roads.js';
import { Pedestrians } from './world/Pedestrians.js';
import { Car } from './vehicle/Car.js';
import { COLOR_MAP, MODEL_MAP } from './vehicle/carModels.js';
import { Traffic } from './vehicle/Traffic.js';
import { CameraRig } from './camera/CameraRig.js';
import { ViolationTracker } from './rules/ViolationTracker.js';
import { RuleEngine } from './rules/RuleEngine.js';
import { Exam } from './exam/Exam.js';
import { HUD } from './ui/HUD.js';
import { Minimap } from './ui/Minimap.js';
import { Screens } from './ui/Screens.js';

const settings = loadSettings();
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const nextFrame = () => new Promise((r) => requestAnimationFrame(() => setTimeout(r, 0)));

// ---------------- Render we sahna ----------------
const canvas = document.getElementById('scene');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(1.75, window.devicePixelRatio));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;

const scene = new THREE.Scene();
scene.fog = new THREE.FogExp2(0xc4dcef, 0.0012);
const camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.4, 7000);

const hemi = new THREE.HemisphereLight(0xdfeeff, 0x6b6252, 0.9);
const sun = new THREE.DirectionalLight(0xfff1d6, 2.6);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -90, right: 90, top: 90, bottom: -90, near: 1, far: 500 });
sun.shadow.bias = -0.0004;
sun.shadow.normalBias = 0.05;
scene.add(hemi, sun, sun.target);
const SUN_DIR = new THREE.Vector3(0.42, 0.78, 0.46).normalize();
const sky = new Sky(scene);

// ---------------- Ulgamlar ----------------
const input = new Input();
const audio = new AudioSys();
audio.setMuted(settings.muted);
const hud = new HUD();
const rig = new CameraRig(camera);
rig.setMode(settings.camera);

let world, traffic, peds, player, minimap, podium, podiumLight, headSpot, finishMarker;
let session = null;
let route = null;          // garažda taýýarlanan ugur
let setupMode = 'exam';
let setupT0 = 0;
let state = 'loading';     // 'loading' | 'menu' | 'setup' | 'running' | 'paused' | 'report'
let simTime = 0;
let clockT = 0;
let timeName = 'day';
let envTex = null;
const bumpSide = new Map();
const MENU_FOCUS = { x: 0, z: 60, heading: 0 };
let showroomFocus = MENU_FOCUS;
const PODIUM_TOP = CURB_H + 0.28;

const tracker = new ViolationTracker(onViolation);
const rules = new RuleEngine({ tracker });

/** Düzgün bozulanda: jerime, ekrandaky duýduryş we sesli signal */
function onViolation(v, flags) {
  if (!session || session.state !== 'running') return;
  const points = flags.penalized ? session.penalize(v) : 0;
  hud.showAlert(v, flags, points);
  if (flags.reminder) audio.reminder();
  else audio.violation(points >= 15);
  if (session.state === 'finished') finishSession();
}

const screens = new Screens({
  openSetup,
  setupChanged,
  setupGo: () => startSession(setupMode),
  resume,
  restart: () => {
    route = null;
    startSession(session?.mode ?? 'exam');
  },
  endExam: () => {
    session.finish('aborted');
    finishSession();
  },
  toMenu,
  toggleSound,
  isMuted: () => settings.muted,
  routeInfo: () => route && {
    length: route.length,
    steps: route.steps.length,
    time: Math.round(route.length / CONFIG.exam.avgSpeed + CONFIG.exam.extraTime),
  },
  setLang: (code) => {
    settings.lang = code;
    saveSettings(settings);
    setLang(code);
    screens.refreshLang();
    hud.refreshLang();
  },
});

// ---------------- Günüň wagty ----------------
function applyTime(name) {
  const p = TIME_PRESETS[name] ?? TIME_PRESETS.day;
  timeName = TIME_PRESETS[name] ? name : 'day';
  sky.apply(p);
  scene.fog.color.setHex(p.fog);
  scene.fog.density = p.fogDensity;
  sun.color.setHex(p.sunColor);
  sun.intensity = p.sunI;
  SUN_DIR.set(...p.sunDir).normalize();
  hemi.color.setHex(p.hemiSky);
  hemi.groundColor.setHex(p.hemiGround);
  hemi.intensity = p.hemiI;
  renderer.toneMappingExposure = p.exposure;
  envTex?.dispose();
  envTex = makeEnvironment(renderer, p);
  scene.environment = envTex;
  scene.environmentIntensity = p.envI;
  world.applyTime(p, timeName);
  traffic.setNight(timeName !== 'day');
}
const isNight = () => timeName === 'night';

// ---------------- Oýunçynyň ulagy ----------------
function selColor(sel) {
  return (COLOR_MAP.get(sel.color) ?? COLOR_MAP.get('white')).hex;
}

/** Faralaryň ýagtylygy (SpotLight) — sahnada hemişe bar, diňe güýji üýtgeýär (şeýder täzeden düzülmez ýaly) */
function attachHeadlights() {
  if (!headSpot) {
    headSpot = new THREE.SpotLight(0xfff4e0, 0, 85, 0.52, 0.55, 1.15);
    headSpot.castShadow = false;
  }
  const size = player.size;
  headSpot.position.set(0, 0.75, size.length / 2 - 0.2);
  headSpot.target.position.set(0, 0, size.length / 2 + 22);
  player.group.add(headSpot, headSpot.target);
}

function setPlayerCar(sel) {
  if (player.modelId !== sel.model || player.color !== selColor(sel)) {
    player.setModel(MODEL_MAP.has(sel.model) ? sel.model : 'sedan', selColor(sel));
    attachHeadlights();
  }
}

function updateHeadlights() {
  const on = player.group.visible && player.headlights;
  headSpot.intensity = on ? (timeName === 'day' ? 0 : 55) : 0;
  podiumLight.intensity = state === 'setup' ? { day: 0, evening: 120, night: 220 }[timeName] : 0;
}

// ---------------- Ýagdaý dolandyryşy ----------------
function openSetup(mode) {
  audio.ensure();
  setupMode = mode;
  state = 'setup';
  session = null;
  hud.show(false);
  route = mode === 'exam' ? generateRoute() : null;
  setPlayerCar(settings.sel);
  const sp = world.showroomSpot;
  player.reset({ x: sp.x, z: sp.z, heading: 2.6 });
  player.baseY = PODIUM_TOP;
  player.headlights = timeName !== 'day';
  player.group.visible = true;
  player.setCockpitView(false);
  podium.visible = true;
  setupT0 = clockT;
  rig.setShift(window.innerWidth > 900 ? 0.17 : 0);
  showroomFocus = { x: sp.x, z: sp.z, heading: 0 };
  traffic.reset(showroomFocus);
  screens.showSetup(mode, settings.sel);
}

function setupChanged(sel, key) {
  settings.sel = { ...sel };
  saveSettings(settings);
  if (key === 'model' || key === 'color') {
    setPlayerCar(sel);
    player.baseY = PODIUM_TOP;
    player.syncVisual(0, 0);
  }
  if (key === 'time') {
    applyTime(sel.time);
    player.headlights = timeName !== 'day';
  }
  if (key === 'density') {
    traffic.setDensity(sel.density);
    traffic.setNight(timeName !== 'day');
    traffic.reset(showroomFocus);
  }
}

function startSession(mode) {
  audio.ensure();
  const sel = settings.sel;
  setPlayerCar(sel);
  if (timeName !== sel.time) applyTime(sel.time);
  traffic.setDensity(sel.density);
  traffic.setNight(timeName !== 'day');
  const r = route ?? generateRoute();
  route = null;
  podium.visible = false;
  player.reset(r.start);
  player.baseY = 0;
  player.headlights = false;
  player.group.visible = true;
  traffic.reset(player);
  peds.reset();
  rules.reset();
  bumpSide.clear();
  session = new Exam(mode, r, { car: { model: sel.model, color: sel.color }, time: timeName });
  simTime = 0;
  state = 'running';
  screens.hideAll();
  hud.show(true);
  hud.setMode(mode);
  rig.setShift(0);
  rig.snap = true;
  hud.toast(t(mode === 'exam' ? 'hud.examStarted' : 'hud.freeStarted'), 'info');
  if (timeName !== 'day') setTimeout(() => state === 'running' && hud.toast(t('hud.nightHint'), 'warn'), 1200);
}

function finishSession() {
  if (state === 'report') return;
  const r = session.result;
  audio.engine(false, 0, false);
  player.speed = 0;
  if (session.isExam) {
    addHistory(r);
    audio.result(r.passed);
    state = 'report';
    hud.show(false);
    screens.showReport(r, 'game');
  } else {
    toMenu();
  }
}

function pause() {
  if (state !== 'running') return;
  state = 'paused';
  audio.engine(false, 0, false);
  screens.showPause(session.isExam);
}

function resume() {
  if (state !== 'paused') return;
  state = 'running';
  screens.hideAll();
}

function toMenu() {
  state = 'menu';
  session = null;
  route = null;
  hud.show(false);
  audio.engine(false, 0, false);
  player.group.visible = false;
  podium.visible = false;
  rig.setShift(0);
  traffic.reset(MENU_FOCUS);
  screens.show('screen-menu');
}

function toggleSound() {
  audio.ensure();
  settings.muted = !settings.muted;
  audio.setMuted(settings.muted);
  saveSettings(settings);
  document.getElementById('btn-sound').classList.toggle('off', settings.muted);
  if (state === 'menu') screens.refreshMenu();
  else hud.flashLabel(t(settings.muted ? 'hud.soundOff' : 'hud.soundOn'));
}

function toggleZones() {
  settings.showZones = !settings.showZones;
  saveSettings(settings);
  applyZones();
  hud.flashLabel(t(settings.showZones ? 'hud.zonesOn' : 'hud.zonesOff'));
}

function applyZones() {
  world.setZonesVisible(settings.showZones);
  document.getElementById('btn-zones').classList.toggle('active', settings.showZones);
}

function toggleLights() {
  if (state !== 'running') return;
  player.headlights = !player.headlights;
  audio.tick(player.headlights);
  hud.flashLabel(t(player.headlights ? 'hud.lightsOn' : 'hud.lightsOff'));
}

function nextCamera() {
  const m = rig.next();
  settings.camera = m;
  saveSettings(settings);
  hud.flashLabel(`${t('hud.camera')}: ${t(`camera.${m}`)}`);
}

// ---------------- Dolandyryş düwmeleri ----------------
const running = () => state === 'running';
input.on('KeyQ', () => running() && player.setIndicator('left'));
input.on('KeyE', () => running() && player.setIndicator('right'));
input.on('KeyH', () => { if (running()) player.hazard = !player.hazard; });
input.on('KeyL', toggleLights);
input.on('KeyC', () => running() && nextCamera());
input.on('KeyZ', () => running() && toggleZones());
input.on('KeyM', toggleSound);
input.on(['Escape', 'KeyP'], () => (state === 'running' ? pause() : state === 'paused' ? resume() : null));

document.getElementById('btn-sound').onclick = toggleSound;
document.getElementById('btn-lights').onclick = toggleLights;
document.getElementById('btn-camera').onclick = nextCamera;
document.getElementById('btn-zones').onclick = toggleZones;
document.getElementById('btn-pause').onclick = pause;
document.getElementById('btn-sound').classList.toggle('off', settings.muted);
window.addEventListener('pointerdown', () => audio.ensure());
document.addEventListener('visibilitychange', () => document.hidden && pause());
window.addEventListener('resize', () => {
  renderer.setSize(window.innerWidth, window.innerHeight);
  rig.resize();
});

// ---------------- Çaknyşmalar ----------------
function pushOutOfBox(c, b) {
  const px = clamp(c.x, b.minX, b.maxX);
  const pz = clamp(c.z, b.minZ, b.maxZ);
  const dx = c.x - px, dz = c.z - pz;
  const d = Math.hypot(dx, dz);
  if (d >= c.r) return null;
  if (d > 1e-4) return { x: (dx / d) * (c.r - d), z: (dz / d) * (c.r - d) };
  // merkez gutynyň içinde: iň az girilen tarapa çykarýarys
  const opts = [
    { x: b.minX - c.r - c.x, z: 0 }, { x: b.maxX + c.r - c.x, z: 0 },
    { x: 0, z: b.minZ - c.r - c.z }, { x: 0, z: b.maxZ + c.r - c.z },
  ];
  return opts.reduce((m, o) => (Math.abs(o.x + o.z) < Math.abs(m.x + m.z) ? o : m));
}

function pushOutOfCircle(c, o) {
  const dx = c.x - o.x, dz = c.z - o.z;
  const d = Math.hypot(dx, dz);
  const min = c.r + o.r;
  if (d >= min || d < 1e-4) return null;
  return { x: (dx / d) * (min - d), z: (dz / d) * (min - d) };
}

function handleCollisions() {
  const impact = player.kmh;
  const circles = player.circles();
  let hit = null;
  const apply = (p, what) => {
    player.x += p.x;
    player.z += p.z;
    for (const c of circles) { c.x += p.x; c.z += p.z; }
    if (!hit || what !== 'object') hit = what;
  };
  for (const c of circles) {
    for (const sh of world.col.query(c.x, c.z, c.r + 0.5)) {
      const p = sh.t === 'box' ? pushOutOfBox(c, sh) : pushOutOfCircle(c, sh);
      if (p) apply(p, sh.kind === 'car' ? 'car' : 'object');
    }
  }
  for (const car of traffic.cars) {
    if (Math.abs(car.x - player.x) > 16 || Math.abs(car.z - player.z) > 16) continue;
    for (const o of car.circles()) {
      for (const c of circles) {
        const p = pushOutOfCircle(c, o);
        if (p) apply(p, 'car');
      }
    }
  }
  for (const o of peds.obstacles(player.x, player.z, 10)) {
    for (const c of circles) {
      const p = pushOutOfCircle(c, o);
      if (p) {
        apply(p, 'ped');
        peds.bump(o.ped);
      }
    }
  }
  if (hit) {
    player.speed *= -0.15;
    if (impact > 3) rules.reportCollision(simTime, hit);
  }
}

/** Ýasama gedirlerden geçende silkinme */
function checkBumps() {
  bumps.forEach((b, i) => {
    const c = pointOn(b.ds, b.s);
    const dx = player.x - c.x, dz = player.z - c.z;
    const along = dx * b.ds.dir.x + dz * b.ds.dir.z;
    const lat = Math.abs(dx * b.ds.right.x + dz * b.ds.right.z);
    const side = Math.sign(along);
    const prev = bumpSide.get(i);
    bumpSide.set(i, side);
    if (prev != null && prev !== side && lat < b.ds.surfHalf + 1) {
      player.hitBump(clamp(player.kmh / 30, 0.25, 1.4));
    }
  });
}

// ---------------- Marra belgisi ----------------
function buildFinishMarker() {
  const g = new THREE.Group();
  const mat = new THREE.MeshBasicMaterial({ color: 0xffd25a, transparent: true, opacity: 0.3, side: THREE.DoubleSide, depthWrite: false });
  const ring = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 3.2, 3.4, 48, 1, true), mat);
  ring.position.y = 1.7;
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.25, 40, 12, 1, true), mat);
  beam.position.y = 20;
  const arrow = new THREE.Mesh(new THREE.ConeGeometry(1.1, 2.4, 16), new THREE.MeshBasicMaterial({ color: 0xffd25a }));
  arrow.rotation.x = Math.PI;
  g.add(ring, beam, arrow);
  g.userData.arrow = arrow;
  g.visible = false;
  scene.add(g);
  return g;
}

function updateFinishMarker() {
  const show = session?.isExam && state === 'running';
  if (!show) {
    finishMarker.visible = false;
    return;
  }
  const f = session.route.finish;
  finishMarker.visible = Math.hypot(f.x - player.x, f.z - player.z) < 320;
  finishMarker.position.set(f.x, 0, f.z);
  const a = finishMarker.userData.arrow;
  a.position.y = 6 + Math.sin(clockT * 3) * 0.5;
  a.rotation.y = clockT;
}

// ---------------- Garaž podiumy ----------------
function buildPodium() {
  const g = new THREE.Group();
  const sp = world.showroomSpot;
  const disc = new THREE.Mesh(new THREE.CylinderGeometry(3.9, 4.1, 0.28, 72), world.mats.marble);
  disc.position.y = CURB_H + 0.14;
  disc.receiveShadow = true;
  const ring = new THREE.Mesh(new THREE.TorusGeometry(4.0, 0.07, 8, 96), world.mats.gold);
  ring.rotation.x = Math.PI / 2;
  ring.position.y = PODIUM_TOP;
  g.add(disc, ring);
  g.position.set(sp.x, 0, sp.z);
  g.visible = false;
  scene.add(g);
  // garaž ýagtylygy (agşam/gije ulag gowy görünsin); hemişe sahnada, diňe güýji üýtgeýär
  podiumLight = new THREE.SpotLight(0xfff2e0, 0, 30, 0.75, 0.6, 1.6);
  podiumLight.position.set(sp.x + 3, 11, sp.z - 4);
  podiumLight.target.position.set(sp.x, 0.4, sp.z);
  scene.add(podiumLight, podiumLight.target);
  return g;
}

// ---------------- Esasy aýlaw ----------------
const clock = new THREE.Clock();
const focus = new THREE.Vector3();

function frame() {
  requestAnimationFrame(frame);
  const dt = Math.min(clock.getDelta(), 0.05);
  if (state === 'loading') return;
  if (state === 'paused') {
    renderer.render(scene, camera);
    return;
  }
  clockT += dt;

  if (state === 'running') {
    simTime += dt;
    player.update(dt, input.controls());
    handleCollisions();
    checkBumps();
    rules.update(simTime, dt, player, { peds, agents: traffic.cars, night: isNight() });
    const ev = session.tick(dt, player, rules.current);
    if (ev === 'step') audio.chime();
    else if (ev === 'reroute') hud.toast(t('hud.rerouted'), 'warn');
    if (session.state === 'finished') finishSession();
  }

  const driving = state === 'running' || state === 'report';
  const fp = driving ? player : state === 'setup' ? showroomFocus : MENU_FOCUS;
  traffic.update(dt, clockT, driving ? player : null, peds, fp);
  peds.update(dt, driving ? traffic.cars.concat([player]) : traffic.cars, clockT, fp);
  world.update(clockT);

  const lampToggled = player.syncVisual(state === 'running' ? dt : 0, simTime);
  if (lampToggled && state === 'running') audio.tick(player.lampOn);
  updateHeadlights();

  if (state === 'menu') {
    rig.updateMenu(clockT);
    focus.set(0, 0, 60);
  } else if (state === 'setup') {
    rig.updateShowroom(clockT - setupT0, player);
    focus.set(player.x, 0, player.z);
  } else {
    rig.update(dt, player);
    player.setCockpitView(rig.modeName === 'cockpit');
    focus.set(player.x, 0, player.z);
  }

  if (state === 'running') {
    hud.update({ car: player, exam: session, rules });
    minimap.draw(player, session, clockT, traffic.cars);
    audio.engine(true, player.kmh, player.throttle);
  }
  updateFinishMarker();

  sky.mesh.position.copy(camera.position);
  sun.position.copy(focus).addScaledVector(SUN_DIR, 250);
  sun.target.position.copy(focus);
  renderer.render(scene, camera);
}

// ---------------- Başlangyç ----------------
async function init() {
  setLang(settings.lang);
  frame();
  await nextFrame();
  await nextFrame();
  const t0 = performance.now();
  world = new World(scene);
  traffic = new Traffic(scene);
  traffic.setDensity(settings.sel.density);
  peds = new Pedestrians(scene);
  player = new Car({ model: settings.sel.model, color: selColor(settings.sel), player: true });
  scene.add(player.group);
  attachHeadlights();
  player.group.visible = false;
  minimap = new Minimap(document.getElementById('minimap'), world.footprints);
  podium = buildPodium();
  finishMarker = buildFinishMarker();
  applyTime(settings.sel.time);
  applyZones();
  traffic.reset(MENU_FOCUS);
  // şeýderleri öňünden düzmek (ilkinji kadrda doňmaz ýaly)
  rig.updateMenu(0);
  renderer.compile(scene, camera);
  console.info(`Dünýä gurludy: ${Math.round(performance.now() - t0)} ms, ${world.col.count} çaknyşma şekili`);
  state = 'menu';
  screens.show('screen-menu');
  document.getElementById('loading').classList.add('done');
}

init();

// Synag/test üçin gurallar (brauzer konsolynda)
window.__game = {
  get player() { return player; }, get world() { return world; }, get traffic() { return traffic; }, get peds() { return peds; },
  get session() { return session; }, get state() { return state; }, rules, rig, camera, scene, renderer,
  openSetup, startSession, applyTime, toMenu, settings,
};
